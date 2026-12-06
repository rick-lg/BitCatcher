/**
 * BitCatcher micro:bit extension: robot / controller / test firmware.
 * Extension version of main_clean.ts (Arming Firmware Test, 2026-11-25).
 *
 * HARD SYSTEM SETTINGS are constants here and have no blocks: boot pin
 * sequence, PWM channel priming, 60 Hz / 1497 us neutral, link gate (no pulses
 * until LINK_MIN_PACKETS arrive), the neutral hold after link-up, the failsafe
 * time and the system power / servo limits. User settings are clamped inside
 * those limits. To re-test ESC arming, edit the constants in this file.
 * The radio protocol is main_clean.ts's ("e", "t", "s", "w", "a", "k", "hit")
 * plus "f" (flip weapon home), "p" (drive speed) and "sp" / "spa" (the robot
 * reports its drive speed, the controller acks it), which older boards ignore.
 */

enum BitCatcherBoard {
    //% block="robot"
    Robot = 1,
    //% block="controller"
    Controller = 2,
    //% block="test"
    Test = 3
}

enum BitCatcherButton {
    //% block="A"
    A = 0,
    //% block="B"
    B = 1,
    //% block="C (P12 / Up key)"
    C = 2,
    //% block="D (P13 / Left key)"
    D = 3,
    //% block="E (P14 / Down key)"
    E = 4,
    //% block="F (P15 / Right key)"
    F = 5
}

enum BitCatcherGamepad {
    //% block="Joystick:bit"
    JoystickBit = 0,
    //% block="TinkerBott"
    TinkerBott = 1
}

enum BitCatcherRobotMode {
    //% block="human"
    Human = 1,
    //% block="sentry"
    Sentry = 2
}

//% color="#c0392b" weight=100 icon="\uf11b" block="BitCatcher"
//% groups='["Start", "Settings", "Buttons", "Human mode", "Sentry mode", "Robot", "Controller", "Advanced"]'
namespace bitcatcher {

    // robot modes, sent over the radio as numbers (same as main_clean.ts)
    const ROBOTMODE_HUMAN = 1
    const ROBOTMODE_SENTRY = 2

    // ================================================================
    // HARD SYSTEM SETTINGS (no blocks; values = main_clean.ts)
    // ================================================================

    // robot stops and disarms if no command arrives for this long
    const FAILSAFE_MS = 300
    // packets needed, with no gap over FAILSAFE_MS, before pulses start.
    // The controller loop sends 3 packets per 50 ms, so 10 is about 170 ms.
    const LINK_MIN_PACKETS = 10
    // 16662 us frame (60 Hz) with step 92/1024 gives exactly 1497 us, matching
    // the reference receiver; the ESC re-arms after signal loss only like this.
    const PWM_PERIOD_US = 16662
    const NEUTRAL_US = 1497
    // neutral hold after the link comes up, so the ESC arms
    const ESC_NEUTRAL_HOLD_MS = 500
    // robot/test icon: must be above 0. A 0 ms icon does not wake the next
    // fiber waiting for the display, which can then wait forever.
    const ICON_MS = 20
    // boot: P0/P1 left floating this long, then driven low
    const BOOT_FLOAT_MS = 80
    // boot: how long to hold P0/P1 low before servo signal starts
    const BOOT_HOLD_MS = 30
    // drive command limit: +-100 = +-500 us around neutral
    const SYSTEM_MAX_POWER = 100
    const US_PER_POWER = 5
    // flash key: 1 = home flipped to the swing angle. Survives power cycles.
    const FLIP_KEY = "rcFlip"
    // flash key: drive speed in percent. Survives power cycles.
    const SPEED_KEY = "rcSpeed"
    const MIN_DRIVE_SPEED = 10
    const MAX_DRIVE_SPEED = 100
    // weapon servo range
    const SERVO_MIN_ANGLE = 0
    const SERVO_MAX_ANGLE = 180
    // after each weapon position change (swing, return, flip, take hold at
    // arming) no new position is sent for this long, to lower current spikes.
    // Provisional: tune on the bench (OI-12).
    const WEAPON_MOVE_DELAY_MS = 100
    // robot: while the link is up and the controller has not acked the current
    // drive speed ("spa"), "sp" is sent this often
    const SPEED_REPORT_MS = 100
    // controller: the speed corners are off at this speed or above, else dim.
    // Dim = 40, the Sentry bar's disarmed level: on the bench 85 looked the
    // same as full bright, 40 is clearly different (2026-12-04).
    const SPEED_LED_FULL_PERCENT = 70
    const SPEED_LED_DIM = 40
    // micro:bit radio limits
    const MAX_RADIO_GROUP = 255
    const MAX_RADIO_CHANNEL = 83
    // controller: a hit buzzes this many pulses, with this gap between them
    const HIT_PULSES = 3
    // Human mode hit buzz. Off for now (2026-12-04): driving jolts buzzed even
    // at 800 / 1600 mg. Off: the robot does not report Human mode hits and the
    // controller ignores any it gets (from an older robot). Sentry hits are
    // unchanged. Set true to turn it back on (threshold: humanHitThreshold).
    const HUMAN_HIT_BUZZ = false
    const BUZZ_GAP_MS = 80
    // ---- hit detection ----
    // the sensor has a new reading every 20 ms; read faster so none is missed
    const HIT_SAMPLE_MS = 10
    // share of the difference the slow average takes per read (about 200 ms)
    const HIT_BASE_RATE = 0.05
    // after a drive command changes by this much, the robot's own jolt needs
    // HIT_DRIVE_FACTOR times the threshold for HIT_DRIVE_MS
    const HIT_DRIVE_STEP = 15
    const HIT_DRIVE_FACTOR = 3
    const HIT_DRIVE_MS = 350

    // ================================================================
    // USER SETTINGS (defaults = main_clean.ts, clamped to the limits above)
    // ================================================================

    // ---- radio ----
    // default pair code 1011: group 10, channel 11
    let radioGroup = 10
    // frequency band 0..83 (2400 + n MHz)
    let radioChannel = 11

    // ---- weapon (P2) ----
    // default home = 40, weapon down (hammer head or lifter fork, same linkage)
    let weaponRestAngle = 40
    let weaponSwingAngle = 120

    // ---- Sentry mode hit detection (robot) ----
    let hitThreshold = 200
    let hitCooldownMs = 500
    // ---- Human mode hit buzz (robot) ----
    // higher than the Sentry threshold so normal driving does not buzz.
    // Provisional, tune on the bench (OI-09): 400 mg buzzed while driving, so
    // doubled to 800 mg, then to 1600 mg (both 2026-12-04).
    let humanHitThreshold = 1600

    // ---- health (controller) ----
    let maxHp = 5

    // ---- power limit: controller stick scale and robot drive clamp ----
    let maxPower = SYSTEM_MAX_POWER

    // ---- controller gamepad: which handheld board the micro:bit is plugged into ----
    let gamepad = BitCatcherGamepad.JoystickBit
    let tinkerHandlers: (() => void)[] = [null, null, null, null]
    let tinkerPolling = false

    // ---- controller joystick tuning ----
    let centre = 512
    let range = 512
    let dead = 90

    // ================================================================
    // STATE
    // ================================================================

    // ---- shared ----
    let mode = 0
    let started = false
    let armed = false
    // armed state the robot/test icon shows (startMode draws the No icon)
    let shownArmed = false
    let lastPacket = 0
    let userRadioHandler: (name: string, value: number) => void = null

