enum PinEvent {
    //% block="pulse high"
    PulseHigh = DAL.MICROBIT_PIN_EVT_PULSE_HI,  // DEVICE_PIN_EVT_PULSE_HI
    //% block="pulse low"
    PulseLow = DAL.MICROBIT_PIN_EVT_PULSE_LO,  // DEVICE_PIN_EVT_PULSE_LO
    //% block="rise"
    Rise = DAL.MICROBIT_PIN_EVT_RISE,  // DEVICE_PIN_EVT_RISE
    //% block="fall"
    Fall = DAL.MICROBIT_PIN_EVT_FALL,  // DEVICE_PIN_EVT_FALL
}

enum AnalogReadWritePin {
    //% blockIdentity="pins._analogReadWritePinShadow"
    P0 = AnalogPin.P0,
    //% blockIdentity="pins._analogReadWritePinShadow"
    P1 = AnalogPin.P1,
    //% blockIdentity="pins._analogReadWritePinShadow"
    P2 = AnalogPin.P2,
    // P3 has no analog input on the Calliope mini 3 (nRF P1_03 has no SAADC channel,
    // so analogRead returns -1002); it is kept so that existing programs still compile,
    // but not offered in the dropdown (v8 did not offer it either)
    //% blockIdentity="pins._analogReadWritePinShadow"
    //% blockHidden=true
    P3 = AnalogPin.P3,
    //% blockIdentity="pins._analogReadWritePinShadow"
    C4 = AnalogPin.C4,
    //% blockIdentity="pins._analogReadWritePinShadow"
    //% blockHidden=true
    P4 = AnalogPin.P4,
    //% blockIdentity="pins._analogReadWritePinShadow"
    C10 = AnalogPin.C10,
    //% blockIdentity="pins._analogReadWritePinShadow"
    //% blockHidden=true
    P10 = AnalogPin.P10,
    //% blockIdentity="pins._analogReadWritePinShadow"
    //% block="C16 (A1 RX)"
    C16 = AnalogPin.C16,
    //% blockIdentity="pins._analogReadWritePinShadow"
    //% blockHidden=true
    P16 = AnalogPin.P16,
    // v8 names, kept so that existing programs still compile; not offered in the dropdown
    //% blockIdentity="pins._analogReadWritePinShadow"
    //% block="A1 RX" blockHidden=true
    A1_RX = AnalogPin.A1_RX,
    //% blockIdentity="pins._analogReadWritePinShadow"
    //% blockHidden=true
    C18 = AnalogPin.C18,
    //% blockIdentity="pins._analogReadWritePinShadow"
    //% blockHidden=true
    P18 = AnalogPin.P18,
}

//% noRefCounting fixedInstances
interface DigitalInOutPin {
    digitalRead(): boolean;

    digitalWrite(value: boolean): void;

    onPulsed(pulse: PulseValue, body: () => void): void;

    onEvent(event: PinEvent, body: () => void): void;

    pulseIn(value: PulseValue, maxDuration?: number): number;

    setPull(pull: PinPullMode): void;
}

//% noRefCounting fixedInstances
interface AnalogInPin extends DigitalInOutPin {
    analogRead(): number;
}

//% noRefCounting fixedInstances
interface AnalogOutPin extends DigitalInOutPin {
    analogWrite(value: number): void;
}

//% noRefCounting fixedInstances
interface AnalogInOutPin extends AnalogInPin, AnalogOutPin {
}

//% noRefCounting fixedInstances
interface PwmOnlyPin extends DigitalInOutPin, AnalogOutPin {
    //% parts=microservo trackArgs=0
    analogSetPeriod(period: number): void;

    //% parts=microservo trackArgs=0
    servoWrite(value: number): void;

    //% parts=microservo trackArgs=0
    servoSetPulse(duration: number): void;

    //% parts=microservo tracArgs=0
    servoSetContinuous(value: boolean): void;
}

//% noRefCounting fixedInstances
interface PwmPin extends PwmOnlyPin, DigitalInOutPin, AnalogInPin {
}

//% noRefCounting fixedInstances
class MicrobitPin implements AnalogInPin, AnalogOutPin, AnalogInOutPin, PwmOnlyPin {
    public id: number;
    constructor(id: number) {
        this.id = id;
    }

    protected digitalId(): DigitalPin {
        return <DigitalPin>this.id;
    }

    protected analogId(): AnalogPin {
        return <AnalogPin>this.id;
    }

    digitalRead(): boolean {
        return pins.digitalReadPin(this.digitalId()) != 0;
    }

    digitalWrite(value: boolean): void {
        pins.digitalWritePin(this.digitalId(), value ? 1 : 0);
    }

    onPulsed(pulse: PulseValue, body: () => void): void {
        pins.onPulsed(this.digitalId(), pulse, body);
    }

    onEvent(event: PinEvent, body: () => void): void {
        // TODO
    }

    pulseIn(value: PulseValue, maxDuration?: number): number {
        return pins.pulseIn(this.digitalId(), value, maxDuration);
    }

    setPull(pull: PinPullMode): void {
        pins.setPull(this.digitalId(), pull);
    }

    analogRead(): number {
        return pins.analogReadPin(this.analogId());
    }

    analogWrite(value: number): void {
        pins.analogWritePin(this.analogId(), value);
    }

    analogSetPeriod(period: number): void {
        pins.analogSetPeriod(this.analogId(), period);
    }

    servoWrite(value: number): void {
        pins.servoWritePin(this.analogId(), value);
    }

    servoSetContinuous(value: boolean): void {
        pins.servoSetContinuous(this.analogId(), value);
    }

