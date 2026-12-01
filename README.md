# SafeCross – Smart School-Zone Road Safety System

**Intelligent Technology. Safer Crossings. Better Communities.**

---

## 1. Competition Information

- **Competition:** Sewa First Innovation Challenge – Sewa Sankalp Abhiyan
- **Theme:** Theme 5 – Surakshit Bharat
- **Track:** Track A – Product or Technology Solution
- **Organisation:** PM SHRI Kendriya Vidyalaya ASC Centre(S), Bengaluru

---

## 2. Project Overview

**SafeCross (Final Innovation Edition)** is a web-based Smart School-Zone Road Safety Command Center, interactive simulation suite, and competition showcase platform. It demonstrates an affordable ESP32-based pedestrian crossing safety concept extended with an optional local AI Vision Center, a synchronized 3D/2D Digital Twin, rule-based risk analysis, incident auditing, analytics, and branded PDF reporting.

> **Transparency Notice:** This repository clearly distinguishes between **Implemented** software features, **Simulated** hardware/traffic demonstrations, and **Planned** future hardware extensions. It does not fabricate real-world accident-prevention statistics or fake physical ESP32 connectivity.

---

## 3. Problem Statement

Students crossing roads near school gates face elevated safety risks because:
- School-zone crossings often lack controlled, pedestrian-activated traffic signals.
- Approaching vehicles may fail to slow down or yield in mixed traffic conditions (cars, two-wheelers, buses, bicycles).
- Younger children (including Classes VI–VIII and primary students) are especially vulnerable during busy arrival and dismissal hours.
- Commercial smart-traffic infrastructure is frequently too expensive for widespread deployment at school gates.

---

## 4. Proposed Solution

SafeCross combines a low-cost **ESP32-based hardware concept** with a **responsive web monitoring and simulation platform**:
1. A student waiting at the crossing presses the **Pedestrian Push-Button (GPIO 4)**.
2. The traffic signal turns **RED**, a **Warning Buzzer (GPIO 23)** alerts drivers and pedestrians, and a configurable **10-second crossing timer** begins.
3. During the crossing window, **two Ultrasonic Sensors** monitor both approach lanes.
4. If a simulated or connected vehicle enters the configurable **100 cm danger threshold** while crossing is active, the system triggers **Flashing RED**, **fast buzzer alerts**, a critical UI notification, and logs the incident before returning to normal **GREEN** operation after the timer completes.

---

## 5. Key Features

### Implemented in Software
- **Innovation Showcase & Competition Hub (`#page-showcase`, `#page-architecture`, `#page-impact-cost`, `#page-qa`, `#page-export-centre`):** Hero overview, Before/After problem comparison, interactive 4-layer architecture explorer, interactive ESP32 pinout diagram, 6-step synchronized workflow, hypothetical impact simulator, concept-document cost calculator, 15-question Judge Q&A studio, 13-slide full-screen Judge Presentation Mode, and 9 printable PDF reports.
- **Editorial Presentation Deck ([presentation.html](presentation.html)):** 15-slide animated web presentation with real software screenshots and custom visuals.
- **Command Center & Live Monitoring (`#page-command`, `#page-monitoring`):** 6 live KPI cards, top-down animated SVG road view, traffic control panel (`GREEN`, `YELLOW`, `RED`, `FLASHING RED`), dual ultrasonic sensor meters, and Intelligent Alert Centre.
- **Digital Twin (`#page-digital-twin`):** Zero-dependency 3D perspective & 2D top-down school-zone canvas synchronized directly with `SafeCrossEngine`.
- **AI Vision Center (`#page-vision`):** Browser `getUserMedia` camera preview + Flask OpenCV/YOLO endpoint (`/api/vision/detect`), virtual school-zone ROI, local privacy guarantee (no facial recognition, no identity tracking, no default footage storage), and an explicitly labeled Simulation Mode when no `.pt` model is loaded.
- **Analytics & Incident Management (`#page-analytics`, `#page-incidents`):** HiDPI Canvas charts from genuine session data (with opt-in `DEMO` preview toggle), CSV export, printable PDF reports, and filterable incident audit logs.
- **System Settings & Persistence (`#page-settings`):** Configurable school name, danger threshold, crossing duration, and alert/display preferences stored in `localStorage`.

