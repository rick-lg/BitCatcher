// BitCatcher example 1: the full program with the default behaviour
// Extension: https://github.com/rick-lg/BitCatcher
// Needs the 0.5.6 blocks (tag v0.5.6). micro:bit V2 only.
// Flash to the robot as it is. For the controller, change the last line to
// BitCatcherBoard.Controller and flash it again.

// ---- settings: the robot and its controller must use the same pair code ----
// controller only: BitCatcherGamepad.JoystickBit or BitCatcherGamepad.TinkerBott
bitcatcher.setGamepad(BitCatcherGamepad.JoystickBit)
// pair code: the same four digits on the robot and its controller
bitcatcher.setPairCode(1011)
bitcatcher.setMaxPower(100)
bitcatcher.setWeaponAngles(40, 120)
bitcatcher.setHitSensitivity(200, 500)
bitcatcher.setHumanHitThreshold(1600)
bitcatcher.setMaxHealth(5)
bitcatcher.setVibration(100, 80)

// ---- human mode: runs every 20 ms, drive with the controller's stick ----
bitcatcher.onHumanMode(function () {
    bitcatcher.driveRobot(bitcatcher.controllerThrottle(), bitcatcher.controllerTurn())
})

// ---- sentry mode: runs every 20 ms, hold still; on a hit, evade then settle ----
bitcatcher.onSentry(function () {
    if (bitcatcher.wasHit()) {
        bitcatcher.randomEvade(40, 1000)
        bitcatcher.driveRobot(0, 0)
        basic.pause(1000)
    } else {
        bitcatcher.driveRobot(0, 0)
    }
})

// ---- buttons (C-F are gamepad buttons on the controller) ----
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
})
bitcatcher.onButton(BitCatcherButton.F, function () {
    bitcatcher.flipWeaponHome()
})

// ---- start: keep this last ----
bitcatcher.start(BitCatcherBoard.Robot)
