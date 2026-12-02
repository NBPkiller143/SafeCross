/* ==========================================================================
   SAFECROSS 3.0 — Interactive 3D / 2D Digital Twin Engine
   Zero-dependency 3D perspective/isometric renderer synchronized to
   SafeCrossEngine as the Single Source of Truth.
   ========================================================================== */

(function (global) {
  'use strict';

  const engine = global.SafeCrossEngine;
  const $ = id => document.getElementById(id);

  let rafId = null;
  let lastFrameTime = performance.now();
  let twinRunning = true;
  let vehicleSeq = 1;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let lastSensorSyncAt = 0;

  const VEHICLE_SPECS = {
    car: { label: 'Car', length: 34, width: 16, height: 12, color: '#3b82f6', speed: 62 },
    bus: { label: 'School Bus', length: 58, width: 20, height: 22, color: '#f59e0b', speed: 44 },
    motorcycle: { label: 'Motorcycle', length: 22, width: 8, height: 10, color: '#22d3ee', speed: 78 },
    bicycle: { label: 'Bicycle', length: 18, width: 6, height: 9, color: '#10b981', speed: 28 }
  };

  // World coordinate system:
  // X: -260 .. +260 (crossing center X = 0; 1 unit ≈ 1.6 cm -> 400 cm = 250 world units)
  // Y: 0 (ground) -> +height (upwards)
  // Z: -130 .. +130 (Road Z = -50 .. +50; Westbound lane Z = -24; Eastbound lane Z = +24)
  const CM_TO_WORLD = 250 / 400; // 0.625

  function distCmToWorldX(distCm, lane) {
    const offset = 28 + Math.max(0, Math.min(400, distCm)) * CM_TO_WORLD;
    return lane === 1 ? -offset : offset;
  }

  function worldXToDistCm(x, lane) {
    const dist = lane === 1 ? (-x - 28) / CM_TO_WORLD : (x - 28) / CM_TO_WORLD;
    return Math.round(Math.max(10, Math.min(400, dist)));
  }

  // 3D Projection with camera Yaw, Pitch, Zoom
  function project(wx, wy, wz, width, height) {
    const dt = engine.state.digitalTwin;
    if (dt.viewMode === '2D') {
      const scale = 1.45 * dt.cameraZoom;
      return {
        x: width / 2 + wx * scale,
        y: height / 2 + wz * scale - wy * 0.25,
        depth: -wy
      };
    }

    const yaw = dt.cameraYaw;
    const pitch = dt.cameraPitch;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch), sinP = Math.sin(pitch);

    // Rotate around Y (yaw)
    const rx = wx * cosY - wz * sinY;
    const rz = wx * sinY + wz * cosY;
    // Rotate around X (pitch)
    const ry = wy * cosP - rz * sinP;
    const rz2 = wy * sinP + rz * cosP;

    const fov = 560 * dt.cameraZoom;
    const camDist = 470;
    const perspective = fov / Math.max(120, camDist + rz2);

    return {
      x: width / 2 + rx * perspective,
      y: height * 0.56 - ry * perspective,
      depth: rz2
    };
  }

  function drawPoly(ctx, pts, fill, stroke, lineW) {
    if (!pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineW || 1; ctx.stroke(); }
  }

  function drawBox3D(ctx, cx, cy, cz, sx, sy, sz, colors, w, h) {
    const hx = sx / 2, hz = sz / 2;
    const corners = [
      project(cx - hx, cy, cz - hz, w, h),      // 0: bottom-back-left
      project(cx + hx, cy, cz - hz, w, h),      // 1: bottom-back-right
      project(cx + hx, cy, cz + hz, w, h),      // 2: bottom-front-right
      project(cx - hx, cy, cz + hz, w, h),      // 3: bottom-front-left
      project(cx - hx, cy + sy, cz - hz, w, h), // 4: top-back-left
      project(cx + hx, cy + sy, cz - hz, w, h), // 5: top-back-right
      project(cx + hx, cy + sy, cz + hz, w, h), // 6: top-front-right
      project(cx - hx, cy + sy, cz + hz, w, h)  // 7: top-front-left
    ];

    const faces = [
      { idx: [0, 1, 5, 4], col: colors.side || '#1e293b' },
      { idx: [1, 2, 6, 5], col: colors.front || '#334155' },
      { idx: [2, 3, 7, 6], col: colors.side || '#1e293b' },
      { idx: [3, 0, 4, 7], col: colors.front || '#334155' },
      { idx: [4, 5, 6, 7], col: colors.top || '#475569' }
    ];

    faces.sort((a, b) => {
      const da = a.idx.reduce((s, i) => s + corners[i].depth, 0) / 4;
      const db = b.idx.reduce((s, i) => s + corners[i].depth, 0) / 4;
      return db - da;
    });

    faces.forEach(f => {
      drawPoly(ctx, f.idx.map(i => corners[i]), f.col, colors.stroke || 'rgba(15,23,42,0.75)', 1);
    });
  }

  // Vehicle management inside Digital Twin
  function addVehicle(type, lane, distCm) {
    const spec = VEHICLE_SPECS[type] || VEHICLE_SPECS.car;
    const ln = lane === 2 ? 2 : 1;
    const startDist = typeof distCm === 'number' ? distCm : 390;
    const veh = {
      id: 'DT-V' + vehicleSeq++,
      type: type || 'car',
      lane: ln,
      x: distCmToWorldX(startDist, ln),
      distCm: startDist,
      speed: spec.speed,
      color: spec.color,
      length: spec.length,
      width: spec.width,
      height: spec.height,
      status: 'MOVING'
    };
    engine.state.digitalTwin.vehicles.push(veh);
    engine.logTwinTimeline(`Added ${spec.label} (${veh.id}) on Lane ${ln}`, 'INFO');
    engine.notifyUI('twinVehicles');
    return veh;
  }

  function removeLastVehicle() {
    const list = engine.state.digitalTwin.vehicles;
    if (!list.length) return;
    const removed = list.pop();
    engine.logTwinTimeline(`Removed ${removed.id} from scene`, 'INFO');
    syncSensorsFromTwin();
    engine.notifyUI('twinVehicles');
  }

  function resetScene() {
    engine.state.digitalTwin.vehicles = [];
    engine.state.digitalTwin.activeScenario = 'idle';
    engine.state.sensor1 = 380;
    engine.state.sensor2 = 390;
    engine.state.sensor1Buffer = [];
    engine.state.sensor2Buffer = [];
    engine.state.vehicleActive = false;
    engine.state.vehicleDist = 400;
    engine.clearDanger();
    engine.logTwinTimeline('Digital Twin scene reset', 'INFO');
    engine.evaluateSensors();
  }

  function runTwinScenario(scenario) {
    engine.state.digitalTwin.vehicles = [];
    engine.state.digitalTwin.activeScenario = scenario;
    engine.state.sensor1Buffer = [];
    engine.state.sensor2Buffer = [];
    twinRunning = true;

    if (scenario === 'safe') {
      addVehicle('car', 1, 370);
      addVehicle('bicycle', 2, 340);
      engine.logTwinTimeline('Scenario: Safe School-Zone Flow', 'INFO');
    } else if (scenario === 'approaching') {
      addVehicle('bus', 1, 250);
      addVehicle('motorcycle', 2, 310);
      engine.logTwinTimeline('Scenario: Approaching School Bus Warning', 'WARNING');
    } else if (scenario === 'danger') {
      if (!engine.state.crossingActive) engine.requestCrossing();
      addVehicle('car', 1, 210);
      engine.logTwinTimeline('Scenario: Critical Crossing Breach', 'CRITICAL');
    } else if (scenario === 'rush') {
      addVehicle('bus', 1, 360);
      addVehicle('car', 1, 230);
      addVehicle('motorcycle', 2, 320);
      addVehicle('bicycle', 2, 200);
      engine.logTwinTimeline('Scenario: School Dismissal Multi-Vehicle Traffic', 'INFO');
    }
    engine.notifyUI('twinScenario');
  }

  function syncSensorsFromTwin() {
    const vehicles = engine.state.digitalTwin.vehicles;
    if (!vehicles.length) return;

    let min1 = 400;
    let min2 = 400;
    vehicles.forEach(v => {
      const d = worldXToDistCm(v.x, v.lane);
      v.distCm = d;
      if (v.lane === 1 && v.x <= 12 && d < min1) min1 = d;
      if (v.lane === 2 && v.x >= -12 && d < min2) min2 = d;
    });

    if (engine.state.sensor1Online) engine.state.sensor1 = min1;
    if (engine.state.sensor2Online) engine.state.sensor2 = min2;
    engine.state.vehicleDist = Math.min(min1, min2);
    engine.state.vehicleActive = engine.state.vehicleDist < 395;
    engine.evaluateSensors();
  }

  function updatePhysics(dtSec) {
    if (!twinRunning || !engine.state.simRunning) return;
    const list = engine.state.digitalTwin.vehicles;
    if (!list.length) return;

    const mult = engine.state.digitalTwin.simSpeedMultiplier || 1;
    const isDangerScenario = engine.state.digitalTwin.activeScenario === 'danger';

    list.forEach(v => {
      // Stop lines matching school-zone crosswalk geometry: Lane 1 at x = -46, Lane 2 at x = +46
      const stopLineX = v.lane === 1 ? -46 : 46;
      const shouldYield = engine.state.crossingActive && !isDangerScenario;
      const beforeStopLine = v.lane === 1 ? (v.x <= stopLineX) : (v.x >= stopLineX);

      // Hold vehicles at/before the stop line while pedestrian crossing is active (RED signal)
      if (shouldYield && beforeStopLine) {
        v.status = 'YIELDING';
        return;
      }

      v.status = 'MOVING';
      const dir = v.lane === 1 ? 1 : -1;
      v.x += dir * v.speed * mult * dtSec;

      // Only wrap vehicles around the loop when crossing is NOT active (GREEN signal)
      if (!engine.state.crossingActive) {
        if (v.lane === 1 && v.x > 275) v.x = -275;
        if (v.lane === 2 && v.x < -275) v.x = 275;
      } else {
        // Clamp off-screen vehicles past the exit during active crossing instead of wrapping into oncoming lanes
        if (v.lane === 1 && v.x > 275) v.x = 275;
        if (v.lane === 2 && v.x < -275) v.x = -275;
      }
    });

    const now = performance.now();
    if (now - lastSensorSyncAt > 180) {
      lastSensorSyncAt = now;
      syncSensorsFromTwin();
    }
  }

  // Render full 3D/2D Digital Twin scene
  function renderTwin() {
    const canvas = $('digitalTwinCanvas');
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(360, Math.floor(rect.height));
    const dpr = Math.min(2, global.devicePixelRatio || 1);

    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Background atmosphere
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.4, 30, w * 0.5, h * 0.5, w * 0.7);
    bg.addColorStop(0, '#0f182e');
    bg.addColorStop(1, '#050811');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const state = engine.state;
    const dt = state.digitalTwin;

    // 1. Ground plane & Sidewalks
    const pGround = [
      project(-280, 0, -145, w, h),
      project(280, 0, -145, w, h),
      project(280, 0, 145, w, h),
      project(-280, 0, 145, w, h)
    ];
    drawPoly(ctx, pGround, '#0b1222', 'rgba(148,163,184,0.14)', 1);

    // 2. Main Road Surface (Z: -52 .. +52)
    const pRoad = [
      project(-280, 0.5, -52, w, h),
      project(280, 0.5, -52, w, h),
      project(280, 0.5, 52, w, h),
      project(-280, 0.5, 52, w, h)
    ];
    drawPoly(ctx, pRoad, '#151e33', 'rgba(148,163,184,0.3)', 1.5);

    // Center dashed lane divider
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = 2;
    for (let x = -260; x < 260; x += 26) {
      if (Math.abs(x) < 30) continue;
      const a = project(x, 0.8, 0, w, h);
      const b = project(x + 14, 0.8, 0, w, h);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    // 3. Configurable School-Zone Boundary
    const zoneHalf = Math.round((dt.zoneLengthCm || 200) * CM_TO_WORLD);
    const pZone = [
      project(-zoneHalf, 0.6, -66, w, h),
      project(zoneHalf, 0.6, -66, w, h),
      project(zoneHalf, 0.6, 66, w, h),
      project(-zoneHalf, 0.6, 66, w, h)
    ];
    drawPoly(ctx, pZone, 'rgba(34, 211, 238, 0.04)', 'rgba(34, 211, 238, 0.35)', 1.2);

    // 4. Danger Zones (controlled by toggle & threshold)
    if (dt.showDangerZones) {
      const threshW = Math.round(state.dangerThreshold * CM_TO_WORLD);
      const dColor = state.dangerActive ? 'rgba(239, 68, 68, 0.25)' : 'rgba(239, 68, 68, 0.09)';
      const dStroke = state.dangerActive ? '#ef4444' : 'rgba(239, 68, 68, 0.38)';
      drawPoly(ctx, [
        project(-26 - threshW, 0.9, 2, w, h),
        project(-26, 0.9, 2, w, h),
        project(-26, 0.9, 50, w, h),
        project(-26 - threshW, 0.9, 50, w, h)
      ], dColor, dStroke, 1.2);
      drawPoly(ctx, [
        project(26, 0.9, -50, w, h),
        project(26 + threshW, 0.9, -50, w, h),
        project(26 + threshW, 0.9, -2, w, h),
        project(26, 0.9, -2, w, h)
      ], dColor, dStroke, 1.2);
    }

    // 5. Vehicle Paths (optional)
    if (dt.showPaths) {
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.38)';
      ctx.lineWidth = 1.5;
      const p1a = project(-270, 1, 25, w, h), p1b = project(270, 1, 25, w, h);
      const p2a = project(270, 1, -25, w, h), p2b = project(-270, 1, -25, w, h);
      ctx.beginPath(); ctx.moveTo(p1a.x, p1a.y); ctx.lineTo(p1b.x, p1b.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p2a.x, p2a.y); ctx.lineTo(p2b.x, p2b.y); ctx.stroke();
      ctx.setLineDash([]);
    }

    // 6. Zebra Pedestrian Crossing (X: -24..24, Z: -48..48)
    const zebraFill = state.dangerActive ? 'rgba(239, 68, 68, 0.78)' : state.crossingActive ? 'rgba(34, 211, 238, 0.85)' : 'rgba(226, 232, 240, 0.72)';
    for (let z = -44; z <= 38; z += 13) {
      drawPoly(ctx, [
        project(-22, 1.1, z, w, h),
        project(22, 1.1, z, w, h),
        project(22, 1.1, z + 7, w, h),
        project(-22, 1.1, z + 7, w, h)
      ], zebraFill, null);
    }

    // 7. Pedestrian Waiting Area
    drawPoly(ctx, [
      project(-34, 1.2, -92, w, h),
      project(34, 1.2, -92, w, h),
      project(34, 1.2, -58, w, h),
      project(-34, 1.2, -58, w, h)
    ], 'rgba(34, 211, 238, 0.12)', 'rgba(34, 211, 238, 0.4)', 1);

    // 8. Ultrasonic Sensor Cones
    if (dt.showSensors) {
      const s1Cls = engine.classifyDistance(state.sensor1, state.sensor1Online);
      const s2Cls = engine.classifyDistance(state.sensor2, state.sensor2Online);
      const col = c => c === 'DANGER' ? 'rgba(239,68,68,0.28)' : c === 'WARNING' ? 'rgba(245,158,11,0.22)' : 'rgba(34,211,238,0.16)';

      drawPoly(ctx, [
        project(-32, 2, 54, w, h),
        project(-190, 2, 6, w, h),
        project(-190, 2, 48, w, h)
      ], col(s1Cls), 'rgba(34,211,238,0.35)', 1);

      drawPoly(ctx, [
        project(32, 2, -54, w, h),
        project(190, 2, -48, w, h),
        project(190, 2, -6, w, h)
      ], col(s2Cls), 'rgba(34,211,238,0.35)', 1);
    }

    // Depth-sorted 3D objects: School Building, Sign, Traffic Pole, Sensors, Pedestrians, Vehicles
    const renderQueue = [];

    // School Building
    renderQueue.push({
      depth: project(-155, 18, -104, w, h).depth,
      draw: () => {
        drawBox3D(ctx, -155, 0, -104, 130, 38, 52, {
          top: '#1e293b', front: '#0f172a', side: '#172554', stroke: 'rgba(34,211,238,0.35)'
        }, w, h);
        // Roof parapet
        drawBox3D(ctx, -155, 38, -104, 114, 6, 38, {
          top: '#0284c7', front: '#0369a1', side: '#075985', stroke: 'rgba(34,211,238,0.45)'
        }, w, h);
      }
    });

    // School Zone Warning Sign
    renderQueue.push({
      depth: project(118, 12, -74, w, h).depth,
      draw: () => {
        drawBox3D(ctx, 118, 0, -74, 4, 24, 4, { top: '#94a3b8', front: '#64748b', side: '#475569' }, w, h);
        drawBox3D(ctx, 118, 24, -74, 22, 16, 4, { top: '#fbbf24', front: '#f59e0b', side: '#d97706' }, w, h);
      }
    });

    // Traffic Signal Mast
    renderQueue.push({
      depth: project(-46, 20, -68, w, h).depth,
      draw: () => {
        drawBox3D(ctx, -46, 0, -68, 5, 36, 5, { top: '#94a3b8', front: '#475569', side: '#334155' }, w, h);
        drawBox3D(ctx, -46, 28, -68, 13, 24, 10, { top: '#1e293b', front: '#090e1c', side: '#111827' }, w, h);
        const rPos = project(-46, 46, -63, w, h);
        const yPos = project(-46, 40, -63, w, h);
        const gPos = project(-46, 34, -63, w, h);
        const flashOff = state.flashingRed && Math.floor(performance.now() / 220) % 2 === 1;
        const drawLamp = (pt, col, on) => {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 3.6 * dt.cameraZoom, 0, Math.PI * 2);
          ctx.fillStyle = on ? col : 'rgba(148,163,184,0.18)';
          ctx.fill();
        };
        drawLamp(rPos, '#ef4444', state.trafficLight === 'red' && !flashOff);
        drawLamp(yPos, '#f59e0b', state.trafficLight === 'yellow');
        drawLamp(gPos, '#10b981', state.trafficLight === 'green');
      }
    });

    // Sensor 1 & Sensor 2 Hardware Poles
    renderQueue.push({
      depth: project(-32, 6, 58, w, h).depth,
      draw: () => drawBox3D(ctx, -32, 0, 58, 6, 14, 6, { top: '#22d3ee', front: '#0e7490', side: '#155e75' }, w, h)
    });
    renderQueue.push({
      depth: project(32, 6, -58, w, h).depth,
      draw: () => drawBox3D(ctx, 32, 0, -58, 6, 14, 6, { top: '#22d3ee', front: '#0e7490', side: '#155e75' }, w, h)
    });

    // Pedestrians
    const pedZ = state.crossingActive ? -68 + (state.pedestrianProgress / 100) * 138 : -72;
    [-9, 9].forEach((px, idx) => {
      const pz = pedZ + (idx === 1 ? 6 : 0);
      renderQueue.push({
        depth: project(px, 6, pz, w, h).depth,
        draw: () => {
          drawBox3D(ctx, px, 0, pz, 6, 12, 6, {
            top: state.dangerActive ? '#f87171' : '#38bdf8',
            front: state.dangerActive ? '#dc2626' : '#0284c7',
            side: '#0369a1'
          }, w, h);
        }
      });
    });

    // Combine Digital Twin vehicles OR fallback to main dashboard vehicle if Twin list is empty
    const vehiclesToDraw = [...dt.vehicles];
    if (vehiclesToDraw.length === 0 && (state.vehicleActive || state.vehicleDist < 395)) {
      vehiclesToDraw.push({
        id: 'MAIN-SIM',
        type: 'car',
        lane: state.targetSensor,
        x: distCmToWorldX(state.vehicleDist, state.targetSensor),
        distCm: state.vehicleDist,
        length: 34,
        width: 16,
        height: 12,
        color: '#3b82f6'
      });
    }

    vehiclesToDraw.forEach(v => {
      const vz = v.lane === 1 ? 25 : -25;
      const isDanger = (v.distCm <= state.dangerThreshold && state.crossingActive) || state.dangerActive;
      const bodyTop = isDanger ? '#f87171' : v.color;
      const bodySide = isDanger ? '#991b1b' : '#1e3a8a';
      renderQueue.push({
        depth: project(v.x, v.height / 2, vz, w, h).depth,
        draw: () => {
          drawBox3D(ctx, v.x, 1, vz, v.length, v.height, v.width, {
            top: bodyTop, front: bodySide, side: bodySide, stroke: isDanger ? '#fef08a' : 'rgba(255,255,255,0.3)'
          }, w, h);
          if (dt.showLabels) {
            const lbl = project(v.x, v.height + 10, vz, w, h);
            ctx.font = '700 10px JetBrains Mono, monospace';
            ctx.fillStyle = isDanger ? '#f87171' : '#e2e8f0';
            ctx.textAlign = 'center';
            ctx.fillText(`${v.id} · ${v.distCm}cm`, lbl.x, lbl.y);
            ctx.textAlign = 'left';
          }
        }
      });
    });

    // Sort back-to-front (Painter's algorithm)
    renderQueue.sort((a, b) => b.depth - a.depth);
    renderQueue.forEach(item => item.draw());

    // Static Floating Labels
    if (dt.showLabels) {
      const labels = [
        { x: -155, y: 48, z: -104, text: 'SCHOOL BUILDING', col: '#22d3ee' },
        { x: 118, y: 44, z: -74, text: 'SCHOOL ZONE 20', col: '#fbbf24' },
        { x: -32, y: 20, z: 62, text: `S1: ${state.sensor1}cm`, col: '#22d3ee' },
        { x: 32, y: 20, z: -62, text: `S2: ${state.sensor2}cm`, col: '#22d3ee' },
        { x: 0, y: 4, z: -96, text: state.crossingActive ? `CROSSING ${state.countdown}s` : 'WAITING AREA', col: state.crossingActive ? '#34d399' : '#94a3b8' }
      ];
      ctx.font = '700 10px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      labels.forEach(l => {
        const pt = project(l.x, l.y, l.z, w, h);
        ctx.fillStyle = l.col;
        ctx.fillText(l.text, pt.x, pt.y);
      });
      ctx.textAlign = 'left';
    }
  }

  function loop(now) {
    const dtSec = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;
    updatePhysics(dtSec);
    if (engine.state.currentPage === 'digital-twin') {
      renderTwin();
    }
    rafId = requestAnimationFrame(loop);
  }

  function attachCanvasControls() {
    const canvas = $('digitalTwinCanvas');
    if (!canvas) return;
    canvas.addEventListener('mousedown', e => {
      isDragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
    });
    global.addEventListener('mousemove', e => {
      if (!isDragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      engine.state.digitalTwin.cameraYaw += dx * 0.008;
      engine.state.digitalTwin.cameraPitch = Math.max(0.22, Math.min(1.35, engine.state.digitalTwin.cameraPitch + dy * 0.006));
    });
    global.addEventListener('mouseup', () => { isDragging = false; });
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      const z = engine.state.digitalTwin.cameraZoom + (e.deltaY < 0 ? 0.08 : -0.08);
      engine.state.digitalTwin.cameraZoom = Math.max(0.6, Math.min(1.8, z));
    }, { passive: false });
  }

  document.addEventListener('DOMContentLoaded', () => {
    attachCanvasControls();
    lastFrameTime = performance.now();
    rafId = requestAnimationFrame(loop);
  });

  global.SafeCrossTwin = {
    addVehicle: (type, lane) => addVehicle(type, lane),
    removeLastVehicle,
    updatePhysics,
    startMovement: () => { twinRunning = true; engine.startSimulation(); engine.notifyUI('twinRun'); },
    pauseMovement: () => { twinRunning = false; engine.notifyUI('twinRun'); },
    isRunning: () => twinRunning,
    resetScene,
    runScenario: runTwinScenario,
    setSpeedMultiplier: v => { engine.state.digitalTwin.simSpeedMultiplier = parseFloat(v) || 1; },
    setZoneLength: v => { engine.state.digitalTwin.zoneLengthCm = parseInt(v, 10) || 200; },
    setViewMode: m => { engine.state.digitalTwin.viewMode = m === '2D' ? '2D' : '3D'; engine.notifyUI('twinView'); },
    rotateCamera: deltaYaw => { engine.state.digitalTwin.cameraYaw += deltaYaw; },
    zoomCamera: delta => {
      engine.state.digitalTwin.cameraZoom = Math.max(0.6, Math.min(1.8, engine.state.digitalTwin.cameraZoom + delta));
    },
    resetCamera: () => {
      engine.state.digitalTwin.cameraYaw = -0.58;
      engine.state.digitalTwin.cameraPitch = 0.62;
      engine.state.digitalTwin.cameraZoom = 1.0;
    },
    toggleLayer: key => {
      engine.state.digitalTwin[key] = !engine.state.digitalTwin[key];
      engine.notifyUI('twinLayer');
    },
    toggleFullscreen: () => {
      const el = $('page-digital-twin');
      if (!el) return;
      if (!document.fullscreenElement) {
        if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    }
  };
})(window);
