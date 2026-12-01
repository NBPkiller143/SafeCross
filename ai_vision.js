/* ==========================================================================
   SAFECROSS 3.0 — AI Vision Center & Rule-Based Risk Fusion Client
   Supports:
   1. Real browser getUserMedia webcam + Flask/OpenCV/YOLO (/api/vision/detect)
   2. Explicitly labeled AI Vision Simulation Mode when no camera/model is present
   Privacy: No facial recognition, no identity tracking, no default storage.
   ========================================================================== */

(function (global) {
  'use strict';

  const engine = global.SafeCrossEngine;
  const $ = id => document.getElementById(id);

  let mediaStream = null;
  let detectTimer = null;
  let simLoopTimer = null;
  let simTick = 0;
  let captureCanvas = null;
  let captureCtx = null;

  // Synthetic actors for explicitly labeled AI Vision Simulation Mode
  let simActors = [
    { id: 1, cls: 'car', x: 0.08, y: 0.56, w: 0.16, h: 0.14, vx: 0.011, conf: 0.91, color: '#3b82f6' },
    { id: 2, cls: 'person', x: 0.45, y: 0.24, w: 0.06, h: 0.16, vx: 0.002, vy: 0.006, conf: 0.88, color: '#22d3ee' }
  ];

  async function checkBackendStatus() {
    if (global.location && global.location.protocol === 'file:') {
      engine.updateVisionState({
        backendOnline: false,
        opencvAvailable: false,
        modelAvailable: false,
        modelName: null,
        modelError: 'Opened via file:// — Run "python server.py" to enable local OpenCV/YOLO backend. Simulation Mode ready.'
      });
      return;
    }
    try {
      const resp = await fetch('/api/vision/status', { cache: 'no-store' });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();
      engine.updateVisionState({
        backendOnline: Boolean(data.backend_online),
        opencvAvailable: Boolean(data.opencv_available),
        modelAvailable: Boolean(data.model_available),
        modelName: data.model_name || null,
        modelError: data.model_error || ''
      });
    } catch (_) {
      engine.updateVisionState({
        backendOnline: false,
        opencvAvailable: false,
        modelAvailable: false,
        modelName: null,
        modelError: 'Flask AI backend not running. Run "python server.py" for OpenCV + YOLO detection, or use AI Vision Simulation Mode.'
      });
    }
  }

  async function refreshCameraList() {
    const sel = $('visionCameraSelect');
    if (!sel || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter(d => d.kind === 'videoinput');
      sel.innerHTML = cams.length
        ? cams.map((c, idx) => `<option value="${c.deviceId}">${c.label || ('Camera ' + (idx + 1))}</option>`).join('')
        : '<option value="">No camera devices detected</option>';
      if (cams.length && !engine.state.vision.selectedCameraId) {
        engine.state.vision.selectedCameraId = cams[0].deviceId;
      }
    } catch (_) {}
  }

  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      engine.updateVisionState({
        cameraActive: false,
        cameraStatus: 'Browser Camera API Unavailable',
        processingStatus: 'Error'
      });
      return;
    }

    stopSimulation();
    engine.updateVisionState({
      mode: 'LIVE_CAMERA',
      cameraStatus: 'Requesting Permission...',
      processingStatus: 'Initializing'
    });

    try {
      const camId = ($('visionCameraSelect') && $('visionCameraSelect').value) || engine.state.vision.selectedCameraId;
      const constraints = {
        video: camId ? { deviceId: { exact: camId }, width: { ideal: 640 }, height: { ideal: 360 } }
                     : { width: { ideal: 640 }, height: { ideal: 360 } },
        audio: false
      };
      mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      const video = $('visionVideo');
      if (video) {
        video.srcObject = mediaStream;
        await video.play();
      }
      await refreshCameraList();

      const track = mediaStream.getVideoTracks()[0];
      const label = track ? track.label : 'Authorized Webcam';
      engine.updateVisionState({
        cameraActive: true,
        cameraStatus: 'Connected · ' + label,
        processingStatus: engine.state.vision.modelAvailable ? 'YOLO Live Inference' : 'Preview Only (No Model)'
      });

      startOverlayLoop();
      if (engine.state.vision.modelAvailable) {
        startYoloLoop();
      }
    } catch (err) {
      engine.updateVisionState({
        cameraActive: false,
        cameraStatus: 'Permission Denied / Error: ' + (err.message || err.name),
        processingStatus: 'Idle'
      });
    }
  }

  function stopCamera() {
    if (detectTimer) {
      clearInterval(detectTimer);
      detectTimer = null;
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach(t => t.stop());
      mediaStream = null;
    }
    const video = $('visionVideo');
    if (video) video.srcObject = null;
    engine.updateVisionState({
      cameraActive: false,
      cameraStatus: 'Disconnected',
      processingStatus: 'Idle'
    });
    drawVisionCanvas();
  }

  function startYoloLoop() {
    if (detectTimer) clearInterval(detectTimer);
    if (!captureCanvas) {
      captureCanvas = document.createElement('canvas');
      captureCanvas.width = 640;
      captureCanvas.height = 360;
      captureCtx = captureCanvas.getContext('2d');
    }

    detectTimer = setInterval(async () => {
      const v = engine.state.vision;
      if (!v.cameraActive || !v.modelAvailable) return;
      const video = $('visionVideo');
      if (!video || video.readyState < 2) return;

      captureCtx.drawImage(video, 0, 0, captureCanvas.width, captureCanvas.height);
      const dataUrl = captureCanvas.toDataURL('image/jpeg', 0.72);
      try {
        const resp = await fetch('/api/vision/detect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image: dataUrl,
            confidence: v.confidenceThreshold
          })
        });
        const data = await resp.json();
        if (data.ok) {
          engine.recordVisionDetections(data.detections || [], 'LIVE_AI', data.processing_ms || 0);
        }
      } catch (_) {}
    }, 550);
  }

  function startOverlayLoop() {
    const step = () => {
      if (!engine.state.vision.cameraActive) return;
      drawVisionCanvas();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ========================================================================
  // SIMULATION MODE (Clearly labeled SIMULATED DEMO — never fake AI!)
  // ========================================================================
  function runSimTick() {
    if (!engine.state.vision.simRunning) return;
    simTick++;
    simActors.forEach(a => {
      a.x += (a.vx || 0);
      a.y += (a.vy || 0);
      if (a.x > 0.92) a.x = 0.04;
      if (a.x < 0.02) a.x = 0.88;
      if (a.y > 0.78) a.y = 0.20;
      if (a.y < 0.16) a.y = 0.72;
    });

    const dets = simActors.map(a => ({
      class: a.cls,
      confidence: Number((a.conf - 0.03 + Math.sin(simTick * 0.3 + a.id) * 0.02).toFixed(2)),
      bbox_norm: [
        Number(a.x.toFixed(3)),
        Number(a.y.toFixed(3)),
        Number(Math.min(0.98, a.x + a.w).toFixed(3)),
        Number(Math.min(0.98, a.y + a.h).toFixed(3))
      ]
    }));

    engine.recordVisionDetections(dets, 'SIMULATED_DEMO', 14.2);
    drawVisionCanvas();
  }

  function startSimulation() {
    stopCamera();
    if (simLoopTimer) clearInterval(simLoopTimer);
    engine.updateVisionState({
      mode: 'SIMULATION',
      simRunning: true,
      cameraStatus: 'Virtual Camera (Simulated)',
      processingStatus: 'Simulated Demo Feed'
    });

    runSimTick();
    simLoopTimer = setInterval(runSimTick, 280);
  }

  function stopSimulation() {
    if (simLoopTimer) {
      clearInterval(simLoopTimer);
      simLoopTimer = null;
    }
    engine.updateVisionState({
      simRunning: false,
      processingStatus: 'Idle'
    });
    drawVisionCanvas();
  }

  function setSimScenario(scenario) {
    if (scenario === 'clear') {
      simActors = [];
      engine.recordVisionDetections([], 'SIMULATED_DEMO', 11.0);
    } else if (scenario === 'vehicle') {
      simActors = [
        { id: 1, cls: 'car', x: 0.36, y: 0.46, w: 0.18, h: 0.15, vx: 0.012, conf: 0.92, color: '#3b82f6' },
        { id: 2, cls: 'bus', x: 0.12, y: 0.56, w: 0.22, h: 0.17, vx: 0.008, conf: 0.89, color: '#f59e0b' }
      ];
    } else if (scenario === 'pedestrian') {
      simActors = [
        { id: 3, cls: 'person', x: 0.46, y: 0.38, w: 0.06, h: 0.17, vx: 0.001, vy: 0.005, conf: 0.94, color: '#22d3ee' },
        { id: 4, cls: 'person', x: 0.52, y: 0.41, w: 0.06, h: 0.16, vx: -0.001, vy: 0.005, conf: 0.90, color: '#22d3ee' }
      ];
    } else {
      // 'both'
      simActors = [
        { id: 1, cls: 'car', x: 0.28, y: 0.48, w: 0.17, h: 0.15, vx: 0.014, conf: 0.93, color: '#ef4444' },
        { id: 2, cls: 'motorcycle', x: 0.64, y: 0.52, w: 0.10, h: 0.12, vx: -0.011, conf: 0.86, color: '#f59e0b' },
        { id: 3, cls: 'person', x: 0.46, y: 0.36, w: 0.06, h: 0.17, vx: 0.001, vy: 0.004, conf: 0.91, color: '#22d3ee' }
      ];
    }
    if (!engine.state.vision.simRunning) {
      startSimulation();
    } else {
      runSimTick();
    }
  }

  function runDemoFrame(kind) {
    setSimScenario(kind || 'both');
  }

  function updateZone(prop, val) {
    const n = Math.max(0.05, Math.min(0.95, parseFloat(val) || 0.2));
    engine.state.vision.zone[prop] = n;
    engine.recordVisionDetections(
      engine.state.vision.detections.map(d => ({ class: d.class, confidence: d.confidence, bbox_norm: d.bbox_norm })),
      engine.state.vision.mode === 'LIVE_CAMERA' && engine.state.vision.modelAvailable ? 'LIVE_AI' : 'SIMULATED_DEMO',
      engine.state.vision.processingMs
    );
    drawVisionCanvas();
  }

  function toggleRecording(enabled) {
    engine.updateVisionState({ recordingEnabled: Boolean(enabled) });
  }

  // Draw live overlay (virtual school-zone ROI + bounding boxes + synthetic backdrop when in simulation)
  function drawVisionCanvas() {
    const canvas = $('visionOverlayCanvas');
    if (!canvas) return;
    const w = 640;
    const h = 360;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    const v = engine.state.vision;

    // If not in live camera mode, draw clean synthetic road camera scene (clearly labeled SIMULATION)
    if (!v.cameraActive) {
      ctx.fillStyle = '#070b15';
      ctx.fillRect(0, 0, w, h);

      // Perspective school road background
      ctx.fillStyle = '#11192e';
      ctx.fillRect(0, 125, w, 175);
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 125); ctx.lineTo(w, 125);
      ctx.moveTo(0, 300); ctx.lineTo(w, 300);
      ctx.stroke();

      // Dashed lane center
      ctx.setLineDash([22, 16]);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.beginPath();
      ctx.moveTo(0, 212); ctx.lineTo(w, 212);
      ctx.stroke();
      ctx.setLineDash([]);

      // Zebra crosswalk
      ctx.fillStyle = 'rgba(226,232,240,0.45)';
      for (let y = 134; y < 292; y += 22) {
        ctx.fillRect(285, y, 70, 11);
      }

      // Draw synthetic objects
      v.detections.forEach(d => {
        const [x1, y1, x2, y2] = d.bbox_norm;
        const px = x1 * w, py = y1 * h, pw = (x2 - x1) * w, ph = (y2 - y1) * h;
        ctx.fillStyle = d.class === 'person' ? 'rgba(34,211,238,0.22)' : 'rgba(59,130,246,0.24)';
        ctx.fillRect(px, py, pw, ph);
      });

      // Explicit simulation watermark
      ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
      ctx.font = '700 11px JetBrains Mono, monospace';
      ctx.fillText('SIMULATED VISION DEMO FEED (NOT LIVE AI CAMERA)', 14, 22);
    } else {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.9)';
      ctx.font = '700 11px JetBrains Mono, monospace';
      ctx.fillText(v.modelAvailable ? `LIVE CAMERA · YOLO (${v.modelName})` : 'LIVE CAMERA PREVIEW · NO YOLO MODEL LOADED', 14, 22);
    }

    // Virtual School-Zone Region Overlay (ROI)
    const z = v.zone;
    const zx = z.x * w, zy = z.y * h, zw = z.w * w, zh = z.h * h;
    const occupied = v.zoneOccupancy.vehiclePresent || v.zoneOccupancy.pedestrianPresent;
    ctx.strokeStyle = occupied ? '#f59e0b' : '#22d3ee';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 5]);
    ctx.strokeRect(zx, zy, zw, zh);
    ctx.setLineDash([]);
    ctx.fillStyle = occupied ? 'rgba(245, 158, 11, 0.08)' : 'rgba(34, 211, 238, 0.05)';
    ctx.fillRect(zx, zy, zw, zh);

    ctx.fillStyle = occupied ? '#fbbf24' : '#22d3ee';
    ctx.font = '700 10px JetBrains Mono, monospace';
    ctx.fillText('VIRTUAL SCHOOL-ZONE ROI', zx + 6, Math.max(12, zy - 6));

    // Bounding Boxes
    v.detections.forEach(d => {
      const [x1, y1, x2, y2] = d.bbox_norm;
      const px = x1 * w, py = y1 * h, pw = (x2 - x1) * w, ph = (y2 - y1) * h;
      const boxColor = d.inZone ? (d.class === 'person' ? '#22d3ee' : '#ef4444') : '#10b981';

      ctx.strokeStyle = boxColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, pw, ph);

      const label = `${d.class.toUpperCase()} ${Math.round(d.confidence * 100)}%${d.inZone ? ' [ZONE]' : ''}`;
      ctx.font = '700 10px JetBrains Mono, monospace';
      const tw = ctx.measureText(label).width + 10;
      ctx.fillStyle = boxColor;
      ctx.fillRect(px, Math.max(0, py - 17), tw, 17);
      ctx.fillStyle = '#050811';
      ctx.fillText(label, px + 5, Math.max(12, py - 5));
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    checkBackendStatus();
    refreshCameraList();
    drawVisionCanvas();
  });

  global.SafeCrossVision = {
    checkBackendStatus,
    refreshCameraList,
    startCamera,
    stopCamera,
    startSimulation,
    stopSimulation,
    setSimScenario,
    runDemoFrame,
    updateZone,
    toggleRecording,
    drawVisionCanvas
  };
})(window);
