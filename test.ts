// Compile test: every block once. Not flashed.
bitcatcher.setPairCode(1011)
bitcatcher.setRadioGroup(10)
bitcatcher.setRadioChannel(11)
bitcatcher.setMaxHealth(5)
bitcatcher.setMaxPower(100)
bitcatcher.setGamepad(BitCatcherGamepad.TinkerBott)
bitcatcher.setJoystick(512, 512, 90)
bitcatcher.setWeaponAngles(40, 120)
bitcatcher.setVibration(100, 80)
bitcatcher.setHitSensitivity(200, 500)
bitcatcher.setHumanHitThreshold(1600)
bitcatcher.onHumanMode(function () {
    bitcatcher.driveWithStick()
    bitcatcher.driveRobot(bitcatcher.controllerThrottle(), bitcatcher.controllerTurn())
})
bitcatcher.onSentry(function () {
    bitcatcher.guardAndEvade(40, 1000, 1000)
    if (bitcatcher.wasHit()) {
        bitcatcher.randomEvade(40, 1000)
    }
})
bitcatcher.onKnockout(function () {
    bitcatcher.resetHealth()
})
bitcatcher.onOtherRadioValue(function (name, value) {
    bitcatcher.setRobotMode(BitCatcherRobotMode.Sentry)
})
bitcatcher.onButton(BitCatcherButton.D, function () {
    bitcatcher.swingWeapon()
    bitcatcher.toggleArmed()
    bitcatcher.toggleRobotMode()
    bitcatcher.setDriveSpeed(50)
    bitcatcher.flipWeaponHome()
    bitcatcher.showControllerCheck()
})
bitcatcher.start(BitCatcherBoard.Robot)
let a = bitcatcher.isArmed() && bitcatcher.isLinked() && bitcatcher.isEnabled()
let h = bitcatcher.health()
// One-block start: does nothing here, start() already ran
bitcatcher.startWithPairCode(BitCatcherBoard.Controller, 1011)
