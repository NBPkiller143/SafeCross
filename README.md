# SAFECROSS 2.0 — Intelligent School-Zone Road Safety Command Center

**Making school crossings safer through intelligent monitoring, pedestrian protection, and vehicle-aware warning systems.**

---

## Quick Launch

### Option 1: Direct Browser Open (Zero Dependencies)
Double-click `index.html` inside the `SAFECROSS` folder, or run:
```powershell
start index.html
```

### Option 2: Local HTTP Server (Recommended for Browser Notifications)
```powershell
cd c:\Users\namee\OneDrive\Desktop\SAFECROSS
python -m http.server 8080
```
Then open `http://localhost:8080/index.html`.

---

## Architecture

- `index.html` — Semantic Command Center shell, navigation, telemetry status bar, drawers, and print report layout.
- `styles.css` — Deep midnight navy design system, glassmorphism surfaces, responsive layout grids, and `@media print` styling.
- `engine.js` — Separated business logic: `SafeCrossStorage` (`localStorage` persistence), `SafeCrossHardware` (simulation/ESP32 bridge layer), `SafeCrossEngine` (traffic control state machine, sensor evaluation, alerts, incidents, CSV export, and isolated Presentation Mode).
- `ui.js` — View rendering, top-down interactive SVG road visualization, smooth numeric counter transitions, and zero-dependency HiDPI Canvas analytics charts.

---

## Key Capabilities

- **Command Center**: 6 live KPI cards, top-down school-zone road visualization, traffic signal controller (`GREEN`, `YELLOW`, `RED`, `FLASHING RED`), dual ultrasonic sensors, and Intelligent Alert Centre.
- **Live Monitoring & Road Simulation Studio**: Configurable crossing duration, adjustable danger threshold (`100 cm` default), vehicle distance/speed/lane controls, and one-click scenarios (`Safe`, `Approaching`, `Danger`).
- **Analytics & Incident Management**: Real-data Canvas charts (with explicit opt-in `DEMO` preview toggle when data is empty), `Today` / `7 Days` / `30 Days` filters, CSV export, Printable PDF report, and Incident Audit table with Acknowledge/Resolve workflows.
- **Hardware Management**: Complete ESP32 GPIO pinout (`4, 25, 26, 27, 23, 5/18, 19/21`), 5V-to-3.3V ECHO voltage divider safety warning, and truthful `SIMULATION MODE` vs `HARDWARE MODE` diagnostics.
- **Judge Presentation Mode**: Guided 13-step demonstration sequence with Restart/Exit controls that snapshots and restores genuine historical data afterward.
