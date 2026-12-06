# bitcatcher: MakeCode extension for the BitCatcher micro:bit robot

Robot, controller and test firmware for the BitCatcher robot, as MakeCode blocks. **micro:bit V2 only.** All the code is in `main.ts`.

## Status: 0.5.7

Tested on hardware (2026-12-04), except the `start BitCatcher as ... with pair code` block, which is not yet bench-tested.

- Flash the robot and its controller from the **same version**.

## Quick start

**Fastest:** download a starter, then in MakeCode click **Import**, **Import File** and pick it. It opens with `on start` and the start block ready; change the pair code and download. The starters carry their own copy of the extension.

- [Robot starter](starters/BitCatcher-Robot-Starter-v0.5.7.hex) (`starters/BitCatcher-Robot-Starter-v0.5.7.hex`)
- [Controller starter](starters/BitCatcher-Controller-Starter-v0.5.7.hex) (`starters/BitCatcher-Controller-Starter-v0.5.7.hex`)

Or set up a project yourself:

1. Open https://makecode.microbit.org/ and click **New Project**.
2. Click **Extensions** (in the block list, or the gear menu), paste `https://github.com/rick-lg/BitCatcher` into the search box and pick **bitcatcher**. To pin this exact version instead, click the gear, then **Project Settings**, **Edit settings as text**, and add this line to `dependencies`:

   `"bitcatcher": "github:rick-lg/BitCatcher#v0.5.7"`

3. Build the **robot** program below and download it to the robot's micro:bit.
4. Build the **controller** program below and download it to the controller's micro:bit. Use the same pair code and choose the gamepad you have.
5. Turn both on. Both scroll their pair code: check that the two match. The robot shows R, X, the pair code, then an X (disarmed). The controller scrolls C, then the pair code, then shows a dot that follows the stick; the three lit LEDs in the middle of the bottom row mean disarmed.
6. Keep the wheels clear, then press **B** on the controller to arm. The robot shows a happy face and the weapon moves to its home. Press **B** again to disarm.

**Robot**


```ts
bitcatcher.setPairCode(1011)
bitcatcher.start(BitCatcherBoard.Robot)
```

**Controller**


```ts
bitcatcher.setGamepad(BitCatcherGamepad.TinkerBott)
bitcatcher.setPairCode(1011)
bitcatcher.start(BitCatcherBoard.Controller)
```

**One block instead of two:** `start BitCatcher as robot with pair code 1011` sets the pair code and starts the board. Use it in place of the two blocks above, after any other settings.

```ts
bitcatcher.startWithPairCode(BitCatcherBoard.Robot, 1011)
```

Put settings first and `start BitCatcher as ...` last (`set drive speed` is not a setting: it works only after `start`). On a robot or test board, put nothing slow before `start`: it sets up the ESC lines.

## Block examples

### Default Human and Sentry modes

A robot without these blocks behaves the same way.


```ts
bitcatcher.onHumanMode(function () {
    bitcatcher.driveWithStick()
})
bitcatcher.onSentry(function () {
    bitcatcher.guardAndEvade(40, 1000, 1000)
})
bitcatcher.setPairCode(1011)
bitcatcher.start(BitCatcherBoard.Robot)
```

### Softer steering in Human mode


```ts
bitcatcher.onHumanMode(function () {
    bitcatcher.driveRobot(bitcatcher.controllerThrottle(), bitcatcher.controllerTurn() / 2)
})
```

### Your own reaction to a hit


```ts
bitcatcher.onSentry(function () {
    if (bitcatcher.wasHit()) {
        bitcatcher.driveRobot(-60, 0)
        basic.pause(400)
        bitcatcher.swingWeapon()
        bitcatcher.driveRobot(0, 0)
        basic.pause(800)
    } else {
        bitcatcher.driveRobot(0, 0)
    }
})
```

### Change a button

Put this in the **controller** program: buttons C to F work only there.


