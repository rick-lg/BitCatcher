// BitCatcher example 2: changing the behaviour
// Extension: https://github.com/rick-lg/BitCatcher
// Needs the 0.5.6 blocks (tag v0.5.6). micro:bit V2 only.
// Flash to the robot as it is. For the controller, change the last line to
// BitCatcherBoard.Controller and flash it again.

// controller only: BitCatcherGamepad.JoystickBit or BitCatcherGamepad.TinkerBott
bitcatcher.setGamepad(BitCatcherGamepad.JoystickBit)
// pair code: the same four digits on the robot and its controller
bitcatcher.setPairCode(1011)
// learning: limit the robot to 60 % power. The drive speed (50 % until changed)
// also scales the stick, so full stick starts at 30 % and reaches 42 % with the top button (70 %)
bitcatcher.setMaxPower(60)
bitcatcher.setWeaponAngles(40, 120)
// less sensitive: only harder jolts count as hits
bitcatcher.setHitSensitivity(300, 800)
bitcatcher.setHumanHitThreshold(600)
bitcatcher.setMaxHealth(5)
bitcatcher.setVibration(100, 80)

// ---- human mode: softer turning, and a full-throttle light on the display ----
bitcatcher.onHumanMode(function () {
    // turn at half rate so the robot is easier to steer
    bitcatcher.driveRobot(bitcatcher.controllerThrottle(), bitcatcher.controllerTurn() / 2)
    if (bitcatcher.controllerThrottle() > 50) {
        led.plot(2, 0)
    } else {
        led.unplot(2, 0)
    }
})

// ---- sentry mode: on a hit, back away, spin, swing the weapon, then settle ----
bitcatcher.onSentry(function () {
    if (bitcatcher.wasHit()) {
        // back off: the drive speed scales this, so 60 drives at 30 until it is raised
        bitcatcher.driveRobot(-60, 0)
        basic.pause(400)
        // spin to face a new direction
        bitcatcher.driveRobot(0, 60)
        basic.pause(300)
        bitcatcher.driveRobot(0, 0)
        bitcatcher.swingWeapon()
        // settle: no new hit counts until this run of "on sentry" ends
        basic.pause(800)
    } else {
        // guard: hold still between hits
        bitcatcher.driveRobot(0, 0)
    }
})

// ---- buttons: E swings the weapon twice; A, B and F are the defaults ----
bitcatcher.onButton(BitCatcherButton.A, function () {
    bitcatcher.toggleRobotMode()
})
bitcatcher.onButton(BitCatcherButton.B, function () {
    bitcatcher.toggleArmed()
})
// C and D are left out: built in, the top button sets 70 % speed and the left
// one 50 % on both gamepads
bitcatcher.onButton(BitCatcherButton.E, function () {
    bitcatcher.swingWeapon()
    basic.pause(700)
    bitcatcher.swingWeapon()
})
bitcatcher.onButton(BitCatcherButton.F, function () {
    bitcatcher.flipWeaponHome()
})

// ---- controller: after a KO, wait 5 s, then refill health (press B to arm again) ----
bitcatcher.onKnockout(function () {
    basic.pause(5000)
    bitcatcher.resetHealth()
})

bitcatcher.start(BitCatcherBoard.Robot)