    // ---- robot ----
    let robotMode = ROBOTMODE_HUMAN
    let escOutputOn = false
    let escOnTime = 0
    let gotPacket = false
    let linkPackets = 0
    let linkOk = false
    let rxThrottle = 0
    let rxTurn = 0
    // slow average of each accelerometer axis: gravity, tilt and steady driving
    let baseX = 0
    let baseY = 0
    let baseZ = 0
    // last drive command that counted as a change, and when
    let hitRefThrottle = 0
    let hitRefTurn = 0
    let driveChangeTime = 0
    let lastHitTime = 0
    // hit detected, not yet taken by "robot was hit"
    let hitPending = false
    // "robot was hit" returned true; no new hit counts until that "on sentry" run ends
    let hitReacting = false
    let whacking = false
    // control.millis() of the last weapon position change
    let weaponMoveTime = 0
    let lastFlipSeq = -1
    let weaponFlipped = false
    // percent of full speed; startMode loads the saved value. 50 until one is saved
    let driveSpeed = 50
    // last drive speed the controller acked with "spa"; -1 = not acked
    let speedAcked = -1
    let koPlayed = false
    // random start so a robot reboot does not repeat a number the controller already saw
    let hitSeq = randint(1, 30000)
    // "on human mode" / "on sentry" handlers; the defaults are the built-in behaviour
    let humanHandler: () => void = defaultHuman
    let sentryHandler: () => void = defaultSentry

    // ---- buttons (index = BitCatcherButton) ----
    // what each button does; "on BitCatcher button" replaces an entry.
    // Defaults: A toggle human/sentry, B toggle armed, C and D drive speed (top 70, left 50), E weapon, F flip weapon home
    let buttonHandlers: (() => void)[] = [toggleRobotMode, toggleArmed, speedButtonC,
        speedButtonD, swingWeapon, flipWeaponHome]
    let buttonRegistered = [false, false, false, false, false, false]
    let weaponVibrateMs = 100
    let hitVibrateMs = 80

    // ---- controller ----
    let enabled = false
    let buzzId = 0
    // "flip weapon home" presses; random start so a controller reboot does not
    // repeat a number the robot already saw
    let flipSeq = randint(1, 30000)
    let ctrlRobotMode = 0
    let ax = 0
    let ay = 0
    let displayBusy = false
    let hp = 5
    let lastHitSeq = -1
    // drive speed the speed corners show: the controller's last chosen speed
    // (saved in its own flash, 50 if never chosen) until the robot reports its
    // own with "sp", then the robot's. Shown even while the robot is off.
    let ctrlSpeed = 50
    let isKO = false
    let koShown = false
    let koHandler: () => void = null

    // ================================================================
    // START
    // ================================================================

    /**
     * Start the BitCatcher firmware for this board. Put it last in "on start",
     * after any settings blocks. On a robot or test board, put it FIRST if you
     * have other blocks in "on start": the ESC lines must be set up right away.
     * Do not use "radio on received value" or radio.setGroup in your own program:
     * the extension owns the radio. Use "on other radio value" instead.
     * @param board which board this micro:bit is
     */
    //% blockId=bitcatcher_start block="start BitCatcher as %board"
    //% group="Start" weight=100
    export function start(board: BitCatcherBoard): void {
        if (started) {
            return
        }
        started = true
        if (board != BitCatcherBoard.Controller) {
            bootPins()
        }
        // mode is still 0 until here, so packets that arrived during boot are ignored
        radio.onReceivedValue(onRadio)
        mode = board
        refillHealth()
        radio.setGroup(radioGroup)
        radio.setFrequencyBand(radioChannel)
        startMode()
        if (board != BitCatcherBoard.Controller) {
            control.inBackground(armedIconLoop)
        }
        if (board == BitCatcherBoard.Robot) {
            // the user's mode behaviour runs in its own loop, so a pause there
            // never delays the link / failsafe checks in robotLoop
            basic.forever(behaviourLoop)
            control.inBackground(hitLoop)
            control.inBackground(speedReportLoop)
        }
        basic.forever(function () {
            if (mode == BitCatcherBoard.Robot) {
                robotLoop()
            } else if (mode == BitCatcherBoard.Controller) {
                controllerLoop()
            } else if (mode == BitCatcherBoard.Test) {
                testLoop()
            }
        })
    }

    /**
     * The minimum program in one block: set the pair code, then start BitCatcher
     * for this board. The same as "set pair code to" followed by "start BitCatcher
     * as". Put it in "on start", after any other settings blocks.
     * @param board which board this micro:bit is
     * @param code four digits, the same on the robot and its controller, eg: 1011
     */
    //% blockId=bitcatcher_start_pair block="start BitCatcher as %board with pair code %code"
    //% group="Start" weight=101 code.min=1010 code.max=9983 code.defl=1011
    export function startWithPairCode(board: BitCatcherBoard, code: number): void {
        if (started) {
            return
        }
        setPairCode(code)
        start(board)
    }

    // ================================================================
    // SETTINGS BLOCKS (use before "start BitCatcher")
    // ================================================================

    /**
     * Pair code: the robot and its controller must use the same four digits.
     * The first two are the radio group (10..99), the last two the radio
     * channel (10..83), so 1011 is group 10, channel 11. A code outside
     * those ranges is ignored.
     * @param code four digits, eg: 1011
     */
    //% blockId=bitcatcher_set_pair_code block="set pair code to %code"
    //% group="Settings" weight=95 code.min=1010 code.max=9983
    export function setPairCode(code: number): void {
        let group = Math.idiv(code, 100)
        let channel = code % 100
        if (group < 10 || group > 99 || channel < 10 || channel > MAX_RADIO_CHANNEL) {
            return
        }
        setRadioGroup(group)
        setRadioChannel(channel)
    }

    /**
     * Radio group. Each robot/controller pair needs its own group.
     * @param id radio group 0..255, eg: 10
     */
    //% blockId=bitcatcher_set_group block="set radio group to %id"
    //% group="Settings" weight=90 id.min=0 id.max=255
    export function setRadioGroup(id: number): void {
        radioGroup = Math.constrain(id, 0, MAX_RADIO_GROUP)
        if (started) {
            radio.setGroup(radioGroup)
        }
    }

    /**
     * Radio channel (frequency band, 2400 + n MHz). The robot and its controller
     * must use the same channel; move pairs to different channels if the radio
     * is crowded.
     * @param band channel 0..83, eg: 11
     */
    //% blockId=bitcatcher_set_channel block="set radio channel to %band"
    //% group="Settings" weight=88 band.min=0 band.max=83
    export function setRadioChannel(band: number): void {
        radioChannel = Math.constrain(band, 0, MAX_RADIO_CHANNEL)
        if (started) {
            radio.setFrequencyBand(radioChannel)
        }
    }

    /**
     * Controller: hits to KO.
     * @param hits eg: 5
     */
    //% blockId=bitcatcher_set_hp block="set hits to KO %hits"
    //% group="Settings" weight=70 hits.min=1 hits.max=50
    export function setMaxHealth(hits: number): void {
        maxHp = Math.max(1, hits)
        if (!started) {
            hp = maxHp
        }
    }

    /**
     * Power limit, inside the system maximum of 100. On the controller the
     * stick's full travel gives this power; on the robot every drive command
     * (stick, sentry evade, test demo, "drive" block) is clamped to it.
     * Lower it while learning.
     * @param power 0..100, eg: 100
     */
    //% blockId=bitcatcher_set_power block="limit power to %power (system max 100)"
    //% group="Settings" weight=65 power.min=0 power.max=100
    export function setMaxPower(power: number): void {
        maxPower = Math.constrain(power, 0, SYSTEM_MAX_POWER)
    }

