enum Motor {
    //% block="M0"
    M0,
    //% block="M1"
    M1,
    //% block="M0 & M1"
    M0_M1
}

/**
* Blocks to control the onboard motors
*/
//% color=#008272 weight=30 icon=""
//% groups=['other', 'Calliope mini V3']
namespace motors {

    /**
    * Turns the onboard motor on. On Calliope mini v1/v2 this drives the single motor,
    * on Calliope mini v3 it drives both motors (M0 & M1).
    * @param percent power from -100 to 100; negative runs the motor backward, eg: 100
    */
    //% blockId=block_single_motor block="motor on at %percent \\%"
    //% percent.shadow="speedPicker"
    //% percent.defl=100
    //% weight=90
    //% parts="motor" trackArgs=0
    export function motorPower(percent: number) {
        const driverType = hardware._motorDriverType()
        if (driverType === 1) {
            driveSingleMotorDal(percent)
        } else if (driverType === 2) {
            driveDualMotorCodal(Motor.M0_M1, percent)
        }
    }

    /**
    * Controls the motors M0 and M1 on Calliope mini v3. Does nothing on Calliope mini v1/v2.
    * @param percent power from -100 to 100; negative runs the motor backward, eg: 100
    */
    //% blockId=block_dual_motor block="motor %motor|at %percent \\%"
    //% percent.shadow="speedPicker"
    //% weight=80
    //% percent.defl=100
    //% parts="motor" trackArgs=0
    //% group="Calliope mini V3"
    export function dualMotorPower(motor: Motor, percent: number) {
        // v3 only: v1/v2 has a single DRV8837 and no independent M0/M1 channels.
        if (hardware._motorDriverType() !== 2) return
        driveDualMotorCodal(motor, percent)
    }

    // Calliope v3 codal: dual H-bridge, one DIR + one SPEED (PWM) pin per channel.
    function driveDualMotorCodal(motor: Motor, percent: number) {
        pins.digitalWritePin(DigitalPin.M_MODE, 1)
        const power = Math.clamp(-1023, 1023, Math.map(percent, -100, 100, -1023, 1023))
        if (motor === Motor.M0 || motor === Motor.M0_M1) {
            pins.digitalWritePin(DigitalPin.M0_DIR, ((power < 0) ? 1 : 0))
            pins.analogWritePin(AnalogPin.M0_SPEED, Math.abs(power))
        }
        if (motor === Motor.M1 || motor === Motor.M0_M1) {
            pins.digitalWritePin(DigitalPin.M1_DIR, ((power < 0) ? 1 : 0))
            pins.analogWritePin(AnalogPin.M1_SPEED, Math.abs(power))
        }
    }

    // Calliope v1/v2: a single DRV8837 H-bridge drives ONE bidirectional motor across
    // OUT1/OUT2. Direction is the sign of duty_percent, matching the original
    // CalliopeSoundMotor single-motor mode:
    //   forward (power > 0): IN1 (M0_DIR) = PWM, IN2 (M1_DIR) = 0
    //   reverse (power < 0): IN1 (M0_DIR) = 0,   IN2 (M1_DIR) = PWM
    //   stop    (power = 0): IN1 = 0,            IN2 = 0   (coast)
    // The inactive input is forced LOW with digitalWritePin (NOT analogWritePin 0): that
    // releases its PWM channel and gives a clean digital LOW, so a forward<->reverse switch
    // fully applies in ONE call. Leaving both pins in analog/PWM mode (one at 0%) left a
    // transient both-inputs-high brake on a direction change, so the first press only stopped
    // the motor and a second press was needed to reverse. Both inputs high = DRV8837 brake.
    function driveSingleMotorDal(duty_percent: number) {
        pins.digitalWritePin(DigitalPin.M_MODE, 1)
        const power = Math.clamp(-1023, 1023, Math.map(duty_percent, -100, 100, -1023, 1023))
        if (power > 0) {
            pins.digitalWritePin(DigitalPin.M1_DIR, 0)
            pins.analogWritePin(AnalogPin.M0_DIR, power)
        } else if (power < 0) {
            pins.digitalWritePin(DigitalPin.M0_DIR, 0)
            pins.analogWritePin(AnalogPin.M1_DIR, -power)
        } else {
            pins.digitalWritePin(DigitalPin.M0_DIR, 0)
            pins.digitalWritePin(DigitalPin.M1_DIR, 0)
        }
    }

}

// Calliope v1/v2 DAL note: the speaker and motors share one DRV8837. The audio config
// (nSLEEP HIGH, IN2/M1_DIR static HIGH, IN1/M0_DIR = PWM) must NOT be applied eagerly at
// boot: with IN2 driven HIGH while the driver is awake, the H-bridge output is energized,
// which is identical to "M1 at full power" — so M1 would spin even in a program with no
// blocks. Instead the C++ audio path sets this config lazily on the first tone and
// re-asserts it before every tone (see analogPitch in pins.cpp). Until audio or a motor
// block runs, the driver stays asleep (nSLEEP LOW → outputs Hi-Z) and no motor spins.
