/**
 * SafeCross — Smart School-Zone Road Safety System (ESP32 Firmware)
 *
 * Implements:
 * - Pedestrian Push-Button (GPIO 4, INPUT_PULLUP, active LOW)
 * - Traffic Signal LEDs: Red (GPIO 25), Yellow (GPIO 26), Green (GPIO 27)
 * - Warning Buzzer (GPIO 23, PWM tone output)
 * - Dual HC-SR04 Ultrasonic Sensors with 5-sample median filtering:
 *     Sensor 1 (West): TRIG GPIO 5, ECHO GPIO 18
 *     Sensor 2 (East): TRIG GPIO 19, ECHO GPIO 21
 *
 * ELECTRICAL SAFETY WARNING:
 *   HC-SR04 ECHO pins output 5V logic, whereas ESP32 GPIOs are 3.3V only.
 *   Connect a resistive voltage divider (e.g., 1 kOhm ECHO->GPIO + 2 kOhm GPIO->GND)
 *   on GPIO 18 and GPIO 21 before powering on the circuit.
 *
 * Serial Telemetry (9600 baud):
 *   {"sensor1": 380, "sensor2": 390, "crossing": false, "danger": false}
 */

#include <Arduino.h>

// Pin Definitions
static const uint8_t PIN_BUTTON    = 4;   // Active LOW with internal pull-up
static const uint8_t PIN_LED_RED   = 25;
static const uint8_t PIN_LED_YEL   = 26;
static const uint8_t PIN_LED_GRN   = 27;
static const uint8_t PIN_BUZZER    = 23;

// Ultrasonic Sensor 1 (West Approach) — ECHO requires 5V -> 3.3V divider on GPIO 18
static const uint8_t PIN_S1_TRIG   = 5;
static const uint8_t PIN_S1_ECHO   = 18;

// Ultrasonic Sensor 2 (East Approach) — ECHO requires 5V -> 3.3V divider on GPIO 21
static const uint8_t PIN_S2_TRIG   = 19;
static const uint8_t PIN_S2_ECHO   = 21;

// Timing & Safety Constants
static const unsigned long CROSSING_DURATION_MS = 10000UL;
static const unsigned long TELEMETRY_INTERVAL_MS = 250UL;
static const unsigned long DEBOUNCE_MS = 60UL;
static const int DANGER_THRESHOLD_CM = 100;
static const int MAX_RANGE_CM = 400;
static const int SPIKE_THRESHOLD_CM = 100;
static const int FILTER_SAMPLES = 5;

enum TrafficState {
  STATE_GREEN,
  STATE_RED_CROSSING
};

static TrafficState currentState = STATE_GREEN;
static unsigned long crossingStartedAt = 0;
static unsigned long lastTelemetryAt = 0;
static unsigned long lastBlinkAt = 0;
static unsigned long lastButtonChangeAt = 0;
static int lastButtonReading = HIGH;
static bool blinkPhase = false;
static bool dangerActive = false;

// 5-sample sliding buffers for noise-rejected median filtering
static int s1Buffer[FILTER_SAMPLES] = {380, 380, 380, 380, 380};
static int s2Buffer[FILTER_SAMPLES] = {390, 390, 390, 390, 390};
static int s1Idx = 0;
static int s2Idx = 0;
static int s1LastValid = 380;
static int s2LastValid = 390;

/**
 * Compute median of a small integer buffer using insertion sort on a local copy.
 */
static int computeMedian(const int *buf, int len) {
  int sorted[FILTER_SAMPLES];
  for (int i = 0; i < len; i++) {
    sorted[i] = buf[i];
  }
  for (int i = 1; i < len; i++) {
    int key = sorted[i];
    int j = i - 1;
    while (j >= 0 && sorted[j] > key) {
      sorted[j + 1] = sorted[j];
      j--;
    }
    sorted[j + 1] = key;
  }
  return sorted[len / 2];
}

/**
 * Trigger a 10us ultrasonic ping and return distance in centimeters (clamped 2..400).
 */
static int readRawUltrasonicCm(uint8_t trigPin, uint8_t echoPin) {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  // 25ms timeout covers up to ~4.2m range cleanly
  unsigned long durationUs = pulseIn(echoPin, HIGH, 25000UL);
  if (durationUs == 0) {
    return MAX_RANGE_CM;
  }
  int cm = static_cast<int>((durationUs * 0.0343f) / 2.0f);
  if (cm < 2) cm = 2;
  if (cm > MAX_RANGE_CM) cm = MAX_RANGE_CM;
  return cm;
}

/**
 * Push a reading through spike rejection (>100cm jump check) and 5-sample median filter.
 */