    /**
     * Controller: which gamepad the micro:bit is plugged into. Use it before
     * "start BitCatcher"; it does nothing after that, because the two gamepads
     * use P12 and P16 in opposite directions. Default: Joystick:bit.
     * On the TinkerBott, buttons C, D, E, F are the Up, Left, Down, Right keys.
     * @param pad which gamepad
     */
    //% blockId=bitcatcher_set_gamepad block="set gamepad to %pad"
    //% group="Settings" weight=62
    export function setGamepad(pad: BitCatcherGamepad): void {
        if (!started) {
            gamepad = pad
        }
    }

    /**
     * Controller: joystick rest reading, full-scale counts and dead zone.
     * @param c rest reading, eg: 512
     * @param r counts from rest for full command, eg: 512
     * @param d dead zone around rest, eg: 90
     */
    //% blockId=bitcatcher_set_joystick block="set joystick centre %c range %r dead zone %d"
    //% group="Settings" weight=60 advanced=true
    export function setJoystick(c: number, r: number, d: number): void {
        centre = c
        range = r
        dead = d
    }

    /**
     * Robot: weapon servo angles on P2, inside the servo range 0..180. Rest is
     * the home until "flip weapon home" swaps the two; the robot remembers the
     * flip when it is switched off.
     * @param rest angle at rest, eg: 40
     * @param swing angle at the end of a swing, eg: 120
     */
    //% blockId=bitcatcher_set_weapon block="set weapon rest %rest swing %swing"
    //% group="Settings" weight=55 rest.min=0 rest.max=180 swing.min=0 swing.max=180
    export function setWeaponAngles(rest: number, swing: number): void {
        weaponRestAngle = Math.constrain(rest, SERVO_MIN_ANGLE, SERVO_MAX_ANGLE)
        weaponSwingAngle = Math.constrain(swing, SERVO_MIN_ANGLE, SERVO_MAX_ANGLE)
    }

    // ================================================================
    // HUMAN / SENTRY MODE BLOCKS (robot board; controller A switches mode)
    // ================================================================

    /**
     * Robot: what the robot does in human mode. Runs over and over (about
     * every 20 ms) while the robot is in human mode. Without this block the
     * robot drives with the controller's stick:
     * drive throttle (controller throttle) turn (controller turn).
     * Arming, the link, the failsafe and the power limit are still handled by
     * the extension, so a pause in here can never keep the robot driving.
     */
    //% blockId=bitcatcher_on_human block="on human mode"
    //% group="Human mode" weight=100
    //% snippet="bitcatcher.onHumanMode(function () {\n    bitcatcher.driveRobot(bitcatcher.controllerThrottle(), bitcatcher.controllerTurn())\n})"
    export function onHumanMode(handler: () => void): void {
        humanHandler = handler
    }

    /**
     * Robot: drive with the controller's stick. Same as
     * drive throttle (controller throttle) turn (controller turn): the default
     * human mode behaviour as one block.
     */
    //% blockId=bitcatcher_drive_stick block="drive with controller stick"
    //% group="Human mode" weight=95
    export function driveWithStick(): void {
        driveRobot(rxThrottle, rxTurn)
    }

    /**
     * Robot, human mode: how hard a jolt counts as a hit. The human mode hit
     * buzz is off for now, so this has no effect until it is back. A hit in
     * human mode only buzzes the controller; it never costs health and never sets
     * "robot was hit". Keep it above the sentry threshold so normal driving
     * (starts, stops, turns) does not buzz. Uses the same cooldown as sentry.
     * @param threshold impulse in mg, eg: 1600
     */
    //% blockId=bitcatcher_set_human_hit block="set human hit threshold %threshold mg"
    //% group="Human mode" weight=80 threshold.min=1 threshold.max=2000
    export function setHumanHitThreshold(threshold: number): void {
        humanHitThreshold = Math.max(1, threshold)
    }

    /**
     * Robot: throttle from the controller's stick, -100..100 (0 when the link
     * is down or the controller is disarmed).
     */
    //% blockId=bitcatcher_ctrl_throttle block="controller throttle"
    //% group="Human mode" weight=90
    export function controllerThrottle(): number {
        return rxThrottle
    }

    /**
     * Robot: turn from the controller's stick, -100..100.
     */
    //% blockId=bitcatcher_ctrl_turn block="controller turn"
    //% group="Human mode" weight=85
    export function controllerTurn(): number {
        return rxTurn
    }

    /**
     * Robot: what the robot does in sentry mode. Runs over and over (about
     * every 20 ms) while the robot is in sentry mode. The extension detects
     * hits and reports them to the controller; use "robot was hit" to react.
     * Without this block the robot holds still and, on a hit, does a random
     * evade at power 40 for 1000 ms, then stops and stays still for 1000 ms.
     */
    //% blockId=bitcatcher_on_sentry block="on sentry"
    //% group="Sentry mode" weight=100
    //% snippet="bitcatcher.onSentry(function () {\n    if (bitcatcher.wasHit()) {\n        bitcatcher.randomEvade(40, 1000)\n        bitcatcher.driveRobot(0, 0)\n        basic.pause(1000)\n    } else {\n        bitcatcher.driveRobot(0, 0)\n    }\n})"
    export function onSentry(handler: () => void): void {
        sentryHandler = handler
    }

    /**
     * Robot, inside "on sentry": the default sentry behaviour as one block.
     * On a hit: random evade, stop, and stay still for the settle time.
     * Otherwise: hold still. Same as
     * if (robot was hit) { random evade; drive 0 0; pause settle } else { drive 0 0 }
     * @param power smallest |throttle| + |turn| of the evade, eg: 40
     * @param evadeMs how long the evade drives, eg: 1000
     * @param settleMs still time afterwards before a hit counts, eg: 1000
     */
    //% blockId=bitcatcher_sentry_default block="guard and evade on hit|power at least %power for %evadeMs ms|settle %settleMs ms"
    //% group="Sentry mode" weight=97 power.min=0 power.max=200
    //% evadeMs.min=0 evadeMs.max=5000 settleMs.min=0 settleMs.max=5000
    export function guardAndEvade(power: number, evadeMs: number, settleMs: number): void {
        if (wasHit()) {
            randomEvade(power, evadeMs)
            drive(0, 0)
            basic.pause(settleMs)
        } else {
            drive(0, 0)
        }
    }

    /**
     * Robot, inside "on sentry": true once for each hit. From then until this
     * run of "on sentry" finishes, no new hit counts (so your own evade does
     * not count as a hit); the hit cooldown starts after that.
     */
    //% blockId=bitcatcher_was_hit block="robot was hit"
    //% group="Sentry mode" weight=95
    export function wasHit(): boolean {
        if (!hitPending) {
            return false
        }
        hitPending = false
        hitReacting = true
        return true
    }

    /**
     * Robot: drive in a random direction for a time, then keep going (stop it
     * with "drive throttle 0 turn 0"). Power is the smallest |throttle| + |turn|
     * that actually moves the robot: raise it if the robot only hums.
     * Limited to the drive speed and the power limit.
     * @param power 0..200, eg: 40
     * @param ms how long to drive before returning, eg: 1000
     */
    //% blockId=bitcatcher_random_evade block="random evade power at least %power for %ms ms"
    //% group="Sentry mode" weight=90 power.min=0 power.max=200 ms.min=0 ms.max=5000
    export function randomEvade(power: number, ms: number): void {
        let throttle_rd = 100 * Math.random()
        basic.pause(10)
        throttle_rd += -100 * Math.random()
        let turn_rd = 100 * Math.random()
        basic.pause(10)
        turn_rd += -100 * Math.random()
        // make sure the evade actually moves the robot
        if (Math.abs(throttle_rd) + Math.abs(turn_rd) < power) {
            let dir = throttle_rd < 0 ? -1 : 1
            if (throttle_rd == 0) {
                dir = Math.randomBoolean() ? 1 : -1
            }
            throttle_rd = dir * (power - Math.abs(turn_rd))
        }
        // limited, not scaled, so a small evade is still strong enough to move
        drive(Math.constrain(throttle_rd, 0 - driveSpeed, driveSpeed),
            Math.constrain(turn_rd, 0 - driveSpeed, driveSpeed))
        basic.pause(ms)
    }