### Simulated in Current Web Application
- ESP32 controller telemetry and dual ultrasonic sensor readings (`SIMULATION MODE` by default).
- Vehicle approach speed, distance scenarios, and system fault simulations.
- AI Vision Simulation Demo feed when no local YOLO `.pt` weights file is present.
- Hypothetical social-impact scenario projections (explicitly labeled `SIMULATED / HYPOTHETICAL`).

### Planned Future Capabilities (Not Yet Completed Hardware)
- Solar-powered off-grid outdoor units and IP65 weatherproof enclosures.
- Calibrated vehicle speed measurement and radar/IR sensor upgrades.
- Multi-sample false-alert filtering and sensor failure protection in firmware.
- Multi-school Wi-Fi monitoring network (subject to school & traffic authority approvals).

---

## 6. Technology Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript (zero external JS/CSS framework or CDN dependencies)
- **Visualization:** Custom inline SVG & HTML5 Canvas (3D/2D Digital Twin, Top-Down Road Telemetry, HiDPI Analytics Charts)
- **Backend (Optional for AI Vision):** Python 3, Flask (`>=3.0.0`), OpenCV (`opencv-python>=4.9.0`), Ultralytics YOLO (`ultralytics>=8.2.0`), NumPy (`>=1.26.0`)
- **Storage:** Browser `localStorage` (`safecross_settings_v2`, `safecross_history_v2`)

---

## 7. Project Architecture

```text
SAFECROSS/
├── index.html              # Main SafeCross application shell (all operational & showcase views)
├── styles.css              # Midnight-navy + champagne-gold/cyan glassmorphism & print styles
├── engine.js               # Single Source of Truth: state machine, storage, hardware bridge, risk fusion
├── ui.js                   # DOM bindings, SVG road view, Canvas charts, settings & drawer controllers
├── ai_vision.js            # Browser webcam capture, ROI overlay, YOLO API client & Vision Simulation Mode
├── digital_twin.js         # Zero-dependency 3D/2D Canvas Digital Twin synchronized to SafeCrossEngine
├── innovation.js           # Architecture/Pinout explorers, calculators, 13-slide Deck, Q&A & Export Centre
├── presentation.html       # Standalone 15-slide animated editorial presentation with real screenshots
├── server.py               # Optional Flask backend serving static files & /api/vision/* YOLO endpoints
├── requirements.txt        # Python backend dependencies
├── models/
│   └── README.md           # Instructions for placing local YOLO .pt model weights
└── assets/
    ├── backdrops/          # Editorial dusk/traffic/electronics backdrops & cost chart
    └── screenshots/        # Real captured screenshots of the running SafeCross application
```

---

## 8. Hardware Components & Estimated Concept Costs

Approximate component estimates from the SafeCross Concept Document (bench prototype vs. future outdoor installation):

| Component | Approx. Estimate (INR) |
|---|---|
| ESP32 Microcontroller Board | ₹500–700 |
| Ultrasonic Sensors (×2) | ₹150–250 |
| Traffic LEDs & Resistors | ₹50–100 |
| Warning Buzzer & Push-Button | ₹50–100 |
| Breadboard, Wires, Power Supply & Enclosure | ₹300–600 |
| **Total Prototype Estimate** | **≈ ₹1,500–2,500** |
| **Future Outdoor Installation (Per Site)** | **≈ ₹5,000–10,000** |

---

## 9. ESP32 Proposed Pin Connections

Proposed connections from the SafeCross Concept Document:

| Component | Proposed ESP32 GPIO | Notes |
|---|---|---|
| Pedestrian Push-Button | `GPIO 4` | Active LOW crossing request input |
| Red Traffic LED | `GPIO 25` | Solid RED during crossing; flashes on danger |
| Yellow Traffic LED | `GPIO 26` | Caution signal |
| Green Traffic LED | `GPIO 27` | Normal traffic flow |
| Warning Buzzer | `GPIO 23` | Crossing warning & rapid danger pulse |
| Ultrasonic Sensor 1 (West) | `TRIG: GPIO 5` / `ECHO: GPIO 18` | 5V ECHO requires voltage divider → 3.3V |
| Ultrasonic Sensor 2 (East) | `TRIG: GPIO 19` / `ECHO: GPIO 21` | 5V ECHO requires voltage divider → 3.3V |
| Power Supply | `VIN` & `GND` | 5V USB / Power Bank |

> **Electrical Safety Warning:** Ultrasonic sensor `ECHO` pins output **5V**, whereas ESP32 GPIO inputs are rated for **3.3V**. Always use an appropriate resistive voltage divider (e.g., `1 kΩ + 2 kΩ`) on `ECHO` lines before connecting to ESP32 pins.

---

## 10. Installation Instructions

### Option A: Offline Frontend Only (No Installation Required)
Clone or download the repository and open `index.html` directly in any modern browser.

### Option B: Full Stack with Local Python AI Vision Server
1. Ensure **Python 3.10+** is installed.
2. Install web server dependency (used for Vercel & lightweight Flask hosting):
   ```bash
   pip install -r requirements.txt
   ```
3. *(Optional for local live AI object detection)* Install OpenCV + YOLO dependencies:
   ```bash
   pip install -r requirements-ai.txt
   ```
4. Place a compatible Ultralytics YOLO weights file (such as `yolov8n.pt` or `yolo11n.pt`) inside `models/`. See [models/README.md](models/README.md) for details.

---

## 11. How to Run the Application

### Full Stack (Flask + Frontend + Optional YOLO API)
```bash
python server.py
```
Then open in Chrome or Edge:
- **Main Application:** `http://localhost:8090/`
- **Editorial Presentation Deck:** `http://localhost:8090/presentation.html`

You can change the port using the `SAFECROSS_PORT` environment variable if needed.

---

## 12. AI Vision & Digital Twin Explanations

- **AI Vision Center (`ai_vision.js` + `server.py`):** Uses `navigator.mediaDevices.getUserMedia` for user-authorized local camera access and sends frames to `/api/vision/detect` when a local `.pt` YOLO model is loaded, filtering for `person`, `bicycle`, `car`, `motorcycle`, `bus`, and `truck`. Without a `.pt` file, the backend honestly reports `model_available: false` and an explicitly labeled **Simulation Mode** demonstrates ROI detection. Camera detections do not measure physical distance in centimetres and never override signals independently of crossing/ultrasonic rules.
- **Digital Twin (`digital_twin.js`):** Renders an interactive 3D/2D school crossing (school building, road lanes, zebra crosswalk, traffic signal, pedestrian waiting area, dual ultrasonic cones, and animated cars/buses/motorcycles/bicycles) directly synchronized with `SafeCrossEngine`.

---

## 13. Limitations

- HC-SR04 ultrasonic sensors have an approximate effective range of **2–4 metres**.
- Ultrasonic readings can be affected by weather conditions (rain, dust) and vehicle angle.
- Sensor failure protection and multi-sample false-alert filtering are planned for future firmware versions.
- Physical ESP32 hardware is not attached by default; the web dashboard runs in clearly labeled `SIMULATION MODE` unless connected via `SafeCrossHardware.ingestTelemetryPacket()`.
- SafeCross supports pedestrian and driver awareness and **does not replace traffic police, enforcement, or driver discipline**.

---

## 14. Future Scope

- Solar power integration for off-grid school-gate operation.
- Calibrated vehicle speed measurement.
- Live Wi-Fi telemetry dashboard across school clusters.
- Weather-resilient radar or IR sensors.
- Permission-based school-gate pilots and potential adoption at hospitals, markets, and public crossings.
