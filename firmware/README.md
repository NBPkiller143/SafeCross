# SafeCross ESP32 Firmware

Arduino / PlatformIO firmware for the **SafeCross Smart School-Zone Road Safety System**.

## 1. Hardware Wiring Reference

| Component | ESP32 GPIO | Mode | Electrical Notes |
|---|---|---|---|
| Pedestrian Push-Button | `GPIO 4` | `INPUT_PULLUP` | Active LOW (wire button between GPIO 4 and `GND`) |
| Red Traffic LED | `GPIO 25` | `OUTPUT` | Connect via 220 Ω resistor to `GND` |
| Yellow Traffic LED | `GPIO 26` | `OUTPUT` | Connect via 220 Ω resistor to `GND` |
| Green Traffic LED | `GPIO 27` | `OUTPUT` | Connect via 220 Ω resistor to `GND` |
| Warning Buzzer | `GPIO 23` | `OUTPUT` (PWM `tone`) | Active/passive 3.3V buzzer |
| Ultrasonic Sensor 1 (West) — TRIG | `GPIO 5` | `OUTPUT` | 10 µs trigger pulse |
| Ultrasonic Sensor 1 (West) — ECHO | `GPIO 18` | `INPUT` | **5V ECHO → 3.3V voltage divider required** |
| Ultrasonic Sensor 2 (East) — TRIG | `GPIO 19` | `OUTPUT` | 10 µs trigger pulse |
| Ultrasonic Sensor 2 (East) — ECHO | `GPIO 21` | `INPUT` | **5V ECHO → 3.3V voltage divider required** |
| Power | `VIN` / `GND` | 5V | USB power bank or regulated 5V supply |

> **CRITICAL VOLTAGE SAFETY:** HC-SR04 `ECHO` outputs **5V** while ESP32 GPIOs tolerate **3.3V max**. Wire a resistive divider (`1 kΩ` from ECHO to GPIO, `2 kΩ` from GPIO to `GND`) on `GPIO 18` and `GPIO 21`.

## 2. State Machine Logic

1. **GREEN (Normal Flow):** Green LED ON; ultrasonic sensors continuously sample both lanes through a 5-sample median filter.
2. **Button Press (`GPIO 4` LOW):** Transitions to **RED**, sounds crossing chime, and begins a 10-second crossing countdown.
3. **Active Crossing Danger Check:** If Sensor 1 or Sensor 2 reads `<= 100 cm` while crossing is RED, the Red LED flashes rapidly and the buzzer pulses a fast danger tone.
4. **Reset:** After 10 seconds complete, the signal returns to **GREEN** and clears the buzzer.

## 3. Build & Upload Instructions

### Using PlatformIO CLI
```bash
cd firmware
pio run
pio run -t upload
pio device monitor -b 9600
```

### Using Arduino IDE
1. Install the **ESP32 by Espressif Systems** board package via Boards Manager.
2. Copy `firmware/src/main.cpp` into a sketch named `SafeCross.ino`.
3. Select **ESP32 Dev Module** and your COM/ttyUSB port, then click **Upload**.
4. Open Serial Monitor at **9600 baud**.

## 4. Serial Telemetry Output (`9600` baud)
Every 250 ms, the ESP32 prints one JSON line:
```json
{"sensor1": 380, "sensor2": 390, "crossing": false, "danger": false}
```
Supported interactive Serial commands: `TEST_RED`, `TEST_BUZZER`, `READ_SENSORS`, `CROSSING`.