```ts
bitcatcher.onButton(BitCatcherButton.E, function () {
    bitcatcher.swingWeapon()
    basic.pause(700)
    bitcatcher.swingWeapon()
})
```

### Refill health after a knockout

Put this in the **controller** program. The robot stays disarmed until **B** is pressed.


```ts
bitcatcher.onKnockout(function () {
    basic.pause(5000)
    bitcatcher.resetHealth()
})
```

## Example programs

Full programs in `examples/`. Paste one into `main.ts` (JavaScript view) in a project that has this extension.

| File | What it shows |
|---|---|
| `robot-default.ts` | every default spelled out: settings, both modes, buttons A, B, E and F (C and D keep the built-in speeds) |
| `robot-custom.ts` | 60 % power limit (full stick is 30 % at the default drive speed), less sensitive hits, softer turning, a full-throttle light, a back-off, spin and swing reaction, double swing on E, health refill after a KO |
| `controller-tinkerbott.ts` | a controller on a TinkerBott |

The two robot programs also work on the controller: change the last line to `BitCatcherBoard.Controller` and set the gamepad.

## Tutorial

`tutorial.md` builds the robot program step by step. It loads the extension at tag `v0.5.7`. Open it at:

https://makecode.microbit.org/#tutorial:github:rick-lg/BitCatcher/tutorial