    /**
     * Sentry mode: how hard a jolt counts as a hit, and the gap between hits.
     * @param threshold impulse in mg, eg: 200
     * @param cooldown ms after a hit before another counts, eg: 500
     */
    //% blockId=bitcatcher_set_hit block="set hit threshold %threshold mg cooldown %cooldown ms"
    //% group="Sentry mode" weight=80
    export function setHitSensitivity(threshold: number, cooldown: number): void {
        hitThreshold = Math.max(1, threshold)
        hitCooldownMs = Math.max(0, cooldown)
    }

    // ================================================================
    // ROBOT BLOCKS
    // ================================================================

    /**
     * Robot/test: true while armed (controller B toggle, or test B).
     */
    //% blockId=bitcatcher_is_armed block="robot is armed"
    //% group="Robot" weight=90
    export function isArmed(): boolean {
        return armed
    }

    /**
     * Robot: true while the controller link is up and ESC pulses are on.
     */
    //% blockId=bitcatcher_is_linked block="controller is linked"
    //% group="Robot" weight=85
    export function isLinked(): boolean {
        return linkOk && escOutputOn
    }

    // ================================================================
    // BUTTON BLOCKS
    // ================================================================

    /**
     * Run your own code when a BitCatcher button is pressed. This REPLACES the
     * button's built-in action, so put the blocks you still want inside (eg
     * "toggle robot armed", "swing weapon"). Defaults: A toggle robot
     * mode (human/sentry), B toggle robot armed, top button drive speed 70,
     * left button drive speed 50 (Joystick:bit: D and C; TinkerBott: C and D), E swing weapon, F flip weapon home. C-F are the gamepad buttons (TinkerBott:
     * Up, Left, Down, Right keys) and work on the controller only; A and B work on every board. Use this block
     * rather than "on button pressed" for A and B, so the two do not fight.
     * @param button which button
     */
    //% blockId=bitcatcher_on_button block="on BitCatcher button %button pressed"
    //% group="Buttons" weight=100
    export function onButton(button: BitCatcherButton, handler: () => void): void {
        buttonHandlers[button] = handler
        if (started) {
            registerButton(button)
        }
    }

    /**
     * Controller vibration lengths. Swing and flip weapon are one buzz; a hit is three
     * quick pulses, so the two feel different.
     * @param weaponMs buzz when the swing or flip weapon button is pressed, eg: 100
     * @param hitMs length of each of the three pulses when the robot takes a hit, eg: 80
     */
    //% blockId=bitcatcher_set_vibration block="set vibration weapon %weaponMs ms hit %hitMs ms"
    //% group="Buttons" weight=95
    //% weaponMs.min=0 weaponMs.max=1000 hitMs.min=0 hitMs.max=1000
    export function setVibration(weaponMs: number, hitMs: number): void {
        weaponVibrateMs = Math.max(0, weaponMs)
        hitVibrateMs = Math.max(0, hitMs)
    }

    /**
     * Controller: arm or disarm the robot. Arming refills health and clears a KO.
     * Test board: arm or disarm the test drive.
     */
    //% blockId=bitcatcher_toggle_armed block="toggle robot armed"
    //% group="Buttons" weight=90
    export function toggleArmed(): void {
        if (mode == BitCatcherBoard.Controller) {
            if (!enabled) {
                refillHealth()
            }
            enabled = !enabled
        } else if (mode == BitCatcherBoard.Test) {
            setArmed(!armed)
        }
    }

    /**
     * Swing the weapon once. On the controller this buzzes and tells the robot;
     * on a robot or test board it swings the servo on P2 directly.
     */
    //% blockId=bitcatcher_whack block="swing weapon"
    //% group="Buttons" weight=85
    export function swingWeapon(): void {
        if (mode == BitCatcherBoard.Controller) {
            radio.sendValue("w", 1)
            buzz(weaponVibrateMs, 1)
        } else if (mode == BitCatcherBoard.Robot || mode == BitCatcherBoard.Test) {
            control.inBackground(whack)
        }
    }

    /**
     * Swap the weapon's home and swing angles: the weapon moves to the other
     * side and rests there, and "swing weapon" then goes the other way. Use it
     * again to swap back. The robot ignores it while disarmed or mid-swing, and
     * remembers it when it is switched off. On the controller it buzzes like
     * "swing weapon".
     */
    //% blockId=bitcatcher_flip_weapon block="flip weapon home"
    //% group="Buttons" weight=83
    export function flipWeaponHome(): void {
        if (mode == BitCatcherBoard.Controller) {
            flipSeq += 1
            // sent twice for reliability; the robot ignores repeats of the same number
            radio.sendValue("f", flipSeq)
            radio.sendValue("f", flipSeq)
            // same buzz as "swing weapon"
            buzz(weaponVibrateMs, 1)
        } else if (mode == BitCatcherBoard.Robot || mode == BitCatcherBoard.Test) {
            control.inBackground(flipWeapon)
        }
    }

    /**
     * Set the robot's top drive speed, for throttle and turn. The robot starts
     * at 50 percent and remembers the speed when it is switched off. Works
     * while armed or disarmed. Does nothing on a test board or before
     * "start BitCatcher".
     * @param percent 10..100, eg: 50
     */
    //% blockId=bitcatcher_set_speed block="set drive speed to %percent percent"
    //% group="Buttons" weight=82 percent.min=10 percent.max=100
    export function setDriveSpeed(percent: number): void {
        if (mode == BitCatcherBoard.Controller) {
            // sent twice for reliability; a repeat of the same speed changes nothing
            radio.sendValue("p", percent)
            radio.sendValue("p", percent)
            setCtrlSpeed(percent)
        } else if (mode == BitCatcherBoard.Robot) {
            changeDriveSpeed(percent)
        }
    }

    /**
     * Controller: switch the robot to human or sentry mode and show H or S.
     * Refills health only while the robot is armed. Robot board: switch its own mode.
     * @param newMode which mode
     */
    //% blockId=bitcatcher_set_mode block="switch robot to %newMode mode"
    //% group="Buttons" weight=80
    export function setRobotMode(newMode: BitCatcherRobotMode): void {
        if (mode == BitCatcherBoard.Controller) {
            radio.sendValue("a", newMode)
            if (enabled) {
                refillHealth()
            }
            ctrlRobotMode = newMode
            // a KO that is not cleared is shown again after the H or S
            koShown = false
            showMessage(newMode == BitCatcherRobotMode.Sentry ? "S" : "H")
        } else if (mode == BitCatcherBoard.Robot) {
            changeRobotMode(newMode)
        }
    }

    /**
     * Controller: switch the robot between human and sentry mode and show
     * H or S. Refills health only while the robot is armed. Does nothing on a robot or test board.
     */
    //% blockId=bitcatcher_toggle_mode block="toggle robot human / sentry mode"
    //% group="Buttons" weight=78
    export function toggleRobotMode(): void {
        if (mode == BitCatcherBoard.Controller) {
            setRobotMode(ctrlRobotMode == ROBOTMODE_SENTRY ? BitCatcherRobotMode.Human : BitCatcherRobotMode.Sentry)
        }
    }

    /**
     * Controller: scroll "C" to show this board is the controller.
     */
    //% blockId=bitcatcher_check block="show controller check"
    //% group="Buttons" weight=75
    export function showControllerCheck(): void {
        if (mode == BitCatcherBoard.Controller) {
            showMessage("C")
        }
    }

