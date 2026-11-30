# SAFECROSS 3.0 — AI Vision + Digital Twin Intelligence

**See. Predict. Protect.**  
Making every school-zone crossing safer through intelligent monitoring, pedestrian protection, AI vision detection, and real-time Digital Twin synchronization.

---

## Launch Instructions

### Option 1: Full SafeCross 3.0 Stack (Flask + OpenCV/YOLO API + Frontend)
```powershell
cd c:\Users\namee\OneDrive\Desktop\SAFECROSS
python server.py
```
Then open: `http://localhost:8090`

### Option 2: Frontend-Only Offline Mode
Double-click `index.html` (or run `start index.html`).  
All Command Center, Digital Twin, Simulation, Analytics, Incident Reports, Hardware, Settings, and AI Vision Simulation Mode features run locally in the browser without a server. (Live webcam YOLO inference requires `server.py`.)

---

## AI Model Requirements & Camera Setup

- **Backend dependencies** (`requirements.txt`): `flask`, `opencv-python`, `ultralytics`, `numpy`.
- **YOLO Model Setup**: Place a compatible Ultralytics YOLO weights file (e.g., `yolo11n.pt` or `yolov8n.pt`) inside `./models/` (see `models/README.md`).
- **Camera Setup**:
  1. Open `http://localhost:8090` in Chrome or Edge (`localhost` allows `getUserMedia` camera access).
  2. Navigate to **AI Vision Center**.
  3. Select your camera from the dropdown and click **Start Camera**, then allow browser camera permission.
  4. If no `.pt` model file is installed, SafeCross 3.0 honestly displays `No local YOLO model found` and provides an explicitly labeled **AI Vision Simulation Mode** (`Start Vision Sim`).
- **Privacy Safeguards**: Camera processing is local only, footage is not stored by default, and no facial recognition or personal identity tracking is implemented.

---

## Digital Twin Controls

Navigate to **Digital Twin**:
- **Camera**: Drag the canvas to orbit 3D view, scroll wheel (or `Zoom +`/`Zoom -`) to zoom, `Rotate ⟲/⟳`, `Reset Cam`, or switch between **3D View** and **2D Top-Down**.
- **Layers**: Toggle `Sensors`, `Paths`, `Danger Zones`, and `Labels`.
- **Vehicles & Crossing**: Add `Car`, `Bus`, `Motorcycle`, or `Bicycle`; `Start Move` / `Pause Move`; `Remove Last`; `Reset Scene`; `Trigger Pedestrian Crossing`; adjust `Simulation Speed` and `School-Zone Boundary`.
- **Fullscreen Judge View**: Click **Fullscreen Judge View** or run **Presentation Mode** in the top header for the 16-step *Smart School-Zone AI Safety Demonstration*.

---

## Architecture

- `server.py` — Flask server + `/api/health`, `/api/vision/status`, `/api/vision/reload-model`, `/api/vision/detect` (OpenCV + Ultralytics YOLO).
- `engine.js` — Single Source of Truth (`SafeCrossEngine`, `SafeCrossStorage`, `SafeCrossHardware`), rule-based risk fusion (`evaluateRisk`), and isolated 16-step Judge Presentation Mode.
- `ai_vision.js` — `SafeCrossVision` (`getUserMedia` camera feed, bounding box overlay, virtual school-zone ROI, and Simulation Mode).
- `digital_twin.js` — `SafeCrossTwin` (3D/2D interactive Digital Twin synchronized with `SafeCrossEngine`).
- `ui.js`, `styles.css`, `index.html` — SafeCross 3.0 Command Center UI across all 9 views.
