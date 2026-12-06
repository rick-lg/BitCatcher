# Program your BitCatcher robot

```package
bitcatcher=github:rick-lg/BitCatcher#v0.5.7
```

## Introduction @unplugged

Your BitCatcher robot has two modes, switched from the controller:

* **Human mode:** you drive with the joystick.
* **Sentry mode:** the robot guards its spot, and dodges when it is hit.

In this tutorial you write what the robot does in each mode, then flash the program to the robot.

## Step 1: start the robot

Put ||bitcatcher:set pair code to|| into ||basic:on start||, then ||bitcatcher:start BitCatcher as robot|| under it.

The robot and its controller must use the **same pair code**. Pick a four-digit code (the first two digits 10 to 99, the last two 10 to 83) no other team is using. ||bitcatcher:start BitCatcher as robot|| must always be the **last** block in ||basic:on start||.

```blocks
bitcatcher.setPairCode(1011)
bitcatcher.start(BitCatcherBoard.Robot)
```

## Step 2: human mode

Drag out ||bitcatcher:on human mode||. Put ||bitcatcher:drive with controller stick|| inside it.

The code inside ||bitcatcher:on human mode|| runs over and over while the robot is in Human mode.

```blocks
bitcatcher.onHumanMode(function () {
    bitcatcher.driveWithStick()
})
bitcatcher.setPairCode(1011)
bitcatcher.start(BitCatcherBoard.Robot)
```

## Step 3: make the steering softer

Replace ||bitcatcher:drive with controller stick|| with ||bitcatcher:drive throttle turn||. Put ||bitcatcher:controller throttle|| in the **throttle** slot.

For the **turn** slot, put ||bitcatcher:controller turn|| into a ||math:divide|| block and divide it by **2**. The robot now turns at half of its drive speed and is easier to steer.

```blocks
bitcatcher.onHumanMode(function () {
    bitcatcher.driveRobot(bitcatcher.controllerThrottle(), bitcatcher.controllerTurn() / 2)
})
bitcatcher.setPairCode(1011)
bitcatcher.start(BitCatcherBoard.Robot)
```

## Step 4: sentry mode

Drag out ||bitcatcher:on sentry||. Put ||bitcatcher:guard and evade on hit|| inside it.

In Sentry mode, the robot holds still. When it is hit, it drives off in a random direction, then stops.

```blocks
bitcatcher.onSentry(function () {
    bitcatcher.guardAndEvade(40, 1000, 1000)
})
bitcatcher.onHumanMode(function () {
    bitcatcher.driveRobot(bitcatcher.controllerThrottle(), bitcatcher.controllerTurn() / 2)
})
bitcatcher.setPairCode(1011)
bitcatcher.start(BitCatcherBoard.Robot)
```

## Step 5: your own reaction to a hit

Now write the reaction yourself. Replace ||bitcatcher:guard and evade on hit|| with an ||logic:if else|| block:

* **if** ||bitcatcher:robot was hit||: ||bitcatcher:drive throttle -60 turn 0||, ||basic:pause 400 ms||, ||bitcatcher:swing weapon||, ||bitcatcher:drive throttle 0 turn 0|| to stop, then ||basic:pause 800 ms||.
* **else**: ||bitcatcher:drive throttle 0 turn 0||, so the robot holds still.

The robot backs away, swings its weapon and stops. A new hit doesn't count until the reaction has finished.

```blocks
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
bitcatcher.onHumanMode(function () {
    bitcatcher.driveRobot(bitcatcher.controllerThrottle(), bitcatcher.controllerTurn() / 2)
})
bitcatcher.setPairCode(1011)
bitcatcher.start(BitCatcherBoard.Robot)
```

## Step 6: flash the robot

Connect the robot's micro:bit and click **Download**.

## Step 7: flash the controller

Change the same program for the controller:

* Put ||bitcatcher:set gamepad to|| at the **top** of ||basic:on start|| and choose the gamepad you plug in, **Joystick:bit** or **TinkerBott**. The wrong choice mixes up the buttons and the vibration motor.
* Keep the **same** pair code as the robot.
* Change ||bitcatcher:start BitCatcher as robot|| to **controller**.

Connect the controller's micro:bit and click **Download**.

```blocks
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
bitcatcher.onHumanMode(function () {
    bitcatcher.driveRobot(bitcatcher.controllerThrottle(), bitcatcher.controllerTurn() / 2)
})
bitcatcher.setGamepad(BitCatcherGamepad.TinkerBott)
bitcatcher.setPairCode(1011)
bitcatcher.start(BitCatcherBoard.Controller)
```

## Step 8: drive @unplugged

**Lift the wheels off the table and keep clear of the weapon:** it moves as soon as the robot is armed. Turn both boards on, then use the controller:

* **B** arms the robot. Press it again to disarm.
* **A** switches between Human mode and Sentry mode.
* The **top** gamepad button sets 70 % speed and the **left** one 50 %. The robot drives at half speed until you change it, and remembers the speed when it is switched off.
* The **bottom** button swings the weapon.
* The **right** button flips the weapon's home to the other side.