    // ================================================================
    // CONTROLLER BLOCKS
    // ================================================================

    /**
     * Controller: hits left before KO.
     */
    //% blockId=bitcatcher_health block="health"
    //% group="Controller" weight=90
    export function health(): number {
        return hp
    }

    /**
     * Controller: true while the robot is enabled (B toggle).
     */
    //% blockId=bitcatcher_enabled block="robot enabled"
    //% group="Controller" weight=85
    export function isEnabled(): boolean {
        return enabled
    }

    /**
     * Controller: refill health and clear a KO, without arming.
     */
    //% blockId=bitcatcher_reset_health block="reset health"
    //% group="Controller" weight=80
    export function resetHealth(): void {
        refillHealth()
        if (mode == BitCatcherBoard.Controller) {
            basic.clearScreen()
        }
    }
    function refillHealth() {
        hp = maxHp
        isKO = false
        koShown = false
    }

    /**
     * Controller: run code when health reaches 0.
     */
    //% blockId=bitcatcher_on_ko block="on knockout"
    //% group="Controller" weight=75
    export function onKnockout(handler: () => void): void {
        koHandler = handler
    }

    // ================================================================
    // ADVANCED BLOCKS
    // ================================================================

    /**
     * Run code for radio values the BitCatcher protocol does not use.
     * Names e, t, s, w, f, a, k and hit are handled by the extension.
     */
    //% blockId=bitcatcher_on_radio block="on other radio value"
    //% draggableParameters="reporter"
    //% group="Advanced" weight=90 advanced=true
    export function onOtherRadioValue(handler: (name: string, value: number) => void): void {
        userRadioHandler = handler
    }

    /**
     * Robot/test: set drive output, then clamp it to the power limit. On the
     * robot it is first scaled by the drive speed (at 50, throttle 100 drives
     * at 50). Use it in
     * "on human mode" and "on sentry" (or on a test board). It holds until the
     * next drive command. Ignored while disarmed or before the link is up.
     * @param throttle -100..100, eg: 0
     * @param turn -100..100, eg: 0
     */
    //% blockId=bitcatcher_drive block="drive throttle %throttle turn %turn"
    //% group="Robot" weight=95
    //% throttle.min=-100 throttle.max=100 turn.min=-100 turn.max=100
    export function driveRobot(throttle: number, turn: number): void {
        if (mode == BitCatcherBoard.Robot) {
            throttle = throttle * driveSpeed / 100
            turn = turn * driveSpeed / 100
        }
        drive(throttle, turn)
    }

    // ================================================================
    // SHARED: PWM output, drive, arming
    // ================================================================

    // All PWM pins share one timer (PWM0). pins.servoWritePin / servoSetPulse force
    // it back to 20 ms (50 Hz), so they must NOT be used anywhere in robot/test mode:
    // every PWM output goes through pwmPulse().
    // Set a pulse width in us on the PWM_PERIOD_US frame. 0 = line held low.
    function pwmPulse(pin: AnalogPin, us: number) {
        let v = Math.round(us * 1024 / PWM_PERIOD_US)
        pins.analogWritePin(pin, Math.constrain(v, 0, 1023))
    }
    // Weapon servo angle 0..180, same mapping as servoWritePin (500 + angle * 2000 / 180 us)
    function weaponAngle(angle: number) {
        pwmPulse(AnalogPin.P2, 500 + angle * 2000 / 180)
        weaponMoveTime = control.millis()
    }
    // Swing/flip fibers only: wait out the rest of WEAPON_MOVE_DELAY_MS after
    // the last position change (e.g. the take hold at arming)
    function weaponWaitAfterMove() {
        let left = WEAPON_MOVE_DELAY_MS - (control.millis() - weaponMoveTime)
        if (left > 0) {
            basic.pause(left)
        }
    }
    function homeAngle(): number {
        return weaponFlipped ? weaponSwingAngle : weaponRestAngle
    }
    // No pulses: the servo stops holding, so the weapon can be turned by hand
    function weaponLimp() {
        pwmPulse(AnalogPin.P2, 0)
    }
    function drive(throttle: number, turn: number) {
        if (!armed) {
            throttle = 0
            turn = 0
        }
        // No controller link = no pulses at all; P0/P1 stay held low
        if (!escOutputOn) {
            return
        }
        // Right after the link comes up, hold neutral so the ESC can arm
        if (control.millis() - escOnTime < ESC_NEUTRAL_HOLD_MS) {
            throttle = 0
            turn = 0
        }
        // user power limit (itself inside SYSTEM_MAX_POWER)
        throttle = Math.constrain(throttle, 0 - maxPower, maxPower)
        turn = Math.constrain(turn, 0 - maxPower, maxPower)
        if (Math.abs(throttle - hitRefThrottle) + Math.abs(turn - hitRefTurn) >= HIT_DRIVE_STEP) {
            hitRefThrottle = throttle
            hitRefTurn = turn
            driveChangeTime = control.millis()
        }
        // inverted: positive = forward
        pwmPulse(AnalogPin.P1, NEUTRAL_US - throttle * US_PER_POWER)
        pwmPulse(AnalogPin.P0, NEUTRAL_US + turn * US_PER_POWER)
    }
    // Start servo pulses at neutral. Called when the controller link comes up.
    function escOutputsOn() {
        if (escOutputOn) {
            return
        }
        escOutputOn = true
        escOnTime = control.millis()
        pwmPulse(AnalogPin.P1, NEUTRAL_US)
        pwmPulse(AnalogPin.P0, NEUTRAL_US)
    }
    // Stop servo pulses and hold both lines low (0 % duty). Takes effect at the
    // next PWM frame boundary, so a pulse in progress finishes cleanly.
    // Never use digitalWritePin on P0/P1/P2 after boot: it releases the PWM
    // channel, and re-attaching outputs a runt pulse and can steal P2's channel.
    function escOutputsLow() {
        escOutputOn = false
        pwmPulse(AnalogPin.P1, 0)
        pwmPulse(AnalogPin.P0, 0)
    }
    // Boot only: load "always low" into all four PWM channel buffers
    // (they start at 0 = always HIGH).
    function primePwmChannels() {
        for (let index = 0; index < 4; index++) {
            pins.analogWritePin(AnalogPin.P8, 0)
            // more than two 20 ms frames (default period at boot), so the value is loaded
            basic.pause(50)
            // release the channel; its value stays low
            pins.digitalWritePin(DigitalPin.P8, 0)
        }
    }
    // Boot pin sequence for robot/test boards (never on the controller:
    // P1/P2 are the joystick's analog inputs there).
    function bootPins() {
        pins.setAudioPinEnabled(false)
        // Float the ESC lines: input with no pull (default pull is down)
        pins.digitalReadPin(DigitalPin.P1)
        pins.setPull(DigitalPin.P1, PinPullMode.PullNone)
        pins.digitalReadPin(DigitalPin.P0)
        pins.setPull(DigitalPin.P0, PinPullMode.PullNone)
        basic.pause(BOOT_FLOAT_MS)
        // then hold them low; they stay low until the controller connects
        pins.digitalWritePin(DigitalPin.P1, 0)
        pins.digitalWritePin(DigitalPin.P0, 0)
        pins.digitalWritePin(DigitalPin.P2, 0)
        primePwmChannels()
        // Attach P1 and P0 to their PWM channels now, at 0 % duty (line stays low).
        // They keep these channels for the whole run.
        pins.analogWritePin(AnalogPin.P1, 0)
        pins.analogWritePin(AnalogPin.P0, 0)
        // set the shared PWM frame (needs a pin already in PWM mode)
        pins.analogSetPeriod(AnalogPin.P1, PWM_PERIOD_US)
        basic.pause(BOOT_HOLD_MS)
        // Weapon: attach P2 to its PWM channel here, as before, but at 0 % duty
        // (limp), so it does not move at power-on. It first moves to its saved
        // home when the robot is armed. (Before 2026-12-04 it drove home here.)
        weaponFlipped = settings.readNumber(FLIP_KEY) == 1
        weaponLimp()
    }
    // robot/test: change armed state. Runs in the radio handler and in
    // robotLoop (failsafe), so it must never touch the display or pause:
    // basic.show... waits for a running animation, even with interval 0.
    // armedIconLoop shows the new state.
    function setArmed(on: boolean) {
        if (on == armed) {
            return
        }
        armed = on
        if (armed) {
            koPlayed = false
            // the weapon takes hold at its home (a fast move from wherever it was)
            weaponAngle(homeAngle())
            resetHitBaseline()
        } else {
            weaponLimp()
            // Disarmed: keep sending neutral; pulses stop only on link loss
            drive(0, 0)
        }
    }
    // robot/test: the only place that shows the armed state after boot. It may
    // wait for the display; nothing else depends on it.
    function armedIconLoop() {
        // pair code first (robot only), then the armed / disarmed icon again
        if (mode == BitCatcherBoard.Robot) {
            basic.showString(pairCodeText())
            basic.showIcon(armed ? IconNames.Happy : IconNames.No, ICON_MS)
            shownArmed = armed
        }
        while (true) {
            if (shownArmed != armed) {
                shownArmed = armed
                basic.showIcon(shownArmed ? IconNames.Happy : IconNames.No, ICON_MS)
            }
            basic.pause(20)
        }
    }
    function playDeathSound() {
        music.startMelody(music.builtInMelody(Melodies.Wawawawaa), MelodyOptions.Once)
    }

