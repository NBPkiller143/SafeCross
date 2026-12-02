/* ==========================================================================
   SAFECROSS 2.0 — UI Renderer, SVG Road Visualization & Analytics Charts
   ========================================================================== */

(function (global) {
  'use strict';

  const engine = global.SafeCrossEngine;
  const $ = id => document.getElementById(id);

  // Smooth numeric transition cache
  const tweenValues = {};
  const tweenFrames = {};

  function animateNumber(el, target, suffix) {
    if (!el) return;
    const key = el.id;
    const start = typeof tweenValues[key] === 'number' ? tweenValues[key] : target;
    if (start === target) {
      el.textContent = target + (suffix || '');
      return;
    }
    if (tweenFrames[key]) cancelAnimationFrame(tweenFrames[key]);
    const duration = 260;
    const startTime = performance.now();

    function step(now) {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(start + (target - start) * eased);
      tweenValues[key] = val;
      el.textContent = val + (suffix || '');
      if (p < 1) {
        tweenFrames[key] = requestAnimationFrame(step);
      } else {
        tweenValues[key] = target;
        delete tweenFrames[key];
      }
    }
    tweenFrames[key] = requestAnimationFrame(step);
  }

  // ========================================================================
  // 1. TOP-DOWN SVG ROAD VISUALIZATION (Shared component for multiple views)
  // ========================================================================
  function buildRoadSVG(state) {
    const s1Dist = state.sensor1Online ? state.sensor1 : 400;
    const s2Dist = state.sensor2Online ? state.sensor2 : 400;
    const s1Class = engine.classifyDistance(state.sensor1, state.sensor1Online);
    const s2Class = engine.classifyDistance(state.sensor2, state.sensor2Online);

    const colorFor = cls =>
      cls === 'DANGER' ? '#ef4444' : cls === 'WARNING' ? '#f59e0b' : cls === 'OFFLINE' ? '#64748b' : '#22d3ee';

    const s1Color = colorFor(s1Class);
    const s2Color = colorFor(s2Class);

    // Crossing center X = 460 in 920x300 viewBox
    // Zebra spans 415..505
    // West approach (Sensor 1): dist 400 -> x=30, dist 10 -> x=395
    // East approach (Sensor 2): dist 400 -> x=890, dist 10 -> x=525
    const dist = state.vehicleDist;
    const active = state.vehicleActive || dist < 395;
    let vehX = 40;
    let vehY = 164; // bottom lane (Eastbound -> right)
    let vehDir = 1; // 1 = moving right, -1 = moving left

    if (state.targetSensor === 1) {
      const t = Math.max(0, Math.min(1, (400 - dist) / 390));
      vehX = 24 + t * 320;
      vehY = 162;
      vehDir = 1;
    } else {
      const t = Math.max(0, Math.min(1, (400 - dist) / 390));
      vehX = 836 - t * 320;
      vehY = 104;
      vehDir = -1;
    }

    const vehClass = state.targetSensor === 1 ? s1Class : s2Class;
    const vehColor = vehClass === 'DANGER' ? '#ef4444' : vehClass === 'WARNING' ? '#f59e0b' : '#3b82f6';

    // Traffic light states
    const rOn = state.trafficLight === 'red';
    const yOn = state.trafficLight === 'yellow';
    const gOn = state.trafficLight === 'green';

    // Pedestrian positions (2 students)
    // Waiting on top sidewalk y=46; crossing down across y=85..215 when crossingActive
    const pedOffset = state.crossingActive ? (state.pedestrianProgress / 100) * 165 : 0;
    const ped1Y = 42 + pedOffset;
    const ped2Y = 48 + pedOffset * 0.92;

    // Danger zone width proportional to threshold (max 400cm -> 320px)
    const thresholdPx = Math.round((state.dangerThreshold / 400) * 280);

    return `
      <svg class="road-svg" viewBox="0 0 920 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Live School Zone Road Visualization">
        <defs>
          <linearGradient id="asphalt" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0d1424"/>
            <stop offset="50%" stop-color="#131c31"/>
            <stop offset="100%" stop-color="#0c1220"/>
          </linearGradient>
          <linearGradient id="coneWest" x1="1" y1="0.5" x2="0" y2="0.5">
            <stop offset="0%" stop-color="${s1Color}" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="${s1Color}" stop-opacity="0.02"/>
          </linearGradient>
          <linearGradient id="coneEast" x1="0" y1="0.5" x2="1" y2="0.5">
            <stop offset="0%" stop-color="${s2Color}" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="${s2Color}" stop-opacity="0.02"/>
          </linearGradient>
        </defs>

        <!-- Surroundings / Sidewalks -->
        <rect x="0" y="0" width="920" height="300" fill="#070c18"/>
        <rect x="0" y="18" width="920" height="58" fill="#0b1324" stroke="rgba(148,163,184,0.1)" stroke-width="1"/>
        <rect x="0" y="224" width="920" height="58" fill="#0b1324" stroke="rgba(148,163,184,0.1)" stroke-width="1"/>

        <!-- School Campus Building Marker (Top Left) -->
        <rect x="26" y="24" width="168" height="44" rx="6" fill="rgba(34,211,238,0.06)" stroke="rgba(34,211,238,0.22)"/>
        <text x="40" y="43" fill="#22d3ee" font-size="10" font-weight="700" font-family="Inter, sans-serif" letter-spacing="1">SCHOOL CAMPUS GATE</text>
        <text x="40" y="58" fill="#94a3b8" font-size="10" font-family="JetBrains Mono, monospace">${escapeXml(engine.settings.schoolName.slice(0, 22))}</text>

        <!-- School Zone Sign (Top Right) -->
        <g transform="translate(720, 26)">
          <rect x="0" y="0" width="174" height="40" rx="6" fill="rgba(245,158,11,0.12)" stroke="#f59e0b" stroke-width="1.2"/>
          <polygon points="20,9 30,29 10,29" fill="#f59e0b"/>
          <text x="20" y="26" text-anchor="middle" fill="#090e1c" font-size="11" font-weight="800">!</text>
          <text x="42" y="19" fill="#fbbf24" font-size="10.5" font-weight="700" letter-spacing="0.8">SCHOOL ZONE</text>
          <text x="42" y="32" fill="#cbd5e1" font-size="9.5" font-family="JetBrains Mono, monospace">SPEED LIMIT 20 KM/H</text>
        </g>

        <!-- Road Surface -->
        <rect x="0" y="76" width="920" height="148" fill="url(#asphalt)"/>
        <line x1="0" y1="76" x2="920" y2="76" stroke="rgba(148,163,184,0.28)" stroke-width="2"/>
        <line x1="0" y1="224" x2="920" y2="224" stroke="rgba(148,163,184,0.28)" stroke-width="2"/>

        <!-- Center Lane Divider -->
        <line x1="0" y1="150" x2="404" y2="150" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="18 14" opacity="0.55"/>
        <line x1="516" y1="150" x2="920" y2="150" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="18 14" opacity="0.55"/>

        <!-- Approach Direction Arrows -->
        <g opacity="0.32" fill="#94a3b8">
          <path d="M90 186 L128 186 L128 180 L142 190 L128 200 L128 194 L90 194 Z"/>
          <path d="M235 186 L273 186 L273 180 L287 190 L273 200 L273 194 L235 194 Z"/>
          <path d="M830 110 L792 110 L792 104 L778 114 L792 124 L792 118 L830 118 Z"/>
          <path d="M685 110 L647 110 L647 104 L633 114 L647 124 L647 118 L685 118 Z"/>
        </g>

        <!-- Stop Lines -->
        <rect x="404" y="154" width="5" height="66" fill="rgba(241,245,249,0.5)"/>
        <rect x="511" y="80" width="5" height="66" fill="rgba(241,245,249,0.5)"/>

        <!-- Danger Threshold Zone Highlights -->
        <rect x="${414 - thresholdPx}" y="152" width="${thresholdPx}" height="70" fill="rgba(239,68,68,0.06)" stroke="rgba(239,68,68,0.25)" stroke-dasharray="4 4"/>
        <rect x="506" y="78" width="${thresholdPx}" height="70" fill="rgba(239,68,68,0.06)" stroke="rgba(239,68,68,0.25)" stroke-dasharray="4 4"/>

        <!-- Ultrasonic Detection Cones -->
        <polygon points="402,188 ${Math.max(40, 402 - 280)},152 ${Math.max(40, 402 - 280)},222" fill="url(#coneWest)"/>
        <polygon points="518,113 ${Math.min(880, 518 + 280)},78 ${Math.min(880, 518 + 280)},148" fill="url(#coneEast)"/>

        <!-- Zebra Pedestrian Crossing -->
        <g id="zebraStripes">
          ${[84, 102, 120, 138, 156, 174, 192, 210].map(y =>
            `<rect x="422" y="${y}" width="76" height="10" rx="2" fill="${state.dangerActive ? 'rgba(239,68,68,0.78)' : state.crossingActive ? 'rgba(34,211,238,0.85)' : 'rgba(226,232,240,0.68)'}"/>`
          ).join('')}
        </g>

        <!-- Sensor 1 Pod (West) -->
        <g transform="translate(388, 228)">
          <rect x="0" y="0" width="128" height="44" rx="6" fill="#0f172a" stroke="${s1Color}" stroke-width="1.2"/>
          <circle cx="14" cy="14" r="4" fill="${s1Color}"/>
          <text x="24" y="17" fill="#e2e8f0" font-size="9.5" font-weight="700">SENSOR 01 (WEST)</text>
          <text x="12" y="34" fill="${s1Color}" font-size="11" font-weight="700" font-family="JetBrains Mono, monospace">${state.sensor1Online ? s1Dist + ' cm · ' + s1Class : 'OFFLINE'}</text>
        </g>

        <!-- Sensor 2 Pod (East) -->
        <g transform="translate(520, 28)">
          <rect x="0" y="0" width="128" height="44" rx="6" fill="#0f172a" stroke="${s2Color}" stroke-width="1.2"/>
          <circle cx="14" cy="14" r="4" fill="${s2Color}"/>
          <text x="24" y="17" fill="#e2e8f0" font-size="9.5" font-weight="700">SENSOR 02 (EAST)</text>
          <text x="12" y="34" fill="${s2Color}" font-size="11" font-weight="700" font-family="JetBrains Mono, monospace">${state.sensor2Online ? s2Dist + ' cm · ' + s2Class : 'OFFLINE'}</text>
        </g>

        <!-- Roadside Traffic Signal Mast -->
        <g transform="translate(370, 24)">
          <rect x="0" y="0" width="84" height="44" rx="7" fill="#0b1120" stroke="rgba(148,163,184,0.28)"/>
          <circle cx="19" cy="22" r="8" fill="#dc2626" opacity="${rOn ? '1' : '0.18'}"/>
          <circle cx="42" cy="22" r="8" fill="#d97706" opacity="${yOn ? '1' : '0.18'}"/>
          <circle cx="65" cy="22" r="8" fill="#10b981" opacity="${gOn ? '1' : '0.18'}"/>
        </g>

        <!-- Pedestrians -->
        <g>
          <circle cx="446" cy="${ped1Y}" r="7.5" fill="${state.dangerActive ? '#f87171' : '#38bdf8'}" stroke="#0f172a" stroke-width="2"/>
          <circle cx="472" cy="${ped2Y}" r="7" fill="${state.dangerActive ? '#f87171' : '#22d3ee'}" stroke="#0f172a" stroke-width="2"/>
          ${state.crossingActive
            ? `<rect x="424" y="${ped1Y - 22}" width="72" height="16" rx="4" fill="${state.dangerActive ? '#991b1b' : '#0c4a6e'}" stroke="${state.dangerActive ? '#ef4444' : '#22d3ee'}"/>
               <text x="460" y="${ped1Y - 11}" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="700">${state.dangerActive ? 'HOLD / DANGER' : 'CROSSING ' + state.countdown + 's'}</text>`
            : `<text x="460" y="64" text-anchor="middle" fill="#94a3b8" font-size="8.5" font-weight="600">WAITING ZONE</text>`
          }
        </g>

        <!-- Active Vehicle -->
        ${active ? `
          <g transform="translate(${vehX}, ${vehY})">
            <rect x="0" y="0" width="60" height="30" rx="7" fill="${vehColor}" stroke="#f8fafc" stroke-opacity="0.35" stroke-width="1.2"/>
            <!-- Windshield -->
            <rect x="${vehDir === 1 ? 36 : 10}" y="4" width="14" height="22" rx="3" fill="#0f172a" opacity="0.8"/>
            <!-- Headlights -->
            <circle cx="${vehDir === 1 ? 58 : 2}" cy="7" r="2.5" fill="#fef08a"/>
            <circle cx="${vehDir === 1 ? 58 : 2}" cy="23" r="2.5" fill="#fef08a"/>
            <!-- Telemetry tag -->
            <rect x="2" y="-19" width="56" height="15" rx="4" fill="#090e1c" stroke="${vehColor}"/>
            <text x="30" y="-9" text-anchor="middle" fill="#f8fafc" font-size="8.5" font-weight="700" font-family="JetBrains Mono, monospace">${dist} cm</text>
          </g>
        ` : ''}

        <!-- Danger Threshold Annotation -->
        <text x="16" y="294" fill="#64748b" font-size="9.5" font-family="JetBrains Mono, monospace">DANGER ZONE THRESHOLD: ${state.dangerThreshold} CM · MODE: ${engine.hardware.mode}</text>
      </svg>
    `;
  }

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeHtml(str) {
    return escapeXml(str);
  }

  // ========================================================================
  // 2. ANALYTICS CANVAS CHARTS (Pure Canvas, HiDPI, No Dependencies)
  // ========================================================================
  function setupCanvas(canvas) {
    if (!canvas) return null;
    const rect = canvas.parentElement.getBoundingClientRect();
    const w = Math.max(260, Math.floor(rect.width));
    const h = Math.max(180, Math.floor(rect.height));
    const dpr = Math.min(2, global.devicePixelRatio || 1);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function getAnalyticsDataset(state) {
    const hasRealData = state.totalRequests > 0 || state.sensorDetections > 0;
    if (state.showSampleAnalyticsPreview && !hasRealData) {
      return {
        isDemo: true,
        labels: engine.sampleDemoAnalytics.hourlyLabels,
        requests: engine.sampleDemoAnalytics.hourlyRequests,
        safe: engine.sampleDemoAnalytics.safeCount,
        danger: engine.sampleDemoAnalytics.dangerCount,
        s1: engine.sampleDemoAnalytics.s1Detections,
        s2: engine.sampleDemoAnalytics.s2Detections,
        dailyLabels: engine.sampleDemoAnalytics.dailyLabels,
        dailyValues: engine.sampleDemoAnalytics.dailyActivity,
        avgDist: engine.sampleDemoAnalytics.avgDistance
      };
    }

    // Build real timeline buckets from actual requestTimestamps
    const now = Date.now();
    const tf = state.analyticsTimeframe;
    let labels = [];
    let buckets = [];

    if (tf === 'today') {
      labels = ['T-5h', 'T-4h', 'T-3h', 'T-2h', 'T-1h', 'Now'];
      buckets = [0, 0, 0, 0, 0, 0];
      state.requestTimestamps.forEach(ts => {
        const diffHrs = (now - new Date(ts).getTime()) / 3600000;
        if (diffHrs <= 6) {
          const idx = Math.max(0, Math.min(5, 5 - Math.floor(diffHrs)));
          buckets[idx]++;
        }
      });
    } else if (tf === '7d') {
      labels = ['D-6', 'D-5', 'D-4', 'D-3', 'D-2', 'D-1', 'Today'];
      buckets = [0, 0, 0, 0, 0, 0, 0];
      state.requestTimestamps.forEach(ts => {
        const diffDays = (now - new Date(ts).getTime()) / 86400000;
        if (diffDays <= 7) {
          const idx = Math.max(0, Math.min(6, 6 - Math.floor(diffDays)));
          buckets[idx]++;
        }
      });
    } else if (tf === 'custom') {
      const todayIso = new Date().toISOString().slice(0, 10);
      const rawStart = state.analyticsStartDate || todayIso;
      const rawEnd = state.analyticsEndDate || todayIso;
      const tA = new Date(rawStart + 'T00:00:00').getTime();
      const tB = new Date(rawEnd + 'T23:59:59.999').getTime();
      const startMs = Math.min(tA, tB);
      const endMs = Math.max(tA, tB);
      const totalSpanMs = Math.max(86400000, endMs - startMs);
      const dayCount = Math.max(1, Math.min(10, Math.ceil(totalSpanMs / 86400000)));
      const bucketMs = totalSpanMs / dayCount;

      labels = [];
      buckets = [];
      for (let i = 0; i < dayCount; i++) {
        const d = new Date(startMs + i * bucketMs);
        labels.push(d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }));
        buckets.push(0);
      }

      state.requestTimestamps.forEach(ts => {
        const ms = new Date(ts).getTime();
        if (ms >= startMs && ms <= endMs) {
          const idx = Math.max(0, Math.min(dayCount - 1, Math.floor((ms - startMs) / bucketMs)));
          buckets[idx]++;
        }
      });

      // Filter timestamped distanceSamples when available; retain numeric fallback cleanly
      const logs = Array.isArray(state.distanceSampleLogs) ? state.distanceSampleLogs : [];
      const filteredSamples = logs.length
        ? logs.filter(s => {
            const ms = new Date(s.timestamp).getTime();
            return ms >= startMs && ms <= endMs;
          }).map(s => s.value)
        : state.distanceSamples;

      const customAvg = filteredSamples.length
        ? Math.round(filteredSamples.reduce((a, b) => a + b, 0) / filteredSamples.length)
        : 0;

      return {
        isDemo: false,
        labels,
        requests: buckets,
        safe: state.safeCrossings,
        danger: state.totalDanger,
        s1: state.s1Detections,
        s2: state.s2Detections,
        dailyLabels: labels,
        dailyValues: buckets,
        avgDist: customAvg
      };
    } else {
      labels = ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'];
      buckets = [0, 0, 0, 0];
      state.requestTimestamps.forEach(ts => {
        const diffDays = (now - new Date(ts).getTime()) / 86400000;
        if (diffDays <= 30) {
          const idx = Math.max(0, Math.min(3, 3 - Math.floor(diffDays / 7.5)));
          buckets[idx]++;
        }
      });
    }

    const avgDist = state.distanceSamples.length
      ? Math.round(state.distanceSamples.reduce((a, b) => a + b, 0) / state.distanceSamples.length)
      : 0;

    return {
      isDemo: false,
      labels,
      requests: buckets,
      safe: state.safeCrossings,
      danger: state.totalDanger,
      s1: state.s1Detections,
      s2: state.s2Detections,
      dailyLabels: labels,
      dailyValues: buckets,
      avgDist
    };
  }

  function drawLineChart(canvas, labels, values, color) {
    const box = setupCanvas(canvas);
    if (!box) return;
    const { ctx, w, h } = box;
    const pad = { top: 16, right: 16, bottom: 28, left: 34 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;
    const maxVal = Math.max(4, ...values);

    // Grid lines
    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    ctx.font = '11px JetBrains Mono, monospace';
    ctx.fillStyle = '#64748b';
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (ch / 4) * i;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      const val = Math.round(maxVal - (maxVal / 4) * i);
      ctx.fillText(String(val), 4, y + 4);
    }

    const stepX = labels.length > 1 ? cw / (labels.length - 1) : cw;
    const pts = values.map((v, i) => ({
      x: pad.left + i * stepX,
      y: pad.top + ch - (v / maxVal) * ch
    }));

    // Fill area
    const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + ch);
    grad.addColorStop(0, 'rgba(34,211,238,0.28)');
    grad.addColorStop(1, 'rgba(34,211,238,0.0)');
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.lineTo(pts[pts.length - 1].x, pad.top + ch);
    ctx.lineTo(pts[0].x, pad.top + ch);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Line
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = color || '#22d3ee';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Points & X labels
    pts.forEach((p, i) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#090e1c';
      ctx.fill();
      ctx.strokeStyle = color || '#22d3ee';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'center';
      ctx.fillText(labels[i], p.x, h - 8);
    });
    ctx.textAlign = 'left';
  }

  function drawBarChart(canvas, labels, values, colors) {
    const box = setupCanvas(canvas);
    if (!box) return;
    const { ctx, w, h } = box;
    const pad = { top: 18, right: 16, bottom: 28, left: 34 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;
    const maxVal = Math.max(4, ...values);

    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.font = '11px JetBrains Mono, monospace';
    ctx.fillStyle = '#64748b';
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (ch / 4) * i;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillText(String(Math.round(maxVal - (maxVal / 4) * i)), 4, y + 4);
    }

    const slot = cw / labels.length;
    const barW = Math.min(44, slot * 0.54);

    values.forEach((v, i) => {
      const barH = (v / maxVal) * ch;
      const x = pad.left + i * slot + (slot - barW) / 2;
      const y = pad.top + ch - barH;
      ctx.fillStyle = Array.isArray(colors) ? colors[i % colors.length] : (colors || '#3b82f6');
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y, barW, barH, [5, 5, 0, 0]) : ctx.rect(x, y, barW, barH);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'center';
      ctx.fillText(String(v), x + barW / 2, Math.max(12, y - 5));
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(labels[i], x + barW / 2, h - 8);
    });
    ctx.textAlign = 'left';
  }

  function drawDonutChart(canvas, safeCount, dangerCount) {
    const box = setupCanvas(canvas);
    if (!box) return;
    const { ctx, w, h } = box;
    const total = safeCount + dangerCount;
    const cx = w * 0.36;
    const cy = h * 0.5;
    const r = Math.min(w * 0.28, h * 0.36);

    if (total === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148,163,184,0.2)';
      ctx.lineWidth = 18;
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('No events yet', cx, cy + 4);
      ctx.textAlign = 'left';
    } else {
      const safeAngle = (safeCount / total) * Math.PI * 2;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + safeAngle);
      ctx.strokeStyle = '#10b981';
      ctx.stroke();

      if (dangerCount > 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, -Math.PI / 2 + safeAngle, -Math.PI / 2 + Math.PI * 2);
        ctx.strokeStyle = '#ef4444';
        ctx.stroke();
      }

      ctx.fillStyle = '#f1f5f9';
      ctx.font = '700 18px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(total), cx, cy + 4);
      ctx.font = '10px Inter, sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('EVENTS', cx, cy + 18);
      ctx.textAlign = 'left';
    }

    // Legend on right
    const lx = w * 0.64;
    ctx.fillStyle = '#10b981';
    ctx.fillRect(lx, cy - 22, 10, 10);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '12px Inter, sans-serif';
    ctx.fillText('Safe: ' + safeCount, lx + 16, cy - 13);

    ctx.fillStyle = '#ef4444';
    ctx.fillRect(lx, cy + 8, 10, 10);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('Danger: ' + dangerCount, lx + 16, cy + 17);
  }

  // ========================================================================
  // 3. MAIN RENDER PIPELINE
  // ========================================================================
  function render(state, settings, hardware) {
    // 1. Body classes & Branding
    document.body.classList.toggle('no-grid', !settings.showRoadGrid);
    document.body.classList.toggle('compact-mode', settings.compactDensity);
    if ($('brandTitleText')) $('brandTitleText').textContent = settings.systemName || 'SafeCross 2.0';
    if ($('brandSchoolText')) $('brandSchoolText').textContent = settings.schoolName + ' · Smart Road Safety Command Center';

    // 2. Top Status Bar
    const opBadge = $('sbOperatingMode');
    if (opBadge) {
      const label = engine.getTrafficStatusLabel();
      opBadge.textContent = label;
      opBadge.className = 'mode-pill ' + (
        state.dangerActive ? 'op-danger' :
        state.crossingActive ? 'op-crossing' :
        !state.simRunning ? 'op-paused' : 'op-normal'
      );
    }

    const hwBadge = $('sbHardwareBadge');
    if (hwBadge) {
      if (hardware.mode === 'HARDWARE') {
        hwBadge.textContent = hardware.controllerConnected ? 'HARDWARE MODE · CONNECTED' : 'HARDWARE MODE · DISCONNECTED';
        hwBadge.className = 'mode-pill ' + (hardware.controllerConnected ? 'hw' : 'op-danger');
      } else {
        hwBadge.textContent = 'SIMULATION MODE';
        hwBadge.className = 'mode-pill sim';
      }
    }

    const sbDot = $('sbSystemDot');
    const sbSysText = $('sbSystemText');
    if (sbDot && sbSysText) {
      if (!state.controllerOnline) {
        sbDot.className = 'live-dot danger';
        sbSysText.textContent = 'Controller Offline';
      } else if (state.dangerActive) {
        sbDot.className = 'live-dot danger';
        sbSysText.textContent = 'Critical Alert Active';
      } else if (!state.simRunning) {
        sbDot.className = 'live-dot warn';
        sbSysText.textContent = 'Simulation Paused';
      } else {
        sbDot.className = 'live-dot';
        sbSysText.textContent = 'System Online';
      }
    }

    const unackCount = state.alerts.filter(a => !a.acknowledged).length;
    if ($('sbNotifCount')) {
      $('sbNotifCount').textContent = unackCount;
      $('sbNotifCount').className = 'notif-badge ' + (unackCount === 0 ? 'zero' : '');
    }

    // 3. Presentation HUD
    const presHud = $('presentationHud');
    if (presHud) {
      presHud.classList.toggle('active', state.presentationMode);
      if (state.presentationMode) {
        $('presStepTitle').textContent = 'SMART SCHOOL-ZONE AI SAFETY DEMONSTRATION · Step ' + state.presentationStep + ' of 16';
        $('presStepCaption').textContent = state.presentationCaption;
        $('presProgressFill').style.width = Math.round((state.presentationStep / 16) * 100) + '%';
        if ($('btnPresPause')) {
          $('btnPresPause').textContent = state.presentationPaused ? 'Resume Demo' : 'Pause Demo';
        }
      }
    }

    // 4. Main KPI Cards (Smooth numeric transitions)
    animateNumber($('kpiRequests'), state.totalRequests);
    animateNumber($('kpiSafe'), state.safeCrossings);
    animateNumber($('kpiDanger'), state.totalDanger);
    animateNumber($('kpiAvail'), engine.getSensorAvailabilityPct(), '%');
    if ($('kpiTraffic')) {
      const tLabel = engine.getTrafficStatusLabel();
      $('kpiTraffic').textContent = tLabel;
      $('kpiTraffic').style.color =
        state.dangerActive ? 'var(--red-bright)' :
        state.crossingActive ? 'var(--amber-bright)' :
        state.trafficLight === 'yellow' ? 'var(--amber-bright)' : 'var(--green-bright)';
    }

    // 5. Road Visualization (Render into visible/mounted road containers)
    const roadMarkup = buildRoadSVG(state);
    ['roadContainerShowcase', 'roadContainerWorkflow', 'roadContainerCommand', 'roadContainerMonitor', 'roadContainerSim'].forEach(id => {
      const el = $(id);
      if (el) el.innerHTML = roadMarkup;
    });
    if ($('showcaseVisionSummary')) {
      const v = state.vision;
      $('showcaseVisionSummary').textContent = v.detections.length
        ? `${v.counts.totalVehicles} vehicle(s) · ${v.counts.person} pedestrian(s)`
        : (v.modelAvailable ? 'YOLO Ready' : 'Simulation Demo Ready');
    }
    if ($('showcaseTwinSummary')) {
      $('showcaseTwinSummary').textContent = `${state.digitalTwin.viewMode} · ${state.trafficLight.toUpperCase()} · S1 ${state.sensor1}cm`;
    }

    // Live Road Telemetry Sidebar
    const tCondition = $('roadTelemetryCondition');
    if (tCondition) {
      tCondition.textContent = engine.getTrafficStatusLabel();
      tCondition.className = 'badge ' + (state.dangerActive ? 'badge-red' : state.crossingActive ? 'badge-amber' : 'badge-green');
    }
    if ($('roadTelemetryDist')) $('roadTelemetryDist').textContent = state.vehicleActive ? state.vehicleDist + ' cm' : 'Clear (>350 cm)';
    if ($('roadTelemetryS1')) $('roadTelemetryS1').textContent = state.sensor1Online ? state.sensor1 + ' cm' : 'OFFLINE';
    if ($('roadTelemetryS2')) $('roadTelemetryS2').textContent = state.sensor2Online ? state.sensor2 + ' cm' : 'OFFLINE';
    if ($('roadTelemetryCrossing')) $('roadTelemetryCrossing').textContent = state.crossingActive ? 'ACTIVE (' + state.countdown + 's)' : 'Inactive';
    if ($('roadTelemetryAlert')) {
      $('roadTelemetryAlert').textContent = state.dangerActive ? 'CRITICAL BREACH' : 'None';
      $('roadTelemetryAlert').className = 'badge ' + (state.dangerActive ? 'badge-red' : 'badge-muted');
    }

    // 6. Traffic Control Panel
    const lampR = $('lampRed'), lampY = $('lampYellow'), lampG = $('lampGreen');
    if (lampR && lampY && lampG) {
      lampR.className = 'signal-lamp red' + (state.trafficLight === 'red' ? ' on' : '') + (state.flashingRed ? ' flash' : '');
      lampY.className = 'signal-lamp yellow' + (state.trafficLight === 'yellow' ? ' on' : '');
      lampG.className = 'signal-lamp green' + (state.trafficLight === 'green' ? ' on' : '');
    }
    if ($('signalStateBadge')) {
      $('signalStateBadge').textContent = state.flashingRed ? 'DANGER (FLASHING RED)' : state.trafficLight.toUpperCase();
      $('signalStateBadge').className = 'badge ' + (state.trafficLight === 'red' ? 'badge-red' : state.trafficLight === 'yellow' ? 'badge-amber' : 'badge-green');
    }
    if ($('pedReqStatusText')) $('pedReqStatusText').textContent = state.crossingActive ? 'Crossing Active' : 'Standby';
    if ($('buzzerStateText')) {
      $('buzzerStateText').textContent = state.buzzerMode === 'DANGER' ? 'FAST ALERT (GPIO 23)' : state.buzzerMode === 'CROSSING' ? 'ACTIVE (GPIO 23)' : 'OFF';
      $('buzzerStateText').style.color = state.buzzer ? (state.buzzerMode === 'DANGER' ? 'var(--red-bright)' : 'var(--amber-bright)') : 'var(--text-secondary)';
    }

    // Countdown Ring
    const ring = $('countdownProgress');
    const cText = $('countdownNumber');
    if (ring && cText) {
      const circ = 2 * Math.PI * 24; // r=24 -> 150.8
      const ratio = state.crossingActive ? Math.max(0, state.countdown) / Math.max(1, state.crossingDuration) : 1;
      ring.style.strokeDasharray = circ.toFixed(1);
      ring.style.strokeDashoffset = (circ * (1 - ratio)).toFixed(1);
      ring.style.stroke = state.dangerActive ? '#ef4444' : state.crossingActive ? '#f59e0b' : '#22d3ee';
      cText.textContent = state.crossingActive ? state.countdown + 's' : state.crossingDuration + 's';
    }

    const crossBtn = $('btnRequestCrossing');
    if (crossBtn) {
      crossBtn.disabled = state.crossingActive;
      crossBtn.textContent = state.crossingActive ? 'Crossing In Progress (' + state.countdown + 's)' : 'Request Pedestrian Crossing';
      crossBtn.className = 'btn btn-cross-main ' + (state.crossingActive ? 'btn-danger' : 'btn-primary');
    }

    // 7. Ultrasonic Sensor Cards (Command Center & Live Monitoring)
    renderSensorCard(1, state.sensor1, state.sensor1Online, state.dangerThreshold, hardware.mode);
    renderSensorCard(2, state.sensor2, state.sensor2Online, state.dangerThreshold, hardware.mode);

    // 8. Simulation Controls sync
    ['simPauseBtn', 'simPauseBtn2'].forEach(id => {
      const b = $(id);
      if (b) {
        b.textContent = state.simRunning ? 'Pause Simulation' : 'Start Simulation';
        b.className = 'btn ' + (state.simRunning ? 'btn-amber' : 'btn-green');
      }
    });
    if ($('simDistSlider')) $('simDistSlider').value = state.vehicleDist;
    if ($('simDistReadout')) $('simDistReadout').textContent = state.vehicleDist + ' cm';
    if ($('simThresholdSlider')) $('simThresholdSlider').value = state.dangerThreshold;
    if ($('simThresholdReadout')) $('simThresholdReadout').textContent = state.dangerThreshold + ' cm';
    if ($('cmdThresholdSlider')) $('cmdThresholdSlider').value = state.dangerThreshold;
    if ($('cmdThresholdReadout')) $('cmdThresholdReadout').textContent = state.dangerThreshold + ' cm';
    if ($('simDurationInput')) $('simDurationInput').value = state.crossingDuration;
    if ($('simSpeedSelect')) $('simSpeedSelect').value = String(state.vehicleSpeed);
    if ($('btnSensor1Target')) $('btnSensor1Target').className = 'btn btn-sm ' + (state.targetSensor === 1 ? 'active-toggle' : '');
    if ($('btnSensor2Target')) $('btnSensor2Target').className = 'btn btn-sm ' + (state.targetSensor === 2 ? 'active-toggle' : '');

    // 9. Critical Floating Toast
    const toast = $('criticalToast');
    if (toast) {
      toast.classList.toggle('show', state.dangerActive);
      if (state.dangerActive) {
        $('criticalToastDesc').textContent = 'Vehicle at ' + (state.dangerDistance || state.vehicleDist) + ' cm on Sensor 0' + (state.dangerSensor || state.targetSensor) + ' during active pedestrian crossing.';
      }
    }

    // 10. Alert Centre & Notification Drawer
    renderAlerts(state);

    // 11. Incidents Page
    renderIncidents(state);

    // 12. Hardware Page & Hardware Test Page
    renderHardware(state, hardware, settings);
    renderHardwareTest(state, hardware, settings);

    // 13. Analytics Page (render charts when active)
    if (state.currentPage === 'analytics') {
      renderAnalytics(state);
    }

    // 14. AI Vision Center, Rule-Based Risk Analysis & Digital Twin Telemetry
    renderVisionCenter(state);
    renderRiskPanels(state);
    renderDigitalTwinPanels(state);
  }

  function renderRiskPanels(state) {
    const r = state.risk;
    const badgeCls = r.category === 'CRITICAL' ? 'badge-red' : r.category === 'WARNING' ? 'badge-amber' : 'badge-green';

    ['cmd', 'vis', 'twin'].forEach(p => {
      const box = $(p + 'RiskBox');
      const badge = $(p + 'RiskBadge');
      const trig = $(p + 'RiskTrigger');
      const src = $(p + 'RiskSource');
      const sens = $(p + 'RiskSensor');
      const exp = $(p + 'RiskExplain');
      const prov = $(p + 'RiskProvenance');
      const ts = $(p + 'RiskTime');

      if (box) box.className = 'risk-card-box risk-' + r.category;
      if (badge) { badge.textContent = r.category; badge.className = 'badge ' + badgeCls; }
      if (trig) trig.textContent = r.trigger;
      if (src) src.textContent = r.source;
      if (sens) sens.textContent = r.sensorReading;
      if (exp) exp.textContent = r.explanation;
      if (prov) prov.textContent = r.provenance;
      if (ts) ts.textContent = r.timestamp;
    });
  }

  function renderVisionCenter(state) {
    const v = state.vision;
    if ($('visEngineBadge')) {
      $('visEngineBadge').textContent = v.modelAvailable
        ? 'YOLO READY (' + v.modelName + ')'
        : (v.backendOnline
          ? (v.opencvAvailable ? 'OPENCV READY · NO MODEL' : 'CLOUD SIM MODE · NO OPENCV')
          : 'LOCAL SIMULATION');
      $('visEngineBadge').className = 'badge ' + (v.modelAvailable ? 'badge-green' : 'badge-amber');
    }
    if ($('visCameraStatus')) $('visCameraStatus').textContent = v.cameraStatus;
    if ($('visModeBadge')) {
      const isLiveAi = v.mode === 'LIVE_CAMERA' && v.cameraActive && v.modelAvailable;
      $('visModeBadge').textContent = isLiveAi ? 'LIVE AI CAMERA' : v.cameraActive ? 'LIVE PREVIEW (NO MODEL)' : 'SIMULATION MODE';
      $('visModeBadge').className = 'badge ' + (isLiveAi ? 'badge-green' : 'badge-cyan');
    }
    if ($('visProcStatus')) $('visProcStatus').textContent = v.processingStatus + (v.processingMs ? ' (' + v.processingMs + ' ms)' : '');
    if ($('visModelNote')) $('visModelNote').textContent = v.modelAvailable ? 'Active Model: ' + v.modelName : v.modelError;

    // Detection counts
    if ($('visCountVehicles')) $('visCountVehicles').textContent = v.counts.totalVehicles;
    if ($('visCountCars')) $('visCountCars').textContent = v.counts.car;
    if ($('visCountMoto')) $('visCountMoto').textContent = v.counts.motorcycle;
    if ($('visCountBus')) $('visCountBus').textContent = v.counts.bus;
    if ($('visCountPed')) $('visCountPed').textContent = v.counts.person;
    if ($('visCountCurrent')) $('visCountCurrent').textContent = v.counts.currentObjects;

    // Zone occupancy
    if ($('visZoneVehicle')) {
      $('visZoneVehicle').textContent = v.zoneOccupancy.vehiclePresent ? 'PRESENT IN ZONE' : 'Clear';
      $('visZoneVehicle').className = 'badge ' + (v.zoneOccupancy.vehiclePresent ? 'badge-amber' : 'badge-muted');
    }
    if ($('visZonePed')) {
      $('visZonePed').textContent = v.zoneOccupancy.pedestrianPresent ? 'PRESENT IN ZONE' : 'Clear';
      $('visZonePed').className = 'badge ' + (v.zoneOccupancy.pedestrianPresent ? 'badge-cyan' : 'badge-muted');
    }
    if ($('visZoneCount')) $('visZoneCount').textContent = v.zoneOccupancy.occupiedCount + ' object(s)';

    // Recent detection events table
    const tbody = $('visEventsBody');
    if (tbody) {
      tbody.innerHTML = v.detections.length
        ? v.detections.map(d => `
            <tr>
              <td class="mono">${escapeHtml(d.timestamp)}</td>
              <td><strong>${escapeHtml(d.class.toUpperCase())}</strong></td>
              <td class="mono">${Math.round(d.confidence * 100)}%</td>
              <td><span class="badge ${d.inZone ? 'badge-amber' : 'badge-muted'}">${d.inZone ? 'Inside Zone' : 'Outside'}</span></td>
              <td><span class="badge ${d.source === 'LIVE_AI' ? 'badge-green' : 'badge-cyan'}">${d.source === 'LIVE_AI' ? 'LIVE AI' : 'SIMULATED DEMO'}</span></td>
            </tr>
          `).join('')
        : '<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:16px">No detections active. Start Live Camera or AI Vision Simulation Mode.</td></tr>';
    }

    const histEl = $('visHistoryList');
    if (histEl) {
      histEl.innerHTML = v.history.length
        ? v.history.slice(0, 10).map(h => `
            <div class="telemetry-row" style="padding:6px 10px">
              <span class="mono" style="font-size:0.72rem;color:var(--text-muted)">${escapeHtml(h.time)} · ${escapeHtml(h.source)}</span>
              <strong style="font-size:0.76rem">${escapeHtml(h.summary)} (${escapeHtml(h.confidence)})</strong>
            </div>
          `).join('')
        : '<div style="color:var(--text-muted);font-size:0.78rem">No detection history yet.</div>';
    }
  }

  function renderDigitalTwinPanels(state) {
    const dt = state.digitalTwin;
    if ($('twinViewModeBadge')) $('twinViewModeBadge').textContent = dt.viewMode + ' VIEW';
    if ($('twinSignalText')) {
      $('twinSignalText').textContent = state.flashingRed ? 'FLASHING RED (DANGER)' : state.trafficLight.toUpperCase();
      $('twinSignalText').className = 'badge ' + (state.trafficLight === 'red' ? 'badge-red' : state.trafficLight === 'yellow' ? 'badge-amber' : 'badge-green');
    }
    if ($('twinS1Text')) $('twinS1Text').textContent = state.sensor1Online ? state.sensor1 + ' cm' : 'OFFLINE';
    if ($('twinS2Text')) $('twinS2Text').textContent = state.sensor2Online ? state.sensor2 + ' cm' : 'OFFLINE';
    if ($('twinPedText')) $('twinPedText').textContent = state.crossingActive ? `Crossing (${state.countdown}s)` : 'Waiting on Sidewalk';
    if ($('twinVehCount')) $('twinVehCount').textContent = dt.vehicles.length + ' active';
    if ($('twinZoneLenVal')) $('twinZoneLenVal').textContent = dt.zoneLengthCm + ' cm';

    if ($('twinVehList')) {
      $('twinVehList').innerHTML = dt.vehicles.length
        ? dt.vehicles.map(v => `
            <div class="telemetry-row" style="padding:6px 10px">
              <span><strong>${escapeHtml(v.id)}</strong> (${escapeHtml(v.type)})</span>
              <span class="mono" style="font-size:0.75rem">L${v.lane} · ${v.distCm} cm · ${escapeHtml(v.status)}</span>
            </div>
          `).join('')
        : '<div style="color:var(--text-muted);font-size:0.76rem">No vehicles added yet. Click Add Vehicle or choose a scenario.</div>';
    }

    if ($('twinTimelineList')) {
      $('twinTimelineList').innerHTML = dt.timeline.length
        ? dt.timeline.slice(0, 12).map(t => `
            <div class="telemetry-row" style="padding:6px 10px">
              <span class="mono" style="font-size:0.72rem;color:var(--text-muted)">${escapeHtml(t.time)}</span>
              <span style="font-size:0.76rem">${escapeHtml(t.text)}</span>
            </div>
          `).join('')
        : '<div style="color:var(--text-muted);font-size:0.76rem">Timeline events appear here during Digital Twin simulation.</div>';
    }
  }

  function renderSensorCard(num, dist, online, threshold, hwMode) {
    const cls = engine.classifyDistance(dist, online);
    const pct = online ? Math.max(3, Math.min(100, Math.round((1 - dist / 400) * 100))) : 0;
    const threshPct = Math.max(5, Math.min(95, Math.round((1 - threshold / 400) * 100)));
    const color = cls === 'DANGER' ? 'var(--red)' : cls === 'WARNING' ? 'var(--amber)' : cls === 'OFFLINE' ? 'var(--text-muted)' : 'var(--green)';
    const badgeCls = cls === 'DANGER' ? 'badge-red' : cls === 'WARNING' ? 'badge-amber' : cls === 'OFFLINE' ? 'badge-muted' : 'badge-green';

    ['cmd', 'mon'].forEach(prefix => {
      const valEl = $(prefix + 'S' + num + 'Val');
      const barEl = $(prefix + 'S' + num + 'Bar');
      const markerEl = $(prefix + 'S' + num + 'Marker');
      const statusBadge = $(prefix + 'S' + num + 'Badge');
      const connEl = $(prefix + 'S' + num + 'Conn');
      const detEl = $(prefix + 'S' + num + 'Det');
      const srcEl = $(prefix + 'S' + num + 'Src');

      if (valEl) {
        valEl.textContent = online ? dist + ' cm' : 'OFFLINE';
        valEl.style.color = color;
      }
      if (barEl) {
        barEl.style.width = pct + '%';
        barEl.style.backgroundColor = color;
      }
      if (markerEl) {
        markerEl.style.left = threshPct + '%';
      }
      if (statusBadge) {
        statusBadge.textContent = cls;
        statusBadge.className = 'badge ' + badgeCls;
      }
      if (connEl) connEl.textContent = online ? (hwMode === 'HARDWARE' ? 'Hardware Linked' : 'Simulated Online') : 'Disconnected';
      if (detEl) detEl.textContent = !online ? 'Fault' : cls === 'DANGER' ? 'Threshold Breach' : cls === 'WARNING' ? 'Approaching' : 'Clear';
      if (srcEl) srcEl.textContent = hwMode === 'HARDWARE' ? 'ESP32 LIVE' : 'SIMULATED DATA';
    });
  }

  function renderAlerts(state) {
    const filter = state.alertFilter;
    const items = state.alerts.filter(a => {
      if (filter === 'all') return true;
      if (filter === 'unack') return !a.acknowledged;
      return a.type === filter;
    });

    const html = items.length
      ? items.slice(0, 40).map(a => {
          const badgeCls =
            a.type === 'CRITICAL' ? 'badge-red' :
            a.type === 'WARNING' ? 'badge-amber' :
            a.type === 'SYSTEM' ? 'badge-cyan' : 'badge-muted';
          return `
            <div class="alert-item type-${a.type} ${a.acknowledged ? 'ack' : ''}">
              <div class="alert-body">
                <div class="alert-top">
                  <span class="badge ${badgeCls}">${a.type}</span>
                  <span class="mono" style="font-size:0.72rem;color:var(--text-muted)">${a.displayTime}</span>
                  <span style="font-size:0.72rem;color:var(--text-secondary)">${escapeHtml(a.sensor)}</span>
                  ${a.isDemo ? '<span class="badge badge-amber">DEMO</span>' : ''}
                </div>
                <div class="alert-desc">${escapeHtml(a.description)}</div>
                <div class="alert-meta">${a.acknowledged ? 'Acknowledged' : 'Unacknowledged'} · ${a.id}</div>
              </div>
              ${!a.acknowledged
                ? `<button class="btn btn-sm" onclick="SafeCrossUI.ackAlert('${a.id}')">Acknowledge</button>`
                : `<span class="badge badge-green">ACK</span>`}
            </div>
          `;
        }).join('')
      : '<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:0.82rem">No alerts matching current filter.</div>';

    if ($('alertListCommand')) $('alertListCommand').innerHTML = html;
    if ($('drawerAlertList')) $('drawerAlertList').innerHTML = html;
  }

  function renderIncidents(state) {
    const tbody = $('incidentTableBody');
    if (!tbody) return;
    const q = (state.incidentSearch || '').trim().toLowerCase();
    const filtered = state.incidents.filter(inc => {
      if (state.incidentFilter === 'critical' && inc.severity !== 'CRITICAL') return false;
      if (state.incidentFilter === 'warning' && inc.severity !== 'WARNING') return false;
      if (state.incidentFilter === 'resolved' && inc.status !== 'Resolved') return false;
      if (q) {
        const hay = (inc.id + ' ' + inc.source + ' ' + inc.description + ' ' + inc.severity).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:24px">No recorded incidents match this filter. Run a Danger or Approaching scenario to generate live incident logs.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(inc => {
      const sevCls = inc.severity === 'CRITICAL' ? 'badge-red' : inc.severity === 'WARNING' ? 'badge-amber' : 'badge-cyan';
      const stCls = inc.status === 'Resolved' ? 'badge-green' : inc.status === 'Acknowledged' ? 'badge-cyan' : 'badge-amber';
      return `
        <tr>
          <td class="mono">${escapeHtml(inc.id)} ${inc.isDemo ? '<span class="badge badge-amber">DEMO</span>' : ''}</td>
          <td class="mono">${escapeHtml(inc.dateTime)}</td>
          <td><span class="badge ${sevCls}">${escapeHtml(inc.severity)}</span></td>
          <td>${escapeHtml(inc.source)}</td>
          <td class="mono">${escapeHtml(inc.distance)}</td>
          <td>${escapeHtml(inc.description)}</td>
          <td><span class="badge ${stCls}">${escapeHtml(inc.status)}</span></td>
          <td class="no-print">
            ${inc.status === 'Open' ? `<button class="btn btn-sm" onclick="SafeCrossUI.ackIncident('${inc.id}')">Ack</button>` : ''}
            ${inc.status !== 'Resolved' ? `<button class="btn btn-sm btn-green" onclick="SafeCrossUI.resolveIncident('${inc.id}')">Resolve</button>` : '<span style="color:var(--text-muted);font-size:0.75rem">Closed</span>'}
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderHardware(state, hardware, settings) {
    const tbody = $('hardwarePinTable');
    if (tbody) {
      tbody.innerHTML = hardware.pins.map(p => `
        <tr>
          <td><strong>${escapeHtml(p.component)}</strong></td>
          <td class="mono" style="color:var(--cyan)">${escapeHtml(p.gpio)}</td>
          <td><span class="badge badge-muted">${escapeHtml(p.direction)}</span></td>
          <td style="color:var(--text-secondary)">${escapeHtml(p.notes)}</td>
        </tr>
      `).join('');
    }
    if ($('hwModeLabel')) {
      $('hwModeLabel').textContent = hardware.mode === 'HARDWARE' ? 'HARDWARE MODE' : 'SIMULATION MODE';
      $('hwModeLabel').className = 'badge ' + (hardware.mode === 'HARDWARE' ? 'badge-amber' : 'badge-cyan');
    }
    if ($('hwControllerState')) {
      $('hwControllerState').textContent = hardware.mode === 'SIMULATION'
        ? (state.controllerOnline ? 'Simulated ESP32 Active' : 'Simulated Controller Offline')
        : (hardware.controllerConnected ? 'ESP32 Connected' : 'Not Connected (Waiting for ESP32)');
    }
    if ($('hwWifiState')) $('hwWifiState').textContent = hardware.wifiStatus;
    if ($('hwSensor1State')) $('hwSensor1State').textContent = state.sensor1Online ? 'Active (' + state.sensor1 + ' cm)' : 'Unavailable / Fault';
    if ($('hwSensor2State')) $('hwSensor2State').textContent = state.sensor2Online ? 'Active (' + state.sensor2 + ' cm)' : 'Unavailable / Fault';
    if ($('hwLastComm')) $('hwLastComm').textContent = hardware.lastCommunication ? new Date(hardware.lastCommunication).toLocaleTimeString('en-GB') : 'Simulation Loop Active';
    if ($('hwErrorNote')) {
      $('hwErrorNote').style.display = hardware.hardwareError ? 'block' : 'none';
      $('hwErrorNote').textContent = hardware.hardwareError || '';
    }
    if ($('hwEndpointInput') && $('hwEndpointInput').value !== settings.hardwareEndpoint) {
      $('hwEndpointInput').value = settings.hardwareEndpoint;
    }
  }

  function renderHardwareTest(state, hardware, settings) {
    if (!$('hwTestGpioTable')) return;

    const statusBadge = $('hwTestConnBadge');
    if (statusBadge) {
      const ws = hardware.wsStatus || 'DISCONNECTED';
      statusBadge.textContent = ws;
      statusBadge.className = 'badge ' + (
        ws === 'CONNECTED' ? 'badge-green'
          : ws === 'CONNECTING' ? 'badge-amber'
            : ws === 'ERROR' ? 'badge-red' : 'badge-muted'
      );
    }

    if ($('hwTestSignal')) {
      $('hwTestSignal').textContent = hardware.wsStatus === 'CONNECTED' && hardware.signalRssi !== null
        ? `Signal: ${hardware.signalRssi} dBm (Strong)`
        : 'Signal: Local Sim (No RF)';
    }

    if ($('hwTestModePill')) {
      $('hwTestModePill').textContent = hardware.wsStatus === 'CONNECTED' ? 'ESP32 LIVE' : hardware.mode;
      $('hwTestModePill').className = 'badge ' + (hardware.wsStatus === 'CONNECTED' ? 'badge-green' : 'badge-cyan');
    }

    if ($('hwTestEndpoint') && !$('hwTestEndpoint').matches(':focus') && !$('hwTestEndpoint').dataset.edited) {
      $('hwTestEndpoint').value = settings.hardwareEndpoint || 'ws://192.168.4.1/ws';
    }

    if ($('hwTestStatusNote')) {
      $('hwTestStatusNote').textContent = hardware.hardwareError
        || (hardware.wsStatus === 'CONNECTED'
          ? 'Live ESP32 telemetry stream active over WebSocket.'
          : 'Ready to link physical ESP32 controller over WebSocket or run diagnostic commands against the local engine state.');
    }

    const pinRows = [
      { pin: 'GPIO 4', fn: 'Pedestrian Button', mode: 'INPUT_PULLUP', live: state.crossingActive ? 'LOW (Pressed)' : 'HIGH (Idle)' },
      { pin: 'GPIO 25', fn: 'Traffic Red LED', mode: 'OUTPUT', live: state.flashingRed ? 'FLASHING' : state.trafficLight === 'red' ? 'HIGH (ON)' : 'LOW (OFF)' },
      { pin: 'GPIO 26', fn: 'Traffic Yellow LED', mode: 'OUTPUT', live: state.trafficLight === 'yellow' ? 'HIGH (ON)' : 'LOW (OFF)' },
      { pin: 'GPIO 27', fn: 'Traffic Green LED', mode: 'OUTPUT', live: state.trafficLight === 'green' && !state.flashingRed ? 'HIGH (ON)' : 'LOW (OFF)' },
      { pin: 'GPIO 23', fn: 'Warning Buzzer', mode: 'OUTPUT (PWM)', live: state.buzzer ? `ACTIVE (${state.buzzerMode})` : 'OFF' },
      { pin: 'GPIO 5', fn: 'Sensor 1 TRIG', mode: 'OUTPUT', live: state.sensor1Online ? '10µs Pulse' : 'FAULT' },
      { pin: 'GPIO 18', fn: 'Sensor 1 ECHO (3.3V)', mode: 'INPUT', live: state.sensor1Online ? `${state.sensor1} cm` : 'OFFLINE' },
      { pin: 'GPIO 19', fn: 'Sensor 2 TRIG', mode: 'OUTPUT', live: state.sensor2Online ? '10µs Pulse' : 'FAULT' },
      { pin: 'GPIO 21', fn: 'Sensor 2 ECHO (3.3V)', mode: 'INPUT', live: state.sensor2Online ? `${state.sensor2} cm` : 'OFFLINE' }
    ];

    $('hwTestGpioTable').innerHTML = pinRows.map(r => `
      <tr>
        <td class="mono" style="color:var(--cyan)">${r.pin}</td>
        <td><strong>${escapeHtml(r.fn)}</strong></td>
        <td><span class="badge badge-muted">${escapeHtml(r.mode)}</span></td>
        <td class="mono">${escapeHtml(r.live)}</td>
      </tr>
    `).join('');

    const logBox = $('hwTestSerialLog');
    if (logBox) {
      logBox.innerHTML = hardware.serialLog.length
        ? hardware.serialLog.map(entry => {
            const clr = entry.direction === 'ERR' ? '#f87171' : entry.direction === 'RX' ? '#34d399' : '#38bdf8';
            return `<div><span style="color:#64748b">[${escapeHtml(entry.time)}]</span> <strong style="color:${clr}">${escapeHtml(entry.direction)}</strong> ${escapeHtml(entry.line)}</div>`;
          }).join('')
        : '<div style="color:var(--text-muted)">Waiting for telemetry packets... Click "Read Sensors" or "Connect Hardware".</div>';
    }
  }

  function renderAnalytics(state) {
    const ds = getAnalyticsDataset(state);
    const hasReal = state.totalRequests > 0 || state.sensorDetections > 0;

    if ($('anaStartDate') && state.analyticsStartDate && !$('anaStartDate').value) {
      $('anaStartDate').value = state.analyticsStartDate;
    }
    if ($('anaEndDate') && state.analyticsEndDate && !$('anaEndDate').value) {
      $('anaEndDate').value = state.analyticsEndDate;
    }
    if ($('anaRangeSummary')) {
      $('anaRangeSummary').textContent = state.analyticsTimeframe === 'custom'
        ? `Showing custom range: ${state.analyticsStartDate} → ${state.analyticsEndDate}`
        : `Showing timeframe: ${state.analyticsTimeframe.toUpperCase()}`;
    }

    if ($('analyticsDemoBanner')) {
      $('analyticsDemoBanner').style.display = (!hasReal || state.showSampleAnalyticsPreview) ? 'flex' : 'none';
      $('analyticsBannerText').textContent = ds.isDemo
        ? 'DEMO PREVIEW ACTIVE: Charts below show labeled sample data because genuine recorded traffic is minimal.'
        : 'LIVE RECORDED DATA: Displaying actual events captured in this session/browser. Toggle Sample Preview if you want to preview populated trends.';
    }

    if ($('anaTotalSessions')) $('anaTotalSessions').textContent = ds.isDemo ? (ds.safe + ds.danger) + ' (DEMO)' : state.totalRequests;
    if ($('anaDangerEvents')) $('anaDangerEvents').textContent = ds.isDemo ? ds.danger + ' (DEMO)' : state.totalDanger;
    if ($('anaAvgDist')) $('anaAvgDist').textContent = ds.avgDist ? ds.avgDist + ' cm' : '—';
    if ($('anaAvail')) $('anaAvail').textContent = engine.getSensorAvailabilityPct() + '%';

    drawLineChart($('chartRequests'), ds.labels, ds.requests, '#22d3ee');
    drawDonutChart($('chartSafeDanger'), ds.safe, ds.danger);
    drawBarChart($('chartSensors'), ['Sensor 01 (West)', 'Sensor 02 (East)'], [ds.s1, ds.s2], ['#22d3ee', '#3b82f6']);
    drawBarChart($('chartDaily'), ds.dailyLabels, ds.dailyValues, '#3b82f6');
  }

  // ========================================================================
  // 4. NAVIGATION, DRAWERS & SETTINGS BINDINGS
  // ========================================================================
  function showPage(pageName, btnEl) {
    const valid = ['showcase', 'architecture', 'impact-cost', 'qa', 'export-centre', 'command', 'monitoring', 'vision', 'digital-twin', 'simulation', 'analytics', 'incidents', 'hardware', 'hardware-test', 'settings'];
    const target = valid.includes(pageName) ? pageName : 'showcase';
    engine.state.currentPage = target;

    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const pageEl = $('page-' + target);
    if (pageEl) pageEl.classList.add('active');

    document.querySelectorAll('.nav-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.page === target || b === btnEl);
    });

    if (target === 'analytics') {
      requestAnimationFrame(() => renderAnalytics(engine.state));
    }
    if (target === 'vision' && global.SafeCrossVision) {
      requestAnimationFrame(() => global.SafeCrossVision.drawVisionCanvas());
    }
    if (target === 'export-centre' && global.SafeCrossExport) {
      global.SafeCrossExport.preview(global.SafeCrossExport.getCurrentKey());
    }
    if (target === 'settings') {
      syncSettingsForm();
    }
  }

  function syncSettingsForm() {
    const s = engine.settings;
    if ($('setSchoolName')) $('setSchoolName').value = s.schoolName;
    if ($('setSystemName')) $('setSystemName').value = s.systemName;
    if ($('setThreshold')) $('setThreshold').value = s.dangerThreshold;
    if ($('setDuration')) $('setDuration').value = s.crossingDuration;
    if ($('setSpeed')) $('setSpeed').value = String(s.defaultVehicleSpeed);
    if ($('setNotif')) $('setNotif').checked = s.browserNotifications;
    if ($('setAudio')) $('setAudio').checked = s.audioBuzzer;
    if ($('setAutoWarn')) $('setAutoWarn').checked = s.autoLogWarnings;
    if ($('setJitter')) $('setJitter').checked = s.ambientJitter;
    if ($('setCompact')) $('setCompact').checked = s.compactDensity;
    if ($('setGrid')) $('setGrid').checked = s.showRoadGrid;
  }

  function saveSettingsFromForm(e) {
    if (e) e.preventDefault();
    engine.saveSettings({
      schoolName: ($('setSchoolName').value || '').trim() || 'Surakshit Bharat Model School',
      systemName: ($('setSystemName').value || '').trim() || 'SafeCross 2.0',
      dangerThreshold: Math.max(30, Math.min(300, parseInt($('setThreshold').value, 10) || 100)),
      crossingDuration: Math.max(5, Math.min(30, parseInt($('setDuration').value, 10) || 10)),
      defaultVehicleSpeed: parseInt($('setSpeed').value, 10) || 2,
      browserNotifications: $('setNotif').checked,
      audioBuzzer: $('setAudio').checked,
      autoLogWarnings: $('setAutoWarn').checked,
      ambientJitter: $('setJitter').checked,
      compactDensity: $('setCompact').checked,
      showRoadGrid: $('setGrid').checked
    });
    const msg = $('settingsSavedMsg');
    if (msg) {
      msg.style.display = 'inline-flex';
      setTimeout(() => { msg.style.display = 'none'; }, 2500);
    }
  }

  function requestBrowserNotificationPermission() {
    if (!('Notification' in global)) {
      alert('Browser notifications are not supported in this browser.');
      return;
    }
    Notification.requestPermission().then(perm => {
      if (perm === 'granted') {
        engine.saveSettings({ browserNotifications: true });
        syncSettingsForm();
        new Notification('SafeCross 2.0', { body: 'Browser alerts enabled for critical crossing events.' });
      } else {
        engine.saveSettings({ browserNotifications: false });
        syncSettingsForm();
      }
    });
  }

  function openDrawer(drawerId) {
    const el = $(drawerId);
    if (el) el.classList.add('open');
  }

  function closeDrawer(drawerId) {
    const el = $(drawerId);
    if (el) el.classList.remove('open');
  }

  // Live Clock & Uptime Loop (lightweight, once per second)
  setInterval(() => {
    const now = new Date();
    if ($('sbDateTime')) {
      $('sbDateTime').textContent = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + ' · ' + now.toLocaleTimeString('en-GB');
    }
    const elapsed = Math.floor((Date.now() - engine.state.startTime) / 1000);
    const h = String(Math.floor(elapsed / 3600)).padStart(2, '0');
    const m = String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0');
    const s = String(elapsed % 60).padStart(2, '0');
    if ($('kpiUptime')) $('kpiUptime').textContent = `${h}:${m}:${s}`;
  }, 1000);

  // Resize listener for charts
  let resizeTimer = null;
  global.addEventListener('resize', () => {
    if (engine.state.currentPage !== 'analytics') return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => renderAnalytics(engine.state), 150);
  });

  // Subscribe UI to engine state updates
  engine.subscribe(render);

  // Public UI controller
  global.showPage = showPage;
  global.SafeCrossUI = {
    ackAlert: id => engine.acknowledgeAlert(id),
    ackAllAlerts: () => engine.acknowledgeAllAlerts(),
    clearResolvedAlerts: () => engine.clearResolvedAlerts(),
    setAlertFilter: f => {
      engine.state.alertFilter = f;
      document.querySelectorAll('[data-alert-filter]').forEach(b => b.classList.toggle('active-toggle', b.dataset.alertFilter === f));
      renderAlerts(engine.state);
    },
    ackIncident: id => engine.acknowledgeIncident(id),
    resolveIncident: id => engine.resolveIncident(id),
    setIncidentFilter: f => {
      engine.state.incidentFilter = f;
      document.querySelectorAll('[data-inc-filter]').forEach(b => b.classList.toggle('active-toggle', b.dataset.incFilter === f));
      renderIncidents(engine.state);
    },
    setIncidentSearch: q => {
      engine.state.incidentSearch = q;
      renderIncidents(engine.state);
    },
    setTimeframe: tf => {
      engine.state.analyticsTimeframe = tf;
      document.querySelectorAll('[data-tf]').forEach(b => b.classList.toggle('active-toggle', b.dataset.tf === tf));
      renderAnalytics(engine.state);
    },
    applyCustomDateRange: () => {
      const startVal = $('anaStartDate') ? $('anaStartDate').value : '';
      const endVal = $('anaEndDate') ? $('anaEndDate').value : '';
      if (startVal) engine.state.analyticsStartDate = startVal;
      if (endVal) engine.state.analyticsEndDate = endVal;
      engine.state.analyticsTimeframe = 'custom';
      document.querySelectorAll('[data-tf]').forEach(b => b.classList.toggle('active-toggle', b.dataset.tf === 'custom'));
      renderAnalytics(engine.state);
    },
    connectHardwareTest: () => {
      const ep = $('hwTestEndpoint') ? $('hwTestEndpoint').value : engine.settings.hardwareEndpoint;
      engine.saveSettings({ hardwareEndpoint: ep });
      engine.hardware.connectWebSocket(ep);
      render(engine.state, engine.settings, engine.hardware);
    },
    disconnectHardwareTest: () => {
      engine.hardware.disconnectWebSocket(false);
      render(engine.state, engine.settings, engine.hardware);
    },
    testHardwareAction: action => {
      if (action === 'red') {
        engine.hardware.sendCommand('TEST_RED');
        engine.setTrafficLight('red', false);
      } else if (action === 'buzzer') {
        engine.hardware.sendCommand('TEST_BUZZER');
        engine.setBuzzer(true, 'TEST');
        setTimeout(() => {
          if (!engine.state.crossingActive && !engine.state.dangerActive) engine.setBuzzer(false, 'OFF');
        }, 450);
      } else if (action === 'sensors') {
        engine.hardware.sendCommand('READ_SENSORS');
        engine.evaluateSensors();
        const pkt = JSON.stringify({
          sensor1: engine.state.sensor1,
          sensor2: engine.state.sensor2,
          crossing: engine.state.crossingActive,
          danger: engine.state.dangerActive
        });
        engine.hardware.appendSerialLog('RX', pkt);
      }
      render(engine.state, engine.settings, engine.hardware);
    },
    clearSerialLog: () => {
      engine.hardware.serialLog = [];
      renderHardwareTest(engine.state, engine.hardware, engine.settings);
    },
    toggleSampleAnalytics: () => {
      engine.state.showSampleAnalyticsPreview = !engine.state.showSampleAnalyticsPreview;
      if ($('btnToggleSampleAnalytics')) {
        $('btnToggleSampleAnalytics').textContent = engine.state.showSampleAnalyticsPreview ? 'Hide Demo Preview' : 'Preview Sample Data (DEMO)';
      }
      renderAnalytics(engine.state);
    },
    saveSettingsFromForm,
    syncSettingsForm,
    requestBrowserNotificationPermission,
    openDrawer,
    closeDrawer,
    switchHardwareMode: mode => {
      if (mode === 'HARDWARE') {
        const ep = $('hwEndpointInput') ? $('hwEndpointInput').value : engine.settings.hardwareEndpoint;
        engine.saveSettings({ hardwareEndpoint: ep });
        engine.hardware.requestHardwareMode(ep);
      } else {
        engine.hardware.setSimulationMode();
      }
      render(engine.state, engine.settings, engine.hardware);
    }
  };

  // Initial render
  document.addEventListener('DOMContentLoaded', () => {
    syncSettingsForm();
    render(engine.state, engine.settings, engine.hardware);
  });
})(window);