    servoSetPulse(duration: number): void {
        pins.servoSetPulse(this.analogId(), duration);
    }
}

namespace pins {
    /**
     * Pin P0
     */
    //% fixedInstance whenUsed
    export const P0: PwmPin = new MicrobitPin(DigitalPin.P0);

    /**
     * Pin P1
     */
    //% fixedInstance whenUsed
    export const P1: PwmPin = new MicrobitPin(DigitalPin.P1);

    /**
     * Pin P2
     */
    //% fixedInstance whenUsed
    export const P2: PwmPin = new MicrobitPin(DigitalPin.P2);

    /**
     * Pin P3
     */
    //% fixedInstance whenUsed
    export const P3: PwmOnlyPin = new MicrobitPin(DigitalPin.P3);

    /**
     * Pin P4
     */
    //% fixedInstance whenUsed
    export const P4: PwmPin = new MicrobitPin(DigitalPin.P4);
    //% fixedInstance whenUsed
    export const C4: PwmPin = new MicrobitPin(DigitalPin.P4);

    /**
     * Pin P5
     */
    //% fixedInstance whenUsed
    export const P5: PwmOnlyPin = new MicrobitPin(DigitalPin.P5);
    //% fixedInstance whenUsed
    export const C5: PwmOnlyPin = new MicrobitPin(DigitalPin.P5);

    /**
     * Pin P6
     */
    //% fixedInstance whenUsed
    export const P6: PwmOnlyPin = new MicrobitPin(DigitalPin.P6);
    //% fixedInstance whenUsed
    export const C6: PwmOnlyPin = new MicrobitPin(DigitalPin.P6);

    /**
     * Pin P7
     */
    //% fixedInstance whenUsed
    export const P7: PwmOnlyPin = new MicrobitPin(DigitalPin.P7);
    //% fixedInstance whenUsed
    export const C7: PwmOnlyPin = new MicrobitPin(DigitalPin.P7);

    /**
     * Pin P8
     */
    //% fixedInstance whenUsed
    export const P8: PwmOnlyPin = new MicrobitPin(DigitalPin.P8);
    //% fixedInstance whenUsed
    export const C8: PwmOnlyPin = new MicrobitPin(DigitalPin.P8);

    /**
     * Pin P9
     */
    //% fixedInstance whenUsed
    export const P9: PwmOnlyPin = new MicrobitPin(DigitalPin.P9);
    //% fixedInstance whenUsed
    export const C9: PwmOnlyPin = new MicrobitPin(DigitalPin.P9);

    /**
     * Pin P10
     */
    //% fixedInstance whenUsed
    export const P10: PwmPin = new MicrobitPin(DigitalPin.P10);
    //% fixedInstance whenUsed
    export const C10: PwmPin = new MicrobitPin(DigitalPin.P10);

    /**
     * Pin P11
     */
    //% fixedInstance whenUsed
    export const P11: PwmOnlyPin = new MicrobitPin(DigitalPin.P11);
    //% fixedInstance whenUsed
    export const C11: PwmOnlyPin = new MicrobitPin(DigitalPin.P11);

    /**
     * Pin P12
     */
    //% fixedInstance whenUsed
    export const P12: PwmOnlyPin = new MicrobitPin(DigitalPin.P12);
    //% fixedInstance whenUsed
    export const C12: PwmOnlyPin = new MicrobitPin(DigitalPin.P12);

    /**
     * Pin P13
     */
    //% fixedInstance whenUsed
    export const P13: PwmOnlyPin = new MicrobitPin(DigitalPin.P13);
    //% fixedInstance whenUsed
    export const C13: PwmOnlyPin = new MicrobitPin(DigitalPin.P13);

    /**
     * Pin P14
     */
    //% fixedInstance whenUsed
    export const P14: PwmOnlyPin = new MicrobitPin(DigitalPin.P14);
    //% fixedInstance whenUsed
    export const C14: PwmOnlyPin = new MicrobitPin(DigitalPin.P14);

    /**
     * Pin P15
     */
    //% fixedInstance whenUsed
    export const P15: PwmOnlyPin = new MicrobitPin(DigitalPin.P15);
    //% fixedInstance whenUsed
    export const C15: PwmOnlyPin = new MicrobitPin(DigitalPin.P15);

    /**
     * Pin P16
     */
    //% fixedInstance whenUsed
    export const P16: PwmPin = new MicrobitPin(DigitalPin.P16);
    //% fixedInstance whenUsed
    export const C16: PwmPin = new MicrobitPin(DigitalPin.P16);

    /**
     * Pin P17
     */
    //% fixedInstance whenUsed
    export const P17: PwmOnlyPin = new MicrobitPin(DigitalPin.P17);
    //% fixedInstance whenUsed
    export const C17: PwmOnlyPin = new MicrobitPin(DigitalPin.P17);

    /**
     * Pin P18
     */
    //% fixedInstance whenUsed
    export const P18: PwmPin = new MicrobitPin(DigitalPin.P18);
    //% fixedInstance whenUsed
    export const C18: PwmPin = new MicrobitPin(DigitalPin.P18);

    /**
     * Pin P19
     */
    //% fixedInstance whenUsed
    export const P19: DigitalInOutPin = new MicrobitPin(DigitalPin.P19);
    //% fixedInstance whenUsed
    export const C19: DigitalInOutPin = new MicrobitPin(DigitalPin.P19);

    /**
     * Pin P20
     */
    //% fixedInstance whenUsed
    export const P20: DigitalInOutPin = new MicrobitPin(DigitalPin.P20);
    //% fixedInstance whenUsed
    export const C20: DigitalInOutPin = new MicrobitPin(DigitalPin.P20);
}