    // ================================================================
    // ROBOT
    // ================================================================

    function robotLoop() {
        // gotPacket: no link is assumed at boot, even in the first FAILSAFE_MS
        linkOk = gotPacket && control.millis() - lastPacket < FAILSAFE_MS
        if (!linkOk) {
            rxThrottle = 0
            rxTurn = 0
            // stop the pulses first
            if (escOutputOn) {
                escOutputsLow()
            }
            setArmed(false)
        } else if (!escOutputOn && linkPackets >= LINK_MIN_PACKETS) {
            // controller connected (or reconnected) and streaming: start pulses at neutral.
            // A lone packet must not start pulses (scope 2026-11-24 15:16).
            escOutputsOn()
        }
        basic.pause(20)
    }
    // Robot: report the drive speed to the controller ("sp") each time the link
    // comes up and after each speed change, until the controller acks the same
    // value ("spa"). Own fiber: reads escOutputOn only, never changes the link.
    function speedReportLoop() {
        let wasLinked = false
        while (true) {
            if (escOutputOn && !wasLinked) {
                // link came up (again): the controller may have rebooted
                speedAcked = -1
            }
            wasLinked = escOutputOn
            if (escOutputOn && speedAcked != driveSpeed) {
                radio.sendValue("sp", driveSpeed)
            }
            basic.pause(SPEED_REPORT_MS)
        }
    }
    // The user's (or default) behaviour for the current robot mode
    function behaviourLoop() {
        if (robotMode == ROBOTMODE_SENTRY) {
            sentryHandler()
            if (hitReacting) {
                // reaction finished: the cooldown starts now
                hitReacting = false
                lastHitTime = control.millis()
            }
        } else {
            humanHandler()
        }
        basic.pause(20)
    }
    function defaultHuman() {
        driveWithStick()
    }
    function defaultSentry() {
        guardAndEvade(40, 1000, 1000)
    }
    // Robot: switch mode. Stop first, so a mode with no drive blocks does not
    // keep the last command of the previous mode.
    function changeRobotMode(newMode: number) {
        if (newMode != robotMode) {
            robotMode = newMode
            drive(0, 0)
        }
        resetHitBaseline()
    }
    // Reads every sensor update in its own loop: an impact lasts one or two
    // readings, so a slower loop misses it. All three axes count, so a hammer
    // from above does too.
    function hitLoop() {
        while (true) {
            detectHit()
            basic.pause(HIT_SAMPLE_MS)
        }
    }
    // An impulse is a jump away from the slow average of the last 200 ms.
    function detectHit() {
        let dx = input.acceleration(Dimension.X) - baseX
        let dy = input.acceleration(Dimension.Y) - baseY
        let dz = input.acceleration(Dimension.Z) - baseZ
        baseX += dx * HIT_BASE_RATE
        baseY += dy * HIT_BASE_RATE
        baseZ += dz * HIT_BASE_RATE
        // Human mode uses its own, higher threshold (driving jolts look like
        // hits) and its hits only buzz the controller (FR-HUM-08, FR-HUM-09)
        let human = robotMode != ROBOTMODE_SENTRY
        // Not gated on hitPending: an "on sentry" that never uses "robot was
        // hit" must not stop hits being reported to the controller. While the
        // robot reacts to a hit (hitReacting) no new hit counts.
        if (!armed || hitReacting || whacking || human && !HUMAN_HIT_BUZZ) {
            return
        }
        let now = control.millis()
        if (now - lastHitTime < hitCooldownMs) {
            return
        }
        let threshold = human ? humanHitThreshold : hitThreshold
        if (now - driveChangeTime < HIT_DRIVE_MS) {
            threshold = threshold * HIT_DRIVE_FACTOR
        }
        if (Math.sqrt(dx * dx + dy * dy + dz * dz) > threshold) {
            lastHitTime = now
            hitSeq += 1
            // sent twice for reliability; controller ignores repeats of the same number.
            // The controller decides from its own mode: sentry = health -1 and
            // buzz, human = buzz only.
            radio.sendValue("hit", hitSeq)
            radio.sendValue("hit", hitSeq)
            if (!human) {
                // "on sentry" picks it up with "robot was hit"
                hitPending = true
            }
        }
    }
    function resetHitBaseline() {
        baseX = input.acceleration(Dimension.X)
        baseY = input.acceleration(Dimension.Y)
        baseZ = input.acceleration(Dimension.Z)
        lastHitTime = control.millis()
        hitPending = false
    }
    function limitSpeed(percent: number): number {
        return Math.round(Math.constrain(percent, MIN_DRIVE_SPEED, MAX_DRIVE_SPEED))
    }
    // Takes effect at the next drive command. Runs in the radio handler, so
    // the flash write is in the background.
    function changeDriveSpeed(percent: number) {
        percent = limitSpeed(percent)
        if (percent == driveSpeed) {
            return
        }
        driveSpeed = percent
        control.inBackground(function () {
            settings.writeNumber(SPEED_KEY, driveSpeed)
        })
    }
    // Controller: the speed the corners show, saved so it shows at the next
    // power-on before the robot reports. May run in the radio handler, so the
    // flash write is in the background.
    function setCtrlSpeed(percent: number) {
        percent = limitSpeed(percent)
        if (percent == ctrlSpeed) {
            return
        }
        ctrlSpeed = percent
        control.inBackground(function () {
            settings.writeNumber(SPEED_KEY, ctrlSpeed)
        })
    }
    // Swap home and swing angles and move to the new home
    function flipWeapon() {
        if (!armed || whacking) {
            return
        }
        whacking = true
        weaponWaitAfterMove()
        // disarmed during the wait: no flip, stay limp
        if (!armed) {
            whacking = false
            return
        }
        weaponFlipped = !weaponFlipped
        weaponAngle(homeAngle())
        // move time, then the wait after the position change
        basic.pause(300 + WEAPON_MOVE_DELAY_MS)
        // after the move: a flash write can stop the processor for a moment
        settings.writeNumber(FLIP_KEY, weaponFlipped ? 1 : 0)
        // the weapon's own recoil must not count as a hit
        lastHitTime = control.millis()
        whacking = false
    }
    // Weapon swing (controller E button / P14)
    function whack() {
        if (!armed || whacking) {
            return
        }
        whacking = true
        weaponWaitAfterMove()
        // disarmed during the wait: no swing, stay limp
        if (!armed) {
            whacking = false
            return
        }
        weaponAngle(weaponFlipped ? weaponRestAngle : weaponSwingAngle)
        // swing time, then the wait after the position change
        basic.pause(300 + WEAPON_MOVE_DELAY_MS)
        // disarmed during the swing: stay limp
        if (armed) {
            weaponAngle(homeAngle())
        }
        basic.pause(300 + WEAPON_MOVE_DELAY_MS)
        // the weapon's own recoil must not count as a hit
        lastHitTime = control.millis()
        whacking = false
    }