static int readFilteredSensor(uint8_t trigPin, uint8_t echoPin, int *buffer, int &idx, int &lastValid) {
  int raw = readRawUltrasonicCm(trigPin, echoPin);
  // Reject isolated extreme spikes unless the sensor has held steady or reset
  if (abs(raw - lastValid) <= SPIKE_THRESHOLD_CM) {
    lastValid = raw;
  } else {
    // Allow gradual convergence toward sustained sudden obstacles by clamping single-step jump
    lastValid = raw > lastValid ? lastValid + SPIKE_THRESHOLD_CM : lastValid - SPIKE_THRESHOLD_CM;
  }
  buffer[idx] = lastValid;
  idx = (idx + 1) % FILTER_SAMPLES;
  return computeMedian(buffer, FILTER_SAMPLES);
}

static void setTrafficLEDs(bool redOn, bool yelOn, bool grnOn) {
  digitalWrite(PIN_LED_RED, redOn ? HIGH : LOW);
  digitalWrite(PIN_LED_YEL, yelOn ? HIGH : LOW);
  digitalWrite(PIN_LED_GRN, grnOn ? HIGH : LOW);
}

static void enterGreenState() {
  currentState = STATE_GREEN;
  dangerActive = false;
  blinkPhase = false;
  setTrafficLEDs(false, false, true);
  noTone(PIN_BUZZER);
}

static void enterRedCrossingState() {
  currentState = STATE_RED_CROSSING;
  crossingStartedAt = millis();
  dangerActive = false;
  setTrafficLEDs(true, false, false);
  tone(PIN_BUZZER, 660, 180);
}

static void emitTelemetry(int s1, int s2) {
  Serial.print("{\"sensor1\": ");
  Serial.print(s1);
  Serial.print(", \"sensor2\": ");
  Serial.print(s2);
  Serial.print(", \"crossing\": ");
  Serial.print(currentState == STATE_RED_CROSSING ? "true" : "false");
  Serial.print(", \"danger\": ");
  Serial.print(dangerActive ? "true" : "false");
  Serial.println("}");
}

static void handleSerialCommands(int s1, int s2) {
  if (!Serial.available()) return;
  String cmd = Serial.readStringUntil('\n');
  cmd.trim();
  if (cmd == "TEST_RED") {
    setTrafficLEDs(true, false, false);
    delay(600);
    setTrafficLEDs(currentState == STATE_RED_CROSSING, false, currentState == STATE_GREEN);
  } else if (cmd == "TEST_BUZZER") {
    tone(PIN_BUZZER, 880, 220);
  } else if (cmd == "READ_SENSORS") {
    emitTelemetry(s1, s2);
  } else if (cmd == "CROSSING") {
    if (currentState == STATE_GREEN) enterRedCrossingState();
  }
}

void setup() {
  Serial.begin(9600);

  pinMode(PIN_BUTTON, INPUT_PULLUP);
  pinMode(PIN_LED_RED, OUTPUT);
  pinMode(PIN_LED_YEL, OUTPUT);
  pinMode(PIN_LED_GRN, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);

  pinMode(PIN_S1_TRIG, OUTPUT);
  pinMode(PIN_S1_ECHO, INPUT);
  pinMode(PIN_S2_TRIG, OUTPUT);
  pinMode(PIN_S2_ECHO, INPUT);

  enterGreenState();
  emitTelemetry(380, 390);
}

void loop() {
  unsigned long now = millis();

  // 1. Poll & debounce pedestrian push button (active LOW)
  int btnReading = digitalRead(PIN_BUTTON);
  if (btnReading != lastButtonReading) {
    lastButtonChangeAt = now;
    lastButtonReading = btnReading;
  }
  if ((now - lastButtonChangeAt) > DEBOUNCE_MS && btnReading == LOW) {
    if (currentState == STATE_GREEN) {
      enterRedCrossingState();
    }
  }

  // 2. Read both ultrasonic sensors with 5-sample median filtering
  int s1 = readFilteredSensor(PIN_S1_TRIG, PIN_S1_ECHO, s1Buffer, s1Idx, s1LastValid);
  int s2 = readFilteredSensor(PIN_S2_TRIG, PIN_S2_ECHO, s2Buffer, s2Idx, s2LastValid);

  // 3. State machine & active-crossing danger evaluation
  if (currentState == STATE_RED_CROSSING) {
    dangerActive = (s1 <= DANGER_THRESHOLD_CM || s2 <= DANGER_THRESHOLD_CM);

    if (dangerActive) {
      // Flash RED LED rapidly and sound danger tone
      if (now - lastBlinkAt >= 180UL) {
        lastBlinkAt = now;
        blinkPhase = !blinkPhase;
        setTrafficLEDs(blinkPhase, false, false);
        if (blinkPhase) {
          tone(PIN_BUZZER, 1040, 120);
        }
      }
    } else {
      setTrafficLEDs(true, false, false);
      noTone(PIN_BUZZER);
    }

    if (now - crossingStartedAt >= CROSSING_DURATION_MS) {
      enterGreenState();
    }
  } else {
    // Normal traffic flow: monitor sensors quietly without false crossing danger
    dangerActive = false;
  }

  // 4. Optional Serial diagnostics commands & periodic JSON telemetry
  handleSerialCommands(s1, s2);
  if (now - lastTelemetryAt >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryAt = now;
    emitTelemetry(s1, s2);
  }
}
