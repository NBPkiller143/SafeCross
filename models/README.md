# SafeCross 3.0 Local AI Models

Place a compatible Ultralytics YOLO `.pt` weights file here to enable real camera object detection via `server.py`:

- Recommended lightweight models: `yolo11n.pt` or `yolov8n.pt`
- Supported COCO classes filtered automatically: `person`, `bicycle`, `car`, `motorcycle`, `bus`, `truck`

Example download (with internet access):
```powershell
python -c "from ultralytics import YOLO; YOLO('yolov8n.pt')"
move yolov8n.pt models\yolov8n.pt
```

If no `.pt` file is present, SafeCross 3.0 honestly reports `No Local Model Loaded` and provides a clearly labeled **AI Vision Simulation Mode** without fabricating real AI results.