    // ================================================================
    // GAMEPAD (controller board)
    // ================================================================
    //              Joystick:bit       TinkerBott
    // turn / throttle  P1 / P2        P2 reversed / P1 (seen on the bench 2026-12-02)
    // C D E F      P12 P13 P14 P15    P16 P13 P14 P15 (Up Left Down Right)
    // vibration    P16, 0 = on        P12, 1 = on
    // The stick press (TinkerBott P8) is not used.

    function initGamepad() {
        if (gamepad == BitCatcherGamepad.TinkerBott) {
            // never call initJoystickBit here: it drives P16 (Up key) high
            // and pulls P12 (motor) up
            pins.digitalWritePin(DigitalPin.P12, 0)
            pins.setPull(DigitalPin.P13, PinPullMode.PullUp)
            pins.setPull(DigitalPin.P14, PinPullMode.PullUp)
            pins.setPull(DigitalPin.P15, PinPullMode.PullUp)
            pins.setPull(DigitalPin.P16, PinPullMode.PullUp)
        } else {
            joystickbit.initJoystickBit()
        }
    }
    // stick left/right (turn)
    function stickX(): number {
        if (gamepad == BitCatcherGamepad.TinkerBott) {
            // P2, mirrored about the rest reading: left/right is reversed
            return 2 * centre - joystickbit.getRockerValue(joystickbit.rockerType.Y)
        }
        return joystickbit.getRockerValue(joystickbit.rockerType.X)
    }
    // stick forward/back (throttle)
    function stickY(): number {
        return joystickbit.getRockerValue(gamepad == BitCatcherGamepad.TinkerBott ?
            joystickbit.rockerType.X : joystickbit.rockerType.Y)
    }
    // Buzz pattern, in the background (takeHit runs in the radio handler). A
    // new pattern replaces the one still playing.
    function buzz(ms: number, pulses: number) {
        if (ms <= 0) {
            return
        }
        buzzId += 1
        let id = buzzId
        control.inBackground(function () {
            for (let i = 0; i < pulses && id == buzzId; i++) {
                if (i > 0) {
                    basic.pause(BUZZ_GAP_MS)
                    if (id != buzzId) {
                        return
                    }
                }
                vibrate(ms)
            }
        })
    }
    function vibrate(ms: number) {
        if (gamepad == BitCatcherGamepad.TinkerBott) {
            pins.digitalWritePin(DigitalPin.P12, 1)
            basic.pause(ms)
            pins.digitalWritePin(DigitalPin.P12, 0)
        } else {
            joystickbit.Vibration_Motor(ms)
        }
    }
    function onGamepadButton(b: number, handler: () => void) {
        let index = b - BitCatcherButton.C
        if (gamepad == BitCatcherGamepad.TinkerBott) {
            // Do not use joystickbit.onButtonEvent here: it reads P12 every
            // 10 ms, which turns the motor pin back into an input
            tinkerHandlers[index] = handler
            if (!tinkerPolling) {
                tinkerPolling = true
                control.inBackground(pollTinkerBott)
            }
        } else {
            joystickbit.onButtonEvent(JOYSTICK_PINS[index], joystickbit.ButtonType.down, handler)
        }
    }
    // Same debounce as joystickbit: three low reads, 10 ms apart = pressed
    function pollTinkerBott() {
        const keys = [DigitalPin.P16, DigitalPin.P13, DigitalPin.P14, DigitalPin.P15]
        let lowReads = [0, 0, 0, 0]
        while (true) {
            for (let i = 0; i < 4; i++) {
                if (pins.digitalReadPin(keys[i]) != 0) {
                    lowReads[i] = 0
                } else if (lowReads[i] < 3) {
                    lowReads[i]++
                    if (lowReads[i] == 3 && tinkerHandlers[i]) {
                        control.inBackground(tinkerHandlers[i])
                    }
                }
            }
            basic.pause(10)
        }
    }

    // ================================================================
    // CONTROLLER
    // ================================================================

    function controllerLoop() {
        // both axes flipped: centre minus reading
        ax = centre - stickX()
        ay = centre - stickY()
        if (!displayBusy) {
            if (ctrlRobotMode == ROBOTMODE_SENTRY) {
                drawHealthBar()
            } else {
                drawJoystick()
            }
        }
        let t = 0
        let u = 0
        if (enabled) {
            t = scale(0 - ay)
            u = scale(0 - ax)
        }
        // armed state, sent every loop
        radio.sendValue("e", enabled ? 1 : 0)
        radio.sendValue("t", t)
        radio.sendValue("s", u)
        basic.pause(50)
    }
    // rocker offset -> -maxPower..maxPower
    function scale(a: number): number {
        if (Math.abs(a) < dead) {
            return 0
        }
        return Math.round(Math.constrain(Math.map(a, 0 - range, range, 0 - maxPower, maxPower), 0 - maxPower, maxPower))
    }
    // rocker offset -> LED position 0..4
    function toCell(a: number): number {
        return Math.round(Math.constrain(Math.map(a, 0 - range, range, 0, 4), 0, 4))
    }
    // Human mode display: dot follows the stick over the whole grid; middle
    // three LEDs of the bottom row lit = robot disarmed; the four corners =
    // drive speed (off = SPEED_LED_FULL_PERCENT or more, dim = less; see
    // ctrlSpeed). The dot
    // is drawn over a corner or the disarmed bar while it is on one.
    function drawJoystick() {
        let jx = toCell(ax)
        let jy = toCell(ay)
        // high speed = corners off, low speed = corners dim
        let speedB = 0
        if (ctrlSpeed < SPEED_LED_FULL_PERCENT) {
            speedB = SPEED_LED_DIM
        }
        for (let row = 0; row <= 4; row++) {
            for (let col = 0; col <= 4; col++) {
                if (col == jx && row == jy || !enabled && row == 4 && col >= 1 && col <= 3) {
                    led.plot(col, row)
                } else if ((row == 0 || row == 4) && (col == 0 || col == 4) && speedB > 0) {
                    led.plotBrightness(col, row, speedB)
                } else {
                    led.unplot(col, row)
                }
            }
        }
    }
    // Health bar: full-width rows, drains top to bottom. Bright = armed, dim = disarmed.
    function drawHealthBar() {
        if (isKO) {
            if (!koShown) {
                koShown = true
                displayBusy = true
                // in the background: scrolling here would stop the e/t/s
                // heartbeat for about 2 s and the robot would lose the link
                control.inBackground(showKnockout)
            }
            return
        }
        let litRows = Math.ceil(hp * 5 / maxHp)
        let b = enabled ? 255 : 40
        for (let row = 0; row <= 4; row++) {
            for (let col = 0; col <= 4; col++) {
                if (row >= 5 - litRows) {
                    led.plotBrightness(col, row, b)
                } else {
                    led.unplot(col, row)
                }
            }
        }
    }
    function showKnockout() {
        basic.showString("KO")
        basic.showIcon(IconNames.Skull)
        displayBusy = false
    }
    // The pair code the radio is on, as shown at power-on: four digits, or "?"
    // when the group / channel are not a pair code (set by "set radio group"
    // or "set radio channel" to values outside 10..99 / 10..83).
    function pairCodeText(): string {
        if (radioGroup < 10 || radioGroup > 99 || radioChannel < 10 || radioChannel > MAX_RADIO_CHANNEL) {
            return "?"
        }
        return "" + (radioGroup * 100 + radioChannel)
    }
    // Scroll a message without the health bar drawing over it
    function showMessage(msg: string) {
        displayBusy = true
        basic.showString(msg)
        basic.clearScreen()
        displayBusy = false
    }
    function takeHit() {
        if (isKO) {
            return
        }
        // human mode: buzz only (if HUMAN_HIT_BUZZ), no damage
        if (ctrlRobotMode != ROBOTMODE_SENTRY) {
            if (HUMAN_HIT_BUZZ) {
                buzz(hitVibrateMs, HIT_PULSES)
            }
            return
        }
        buzz(hitVibrateMs, HIT_PULSES)
        hp += -1
        if (hp <= 0) {
            hp = 0
            isKO = true
            // KO disarms the robot: controllerLoop sends "e" = 0 from now on
            enabled = false
            // tell the robot (sent 3x; robot plays the sound only once per KO)
            for (let index = 0; index < 3; index++) {
                radio.sendValue("k", 1)
            }
            playDeathSound()
            if (koHandler) {
                control.inBackground(koHandler)
            }
        }
    }

