"""
SafeCross 3.0 — Optional Local AI Vision Backend (Flask + OpenCV + Ultralytics YOLO)
Serves the SafeCross 3.0 web application and provides real local YOLO object detection
when a compatible .pt model file is present in ./models/ or the project root.
Never fabricates AI detections if no model is loaded.
"""

import base64
import os
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

try:
    import cv2  # type: ignore
except ImportError:
    cv2 = None

try:
    import numpy as np  # type: ignore
except ImportError:
    np = None

from flask import Flask, abort, jsonify, request, send_from_directory

BASE_DIR = Path(__file__).resolve().parent
MODELS_DIR = BASE_DIR / "models"
SUPPORTED_CLASSES = {
    0: "person",
    1: "bicycle",
    2: "car",
    3: "motorcycle",
    5: "bus",
    7: "truck",
}

app = Flask(__name__, static_folder=None)

_yolo_model = None
_model_name: Optional[str] = None
_model_error: Optional[str] = None


def discover_local_model() -> Optional[Path]:
    """Look for an existing compatible YOLO .pt model locally without downloading."""
    candidates = [
        MODELS_DIR / "yolo11n.pt",
        MODELS_DIR / "yolov8n.pt",
        MODELS_DIR / "yolov8s.pt",
        BASE_DIR / "yolo11n.pt",
        BASE_DIR / "yolov8n.pt",
    ]
    for path in candidates:
        if path.is_file():
            return path
    if MODELS_DIR.is_dir():
        for pt in sorted(MODELS_DIR.glob("*.pt")):
            return pt
    return None


def load_yolo_model() -> None:
    global _yolo_model, _model_name, _model_error
    model_path = discover_local_model()
    if not model_path:
        _yolo_model = None
        _model_name = None
        _model_error = (
            "No local YOLO .pt model found in ./models/ (e.g., yolov8n.pt or yolo11n.pt). "
            "Place a compatible YOLO model in ./models/ to enable real AI inference, "
            "or use AI Vision Simulation Mode."
        )
        return

    try:
        from ultralytics import YOLO

        _yolo_model = YOLO(str(model_path))
        _model_name = model_path.name
        _model_error = None
    except Exception as exc:
        _yolo_model = None
        _model_name = None
        _model_error = f"Failed to load model {model_path.name}: {exc}"


load_yolo_model()


@app.route("/")
def serve_index():
    return send_from_directory(str(BASE_DIR), "index.html")


@app.route("/<path:filename>")
def serve_static(filename: str):
    # Block dotfiles, hidden/cache directories, and non-frontend source/config files
    parts = Path(filename).parts
    if (
        any(p.startswith(".") or p == "__pycache__" for p in parts)
        or filename.lower().endswith((".py", ".pyc", ".txt", ".json", ".md", ".pt"))
    ):
        abort(404)
    return send_from_directory(str(BASE_DIR), filename)


@app.route("/api/health", methods=["GET"])
def api_health():
    return jsonify({
        "status": "ok",
        "service": "SafeCross 3.0",
        "opencv_available": cv2 is not None,
        "opencv_version": cv2.__version__ if cv2 is not None else None,
        "model_available": _yolo_model is not None,
        "model_name": _model_name,
    })


@app.route("/api/vision/status", methods=["GET"])
def api_vision_status():
    return jsonify({
        "backend_online": True,
        "opencv_available": cv2 is not None,
        "opencv_version": cv2.__version__ if cv2 is not None else None,
        "model_available": _yolo_model is not None,
        "model_name": _model_name,
        "model_error": _model_error if cv2 is not None else (
            "Cloud / serverless runtime active without OpenCV/YOLO binaries. "
            "Use AI Vision Simulation Mode online, or run locally with requirements-ai.txt."
        ),
        "supported_classes": list(SUPPORTED_CLASSES.values()),
        "privacy": {
            "local_processing": True,
            "facial_recognition": False,
            "identity_tracking": False,
            "footage_stored_by_default": False,
        },
    })


@app.route("/api/vision/reload-model", methods=["POST"])
def api_reload_model():
    load_yolo_model()
    return api_vision_status()


@app.route("/api/vision/detect", methods=["POST"])
def api_vision_detect():
    if cv2 is None or np is None:
        return jsonify({
            "ok": False,
            "model_available": False,
            "error": "OpenCV/NumPy not installed in this runtime. Use AI Vision Simulation Mode or install requirements-ai.txt locally.",
            "detections": [],
        }), 503

    if _yolo_model is None:
        return jsonify({
            "ok": False,
            "model_available": False,
            "error": _model_error or "No YOLO model loaded.",
            "detections": [],
        }), 503

    payload = request.get_json(silent=True) or {}
    frame_b64 = payload.get("image")
    conf_thresh = float(payload.get("confidence", 0.35))
    if not frame_b64 or not isinstance(frame_b64, str):
        return jsonify({"ok": False, "error": "Missing base64 image payload."}), 400

    try:
        if "," in frame_b64:
            frame_b64 = frame_b64.split(",", 1)[1]
        raw_bytes = base64.b64decode(frame_b64)
        np_arr = np.frombuffer(raw_bytes, dtype=np.uint8)
        frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
        if frame is None:
            return jsonify({"ok": False, "error": "Invalid image frame."}), 400
    except Exception as exc:
        return jsonify({"ok": False, "error": f"Image decode failed: {exc}"}), 400

    t0 = time.perf_counter()
    try:
        results = _yolo_model.predict(
            source=frame,
            conf=max(0.1, min(0.95, conf_thresh)),
            classes=list(SUPPORTED_CLASSES.keys()),
            verbose=False,
        )
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
        h, w = frame.shape[:2]
        detections: List[Dict[str, Any]] = []

        if results and len(results) > 0 and results[0].boxes is not None:
            for box in results[0].boxes:
                cls_id = int(box.cls[0].item())
                cls_name = SUPPORTED_CLASSES.get(cls_id)
                if not cls_name:
                    continue
                conf = float(box.conf[0].item())
                x1, y1, x2, y2 = [float(v) for v in box.xyxy[0].tolist()]
                detections.append({
                    "class": cls_name,
                    "confidence": round(conf, 3),
                    "bbox_norm": [
                        round(x1 / max(1, w), 4),
                        round(y1 / max(1, h), 4),
                        round(x2 / max(1, w), 4),
                        round(y2 / max(1, h), 4),
                    ],
                })

        return jsonify({
            "ok": True,
            "model_available": True,
            "model_name": _model_name,
            "processing_ms": elapsed_ms,
            "frame_width": w,
            "frame_height": h,
            "timestamp": time.strftime("%H:%M:%S"),
            "detections": detections,
        })
    except Exception as exc:
        return jsonify({"ok": False, "error": f"Inference failed: {exc}"}), 500


if __name__ == "__main__":
    port = int(os.environ.get("SAFECROSS_PORT", "8090"))
    print(f"SafeCross 3.0 server running on http://localhost:{port}")
    print(f"YOLO model loaded: {_model_name if _yolo_model else 'None (Simulation Mode available)'}")
    app.run(host="127.0.0.1", port=port, debug=False, threaded=True)