To try changes to it before they are pushed, paste it into the [Tutorial Tool](https://makecode.com/tutorial-tool), pick micro:bit and click **Run**.

## All blocks

| Block | JavaScript | Board | Default / notes |
|---|---|---|---|
| **Start** | | | |
| `start BitCatcher as` | `start` | all | robot, controller or test |
| `start BitCatcher as ... with pair code` | `startWithPairCode` | all | robot, 1011. `set pair code to` then `start BitCatcher as`, in one block |
| **Settings** | | | |
| `set pair code to` | `setPairCode` | all | 1011. Group 10–99, then channel 10–83; any other code is ignored |
| `set radio group to` | `setRadioGroup` | all | 10 (0–255) |
| `set radio channel to` | `setRadioChannel` | all | 11 (0–83) |
| `set hits to KO` | `setMaxHealth` | controller | 5 |
| `limit power to (system max 100)` | `setMaxPower` | all | 100. Scales the stick; clamps every drive command |
| `set gamepad to` | `setGamepad` | controller | Joystick:bit. Ignored after `start` |
| `set joystick centre range dead zone` (advanced) | `setJoystick` | controller | 512 / 512 / 90 |
| `set weapon rest swing` | `setWeaponAngles` | robot, test | 40 (down) / 120; 0–180 |
| **Buttons** | | | |
| `on BitCatcher button pressed` | `onButton` | all | replaces the button's default action |
| `set vibration weapon hit` | `setVibration` | controller | 100 / 80 ms; 0 = off. Weapon is one buzz, a hit is three |
| `toggle robot armed` | `toggleArmed` | controller, test | controller: arming refills health and clears a KO |
| `swing weapon` | `swingWeapon` | all | the robot must be armed |
| `flip weapon home` | `flipWeaponHome` | all | the robot must be armed; saved in flash |
| `set drive speed to percent` | `setDriveSpeed` | controller, robot | 50; 10–100. Saved in the robot's flash. Does nothing before `start`, so use it in a button or after `start` |
| `switch robot to mode` | `setRobotMode` | controller, robot | from the controller, also refills health if the robot is armed |
| `toggle robot human / sentry mode` | `toggleRobotMode` | controller | refills health if the robot is armed |
| `show controller check` | `showControllerCheck` | controller | scrolls C |
| **Human mode** | | | |
| `on human mode` | `onHumanMode` | robot | runs about every 20 ms |
| `drive with controller stick` | `driveWithStick` | robot | the default Human behaviour |
| `controller throttle` | `controllerThrottle` | robot | −100..100; 0 when the link is down or the controller is disarmed |
| `controller turn` | `controllerTurn` | robot | as above |
| `set human hit threshold` | `setHumanHitThreshold` | robot | 1600 mg; no effect while the Human hit buzz is off (`HUMAN_HIT_BUZZ`) |
| **Sentry mode** | | | |
| `on sentry` | `onSentry` | robot | runs about every 20 ms |
| `guard and evade on hit` | `guardAndEvade` | robot | 40 / 1000 ms / 1000 ms: the default Sentry behaviour |
| `robot was hit` | `wasHit` | robot | true once per hit; no new hit counts until that `on sentry` run ends |
| `random evade power at least for ms` | `randomEvade` | robot | returns still driving: stop it yourself |
| `set hit threshold cooldown` | `setHitSensitivity` | robot | 200 mg / 500 ms; the cooldown also applies in Human mode |
| **Robot** | | | |
| `drive throttle turn` | `driveRobot` | robot, test | −100..100; holds until the next drive command |
| `robot is armed` | `isArmed` | robot, test | |
| `controller is linked` | `isLinked` | robot | always false on a test board |
| **Controller** | | | |
| `health` | `health` | controller | hits left |
| `robot enabled` | `isEnabled` | controller | |
| `reset health` | `resetHealth` | controller | also clears a KO |
| `on knockout` | `onKnockout` | controller | |
| **Advanced** | | | |
| `on other radio value` | `onOtherRadioValue` | all | radio names the extension does not use |

## Buttons and gamepads

On the TinkerBott C is Up (70 %) and D is Left (50 %), as below.

| Button | Joystick:bit | TinkerBott | Default action |
|---|---|---|---|
| A | micro:bit A | micro:bit A | `toggle robot human / sentry mode` |
| B | micro:bit B | micro:bit B | `toggle robot armed` |
| C | C, left (P12) | Up (P16) | Joystick:bit: `set drive speed to 50 percent`; TinkerBott: `70` |
| D | D, top (P13) | Left (P13) | Joystick:bit: `set drive speed to 70 percent`; TinkerBott: `50` |
| E | E, bottom (P14) | Down (P14) | `swing weapon` |
| F | F, right (P15) | Right (P15) | `flip weapon home` |

| | Joystick:bit | TinkerBott |
|---|---|---|
| Throttle | P2 | P1 |
| Turn | P1 | P2, reversed |
| Vibration | P16, low = on | P12, high = on |

- Choose the gamepad you plug in: P12 and P16 work in opposite directions on the two.
- C–F work on the controller only. On a robot, the default A and B do nothing. On a test board, B arms or disarms and A does nothing.
- An empty handler disables a button. For A and B, use `on BitCatcher button`, not `on button pressed`: the two would fight.

## How it behaves

- **Modes:** A toggles Human and Sentry mode. A switch stops the motors once, and refills health if the robot is armed. While disarmed it does not refill health or clear a KO.
- **Pair code at power-on:** both boards scroll the pair code their radio is on (`?` if the radio group / channel set with `set radio group` / `set radio channel` are not a pair code). The controller scrolls it after C while its heartbeat already runs; the robot after R and X, after the ESC boot sequence. Programs cannot turn it off.
- **Display:** the controller shows the stick dot in Human mode and a health bar in Sentry mode (bright = armed, dim = disarmed). In Human mode the dot uses the whole screen, the middle three LEDs of the bottom row are lit while disarmed, and the four corner LEDs show the drive speed: off = 70 % or more, dim (the same dim as the Sentry bar) = below 70 %. The controller shows the speed it last set (saved, 50 % at first) at once, even with the robot off; once the robot reports its own speed, that is shown. The dot covers a corner or the disarmed LEDs while it is on one.
- **Drive speed:** 50 % until changed; the top button sets 70 %, the left one 50 %, on both gamepads. The robot keeps it when switched off. It scales `drive` and the stick (throttle and turn) and caps the random evade. The power limit also applies. When the link comes up and after each change, the robot sends its speed (`sp`) until the controller acks the same value (`spa`).
- **Sentry hits:** each costs one health and buzzes. At 0 the controller shows KO and a skull and disarms the robot; B arms it again with full health.
- **Human hits:** off for now (`HUMAN_HIT_BUZZ` in `main.ts`): driving jolts buzzed even at 800 / 1600 mg. The robot does not report them and the controller ignores any it gets. When on, they only buzz: no health lost, `robot was hit` never set.
- **Hit detection:** a jump on any axis away from a slow average (about 200 ms), while armed and not during a weapon swing or flip. For 350 ms after a drive change the threshold is 3 times higher.
- **Weapon:** limp at power-on and while disarmed; it does not move until armed. Arming moves it home fast: keep clear.
- **Test board:** no controller. ESC pulses start at boot; B arms a repeating forward run and turn.
- **Your code:** runs in its own loop. Link check, failsafe, disarm and power limit run separately, so a long `pause` cannot keep the robot driving.
- **Toolbox:** MakeCode cannot pre-fill `on human mode` or `on sentry` in Blocks; drop the default block inside. The JavaScript toolbox inserts the full code.

## Hard system settings

Constants at the top of `main.ts`, without blocks. Do not change them without re-testing ESC arming on a scope.

- **Boot:** P0/P1 float 80 ms, then are held low; PWM channels are primed; another 30 ms low.
- **Pulses:** 16662 µs frame (60 Hz), 1497 µs neutral.
- **Link:** no pulses until 10 controller packets arrive with no gap, then 500 ms of neutral. Lines held low when the link is lost.
- **Failsafe:** 300 ms. Only the controller's `e`, `t` and `s` values keep the link up. If the controller is still armed when the link returns, the robot arms and drives again by itself: press **B** to disarm before reaching for a robot that lost its link.
- **Limits:** power ±100 (±500 µs), servo 0–180°, radio group 0–255, channel 0–83.

## Rules for your program

- **Radio:** no `radio on received value`, `radio.setGroup` or `radio.setFrequencyBand`. Use `on other radio value`.
- **Pins:** no `servo write pin`, `servoSetPulse` or `digital write` on P0, P1 or P2 on a robot. They force 50 Hz or release the PWM channel, and the ESC then will not re-arm.

## Known limits

- The robot starts in Human mode. If it reboots in Sentry mode the controller still shows Sentry: press A twice.
- A mode change is sent once. If the robot misses it, the two disagree: press A twice.
- The Human hit buzz is off for now: 400 mg and 800 mg buzzed while driving. The 1600 mg threshold has not been tested.
- The link counting still needs a bench test: arming, re-arm, robot reboot, failsafe and KO.

## Radio protocol

| Name | From | Value |
|---|---|---|
| `e` | controller | 1 = armed, 0 = disarmed (about every 50 ms) |
| `t` | controller | throttle −100..100 |
| `s` | controller | turn −100..100 |
| `w` | controller | weapon swing |
| `f` | controller | flip weapon home: sequence number, sent twice |
| `a` | controller | mode: 1 = Human, 2 = Sentry |
| `p` | controller | drive speed in percent, sent twice |
| `k` | controller | KO, sent 3 times |
| `hit` | robot | hit sequence number, sent twice |
| `sp` | robot | drive speed in percent, every 100 ms while linked until acked |
| `spa` | controller | ack: the `sp` value received, once per `sp` |

## Dependencies

`radio`, `settings` (the saved weapon flip and drive speed) and `joystickbit` (tinkertanker/pxt-joystickbit v1.0.5).

## Editing

Edit `main.ts` in JavaScript; there is no `main.blocks`. Keep `README.md`, `examples/`, `tutorial.md` and `test.ts` in step with it.

#### Metadata (used for search, rendering)

* for PXT/microbit