    // ================================================================
    // TEST (original demo, no controller)
    // ================================================================

    function testLoop() {
        if (!armed) {
            drive(0, 0)
            basic.pause(50)
            return
        }
        // forward
        rampThrottle(0, 50)
        basic.pause(1000)
        rampThrottle(50, 0)
        basic.pause(300)
        // turn in place
        drive(0, 50)
        basic.pause(400)
        drive(0, 0)
        basic.pause(300)
    }
    function rampThrottle(startValue: number, endValue: number) {
        let step = startValue < endValue ? 5 : -5
        for (let s = startValue; s != endValue; s += step) {
            drive(s, 0)
            basic.pause(20)
        }
        drive(endValue, 0)
    }

    // ================================================================
    // STARTUP PER MODE
    // ================================================================

    function startMode() {
        if (mode == BitCatcherBoard.Robot || mode == BitCatcherBoard.Test) {
            armed = false
            drive(0, 0)
            let savedSpeed = settings.readNumber(SPEED_KEY)
            if (savedSpeed) {
                driveSpeed = limitSpeed(savedSpeed)
            }
            basic.showString(mode == BitCatcherBoard.Robot ? "R" : "T")
            basic.showIcon(IconNames.No)
            resetHitBaseline()
            // the weapon is already limp from bootPins; kept in case it was armed
            if (!armed) {
                weaponLimp()
            }
            if (mode == BitCatcherBoard.Test) {
                // Test mode has no controller, so it gets pulses from boot.
                escOutputsOn()
            }
            registerButtons()
        } else if (mode == BitCatcherBoard.Controller) {
            radio.sendValue("a", ROBOTMODE_HUMAN)
            ctrlRobotMode = ROBOTMODE_HUMAN
            // No servo pulses here: P1/P2 are the joystick's analog inputs.
            initGamepad()
            // buttons before the "C" scroll, which blocks for about a second
            registerButtons()
            enabled = false
            let savedSpeed = settings.readNumber(SPEED_KEY)
            if (savedSpeed) {
                ctrlSpeed = limitSpeed(savedSpeed)
            }
            showMessage("C")
            // pair code in the background: the controller loop (heartbeat)
            // runs meanwhile and does not draw over it (displayBusy)
            control.inBackground(function () {
                showMessage(pairCodeText())
            })
        }
    }

    // ================================================================
    // BUTTON ACTIONS
    // ================================================================

    const JOYSTICK_PINS = [joystickbit.JoystickBitPin.P12, joystickbit.JoystickBitPin.P13,
        joystickbit.JoystickBitPin.P14, joystickbit.JoystickBitPin.P15]
    function registerButtons() {
        for (let b = 0; b < 6; b++) {
            registerButton(b)
        }
    }
    // Hook a button up once. Robot/test: A and B only (C-F are gamepad
    // pins on the controller). The handler is looked up at press time, so
    // "on BitCatcher button" can change it after start.
    function registerButton(b: number) {
        if (buttonRegistered[b] || mode == 0) {
            return
        }
        if (mode != BitCatcherBoard.Controller && b > BitCatcherButton.B) {
            return
        }
        buttonRegistered[b] = true
        if (b <= BitCatcherButton.B) {
            input.onButtonPressed(b == BitCatcherButton.A ? Button.A : Button.B, function () {
                pressButton(b)
            })
        } else {
            onGamepadButton(b, function () {
                pressButton(b)
            })
        }
    }
    // The top button is always 70 and the left one 50. On the Joystick:bit
    // D is on top and C on the left; on the TinkerBott C is Up and D is Left.
    function speedButtonC() {
        setDriveSpeed(gamepad == BitCatcherGamepad.TinkerBott ? 70 : 50)
    }
    function speedButtonD() {
        setDriveSpeed(gamepad == BitCatcherGamepad.TinkerBott ? 50 : 70)
    }
    function pressButton(b: number) {
        let handler = buttonHandlers[b]
        if (handler) {
            handler()
        }
    }

    // ================================================================
    // RADIO
    // ================================================================

    function onRadio(name: string, value: number) {
        if (mode == BitCatcherBoard.Robot) {
            // Only the controller's heartbeat (e, t, s) keeps the link up.
            // Any other value (another robot's "hit", a custom value) must
            // not, or the failsafe would never fire after the controller dies.
            // Recorded before the value is acted on.
            if (name == "e" || name == "t" || name == "s") {
                // link was down (or never up): start counting packets afresh
                if (!gotPacket || control.millis() - lastPacket >= FAILSAFE_MS) {
                    linkPackets = 0
                }
                linkPackets += 1
                lastPacket = control.millis()
                gotPacket = true
            }
            if (name == "t") {
                rxThrottle = value
            } else if (name == "s") {
                rxTurn = value
            } else if (name == "e") {
                setArmed(value == 1)
            } else {
                if (name == "w") {
                    control.inBackground(whack)
                } else if (name == "f") {
                    if (value != lastFlipSeq) {
                        lastFlipSeq = value
                        control.inBackground(flipWeapon)
                    }
                } else if (name == "p") {
                    changeDriveSpeed(value)
                } else if (name == "spa") {
                    speedAcked = value
                } else if (name == "a") {
                    changeRobotMode(value)
                } else if (name == "k") {
                    setArmed(false)
                    if (!koPlayed) {
                        koPlayed = true
                        playDeathSound()
                    }
                } else {
                    otherRadioValue(name, value)
                }
            }
        } else if (mode == BitCatcherBoard.Controller && name == "hit") {
            if (value != lastHitSeq) {
                lastHitSeq = value
                takeHit()
            }
        } else if (mode == BitCatcherBoard.Controller && name == "sp") {
            // the robot's drive speed: show it and ack every copy, so the
            // robot stops sending once one ack gets through
            setCtrlSpeed(value)
            radio.sendValue("spa", value)
        } else if (mode != 0) {
            otherRadioValue(name, value)
        }
    }
    function otherRadioValue(name: string, value: number) {
        if (userRadioHandler) {
            userRadioHandler(name, value)
        }
    }
}
