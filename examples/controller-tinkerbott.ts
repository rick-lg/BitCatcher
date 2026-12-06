// BitCatcher example 3: a controller on a TinkerBott gamepad
// Needs the 0.5.6 blocks (tag v0.5.6). micro:bit V2 only.
// Flash to the controller only. For a Joystick:bit, change TinkerBott to JoystickBit.

// must come before "start BitCatcher": the two gamepads use P12 and P16 differently
bitcatcher.setGamepad(BitCatcherGamepad.TinkerBott)
// pair code: the same four digits on the robot and its controller
bitcatcher.setPairCode(1011)
bitcatcher.setMaxPower(100)
bitcatcher.setMaxHealth(5)
bitcatcher.setVibration(100, 80)

// ---- KO: wait 5 s, then refill health. Press B to arm again ----
bitcatcher.onKnockout(function () {
    basic.pause(5000)
    bitcatcher.resetHealth()
})

// ---- start: keep this last ----
bitcatcher.start(BitCatcherBoard.Controller)
