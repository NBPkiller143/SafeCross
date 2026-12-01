/* ==========================================================================
   SAFECROSS — FINAL INNOVATION EDITION
   Architecture Explorer, Calculators, Q&A Prep & Branded Export Centre
   ========================================================================== */

(function (global) {
  'use strict';

  const engine = global.SafeCrossEngine;
  const $ = id => document.getElementById(id);

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ========================================================================
  // MODULE 3: TECHNICAL ARCHITECTURE EXPLORER DATA
  // ========================================================================
  const ARCH_COMPONENTS = {
    'in-button': {
      title: 'Pedestrian Push-Button',
      layer: 'INPUT LAYER',
      classification: 'Original Proposed Hardware',
      status: 'IMPLEMENTED (SIMULATED INPUT)',
      inputs: 'Manual press by student or pedestrian at crossing gate',
      outputs: 'Active-LOW digital trigger on ESP32 GPIO 4',
      connection: 'ESP32 GPIO 4 (INPUT_PULLUP) ↔ Push-button ↔ GND',
      explanation: 'Allows students waiting at the school crossing to request a safe crossing phase instead of waiting indefinitely in uncontrolled traffic.'
    },
    'in-s1': {
      title: 'Ultrasonic Sensor 01 (West Approach)',
      layer: 'INPUT LAYER',
      classification: 'Original Proposed Hardware',
      status: 'IMPLEMENTED (SIMULATED TELEMETRY)',
      inputs: '10µs ultrasonic trigger pulse; reflected acoustic echo from approaching vehicles',
      outputs: 'Echo pulse width converted to distance (2–400 cm) on GPIO 18',
      connection: 'TRIG → GPIO 5 | ECHO → 5V-to-3.3V Divider → GPIO 18 | VCC 5V | GND',
      explanation: 'Continuously monitors Westbound school-zone approach lane to detect approaching vehicles within the danger threshold.'
    },
    'in-s2': {
      title: 'Ultrasonic Sensor 02 (East Approach)',
      layer: 'INPUT LAYER',
      classification: 'Original Proposed Hardware',
      status: 'IMPLEMENTED (SIMULATED TELEMETRY)',
      inputs: '10µs ultrasonic trigger pulse; reflected acoustic echo from opposite lane',
      outputs: 'Echo pulse width converted to distance (2–400 cm) on GPIO 21',
      connection: 'TRIG → GPIO 19 | ECHO → 5V-to-3.3V Divider → GPIO 21 | VCC 5V | GND',
      explanation: 'Monitors the Eastbound approach lane so bidirectional school-zone traffic is covered simultaneously.'
    },
    'proc-esp': {
      title: 'ESP32 Microcontroller',
      layer: 'PROCESSING LAYER',
      classification: 'Original Proposed Hardware',
      status: 'PROTOTYPE HARDWARE / SIMULATED IN WEB APP',
      inputs: 'GPIO 4 button state, GPIO 18 & 21 ultrasonic echo durations',
      outputs: 'Control signals to GPIO 25/26/27 LEDs, GPIO 23 buzzer, and future Wi-Fi telemetry',
      connection: '5V USB / Power Bank via VIN & GND',
      explanation: 'Low-cost dual-core microcontroller with built-in Wi-Fi/BLE that executes deterministic crossing, timing, and danger-check logic.'
    },
    'proc-signal': {
      title: 'Signal & Crossing Timer Logic',
      layer: 'PROCESSING LAYER',
      classification: 'Core Firmware / Software Logic',
      status: 'IMPLEMENTED',
      inputs: 'Pedestrian crossing request + configurable crossing duration (default 10s)',
      outputs: 'RED crossing state, YELLOW caution state, GREEN normal state',
      connection: 'Software state machine inside SafeCrossEngine & ESP32 firmware design',
      explanation: 'Transitions vehicles to RED when a pedestrian requests crossing, maintains a countdown window, and safely restores GREEN afterward.'
    },
    'proc-danger': {
      title: 'Distance Checking & Alert Logic',
      layer: 'PROCESSING LAYER',
      classification: 'Core Firmware / Software Logic',
      status: 'IMPLEMENTED',
      inputs: 'Sensor 1 & Sensor 2 distances + Danger Threshold (default 100 cm) + Crossing Active flag',
      outputs: 'Flashing RED override, rapid buzzer pulse, Critical Alert & Incident record',
      connection: 'Evaluated continuously on every sensor update',
      explanation: 'If a vehicle enters <= 100 cm while crossing is active, danger mode triggers immediately and logs the breach before timer completion.'
    },
    'out-leds': {
      title: 'Traffic LEDs (Red, Yellow, Green)',
      layer: 'OUTPUT LAYER',
      classification: 'Original Proposed Hardware',
      status: 'IMPLEMENTED (SIMULATED SIGNALS)',
      inputs: '3.3V digital/PWM signals from ESP32 GPIO 25, 26, 27',
      outputs: 'High-visibility visual stop, caution, normal, and flashing danger cues',
      connection: 'GPIO 25 (Red), GPIO 26 (Yellow), GPIO 27 (Green) via current-limiting resistors → GND',
      explanation: 'Provides unmistakable roadside visual cues for approaching drivers.'
    },
    'out-buzzer': {
      title: 'Warning Buzzer & Danger Alert',
      layer: 'OUTPUT LAYER',
      classification: 'Original Proposed Hardware',
      status: 'IMPLEMENTED (AUDIO + UI OVERLAY)',
      inputs: 'Crossing active signal or rapid danger pulse from GPIO 23',
      outputs: 'Audible alert tone for pedestrians and nearby drivers + dashboard critical alert',
      connection: 'ESP32 GPIO 23 → Active/Passive Buzzer → GND',
      explanation: 'Adds an essential audio safety layer so students and distracted drivers notice active crossings and danger breaches immediately.'
    },
    'ext-ai': {
      title: 'AI Vision Center (OpenCV + YOLO)',
      layer: 'ADVANCED SOFTWARE LAYER',
      classification: 'Advanced Software Extension',
      status: 'IMPLEMENTED (MODEL OPTIONAL / SIM DEMO)',
      inputs: 'Authorized local webcam stream or simulated vision feed',
      outputs: 'Object classes (person, car, motorcycle, bus, truck, bicycle), bounding boxes & ROI occupancy',
      connection: 'Browser getUserMedia → Flask /api/vision/detect (Ultralytics YOLO when .pt model present)',
      explanation: 'Adds computer-vision situational awareness inside a virtual school-zone ROI without storing footage or using facial recognition.'
    },
    'ext-twin': {
      title: 'SafeCross Digital Twin (3D / 2D)',
      layer: 'ADVANCED SOFTWARE LAYER',
      classification: 'Advanced Software Extension',
      status: 'IMPLEMENTED (SYNCHRONIZED)',
      inputs: 'SafeCrossEngine shared state + interactive vehicle/camera controls',
      outputs: 'Real-time 3D/2D school-zone simulation synchronized with signals, sensors & alerts',
      connection: 'Direct event binding to SafeCrossEngine Single Source of Truth',
      explanation: 'Enables judges, teachers, and planners to test traffic scenarios and visualize crossing behavior virtually.'
    },
    'ext-ops': {
      title: 'Analytics, Alert Centre & Incident History',
      layer: 'ADVANCED SOFTWARE LAYER',
      classification: 'Advanced Software Extension',
      status: 'IMPLEMENTED (LOCAL STORAGE)',
      inputs: 'Live crossing requests, sensor detections, danger breaches, system faults',
      outputs: 'Canvas telemetry charts, alert triage, incident audit table, CSV & PDF exports',
      connection: 'Persisted in browser localStorage (safecross_history_v2)',
      explanation: 'Transforms raw crossing events into actionable school-safety records and competition-ready reports.'
    }
  };

  // ========================================================================
  // MODULE 4: HARDWARE CONNECTION EXPLORER DATA (Proposed Concept Doc)
  // ========================================================================
  const HW_PINS = {
    btn: { name: 'Push Button', gpio: 'GPIO 4', power: '3.3V Internal Pull-Up / GND', note: 'Proposed connection from concept document. Pressing pulls GPIO 4 LOW to request pedestrian crossing.' },
    red: { name: 'Red Traffic LED', gpio: 'GPIO 25', power: '3.3V via 220Ω resistor', note: 'Solid ON during pedestrian crossing; rapid flashing during danger alert.' },
    yellow: { name: 'Yellow Traffic LED', gpio: 'GPIO 26', power: '3.3V via 220Ω resistor', note: 'Caution state before transition or manual yellow caution mode.' },
    green: { name: 'Green Traffic LED', gpio: 'GPIO 27', power: '3.3V via 220Ω resistor', note: 'Normal school-zone traffic flow when no crossing is active.' },
    buzzer: { name: 'Warning Buzzer', gpio: 'GPIO 23', power: '3.3V signal / GND', note: 'Emits warning tone during crossing and fast pulse alert during danger.' },
    s1: { name: 'Ultrasonic Sensor 1 (West)', gpio: 'TRIG: GPIO 5 | ECHO: GPIO 18', power: '5V VCC / GND', note: 'ELECTRICAL SAFETY: ECHO outputs 5V! Use a 1kΩ + 2kΩ voltage divider before GPIO 18 (3.3V max).' },
    s2: { name: 'Ultrasonic Sensor 2 (East)', gpio: 'TRIG: GPIO 19 | ECHO: GPIO 21', power: '5V VCC / GND', note: 'ELECTRICAL SAFETY: ECHO outputs 5V! Use a 1kΩ + 2kΩ voltage divider before GPIO 21 (3.3V max).' },
    pwr: { name: 'Power Supply', gpio: 'VIN & GND', power: '5V USB / Power Bank', note: 'Powers ESP32 onboard 3.3V regulator and 5V rail for both HC-SR04 sensors.' }
  };

  // ========================================================================
  // MODULE 5: INTERACTIVE 6-STEP SYSTEM WORKFLOW
  // ========================================================================
  const WORKFLOW_STEPS = [
    { step: 1, title: 'Normal Traffic Operation', desc: 'Green traffic LED is ON. Pedestrian crossing is inactive. Both ultrasonic sensors continuously monitor approach lanes.', action: 'normal' },
    { step: 2, title: 'Pedestrian Presses Crossing Button', desc: 'A student at the school gate presses the push-button (GPIO 4) to request safe passage.', action: 'button' },
    { step: 3, title: 'Signal Turns RED & Buzzer Activates', desc: 'Vehicle traffic signal switches to RED, the warning buzzer alerts drivers, and the 10-second crossing countdown begins.', action: 'red' },
    { step: 4, title: 'Ultrasonic Sensors Monitor Traffic', desc: 'Sensor 1 (West) and Sensor 2 (East) measure approaching vehicle distance relative to the 100 cm danger threshold.', action: 'monitor' },
    { step: 5, title: 'Danger Condition Triggers Alert', desc: 'If a vehicle enters <= 100 cm during crossing, red lights flash rapidly, the fast buzzer triggers, and the incident is logged.', action: 'danger' },
    { step: 6, title: 'Timer Ends & System Restores Normal Mode', desc: 'Once the crossing countdown finishes safely (and danger is logged/resolved), the signal returns to GREEN.', action: 'reset' }
  ];

  let currentWorkflowStep = 1;
  let workflowAutoTimer = null;
  let syncWorkflowSim = true;

  function applyWorkflowStep(stepNum, triggerSim) {
    currentWorkflowStep = Math.max(1, Math.min(6, stepNum));
    const data = WORKFLOW_STEPS[currentWorkflowStep - 1];

    if ($('wfStepBadge')) $('wfStepBadge').textContent = `STEP ${data.step} OF 6`;
    if ($('wfStepTitle')) $('wfStepTitle').textContent = data.title;
    if ($('wfStepDesc')) $('wfStepDesc').textContent = data.desc;

    document.querySelectorAll('.wf-pill').forEach(el => {
      el.classList.toggle('active', Number(el.dataset.step) === currentWorkflowStep);
    });

    if (triggerSim && syncWorkflowSim) {
      if (data.action === 'normal') {
        if (engine.state.crossingActive) engine.endCrossing();
        engine.setVehicleDist(380);
      } else if (data.action === 'button' || data.action === 'red') {
        if (!engine.state.crossingActive) engine.requestCrossing();
      } else if (data.action === 'monitor') {
        if (!engine.state.crossingActive) engine.requestCrossing();
        engine.setVehicleDist(150);
      } else if (data.action === 'danger') {
        if (!engine.state.crossingActive) engine.requestCrossing();
        engine.setVehicleDist(55);
      } else if (data.action === 'reset') {
        engine.setVehicleDist(380);
        if (engine.state.crossingActive) engine.endCrossing();
      }
    }
  }

  // ========================================================================
  // MODULE 13: JUDGE Q&A PREPARATION (15 QUESTIONS)
  // ========================================================================
  const JUDGE_QA = [
    {
      q: '1. What problem does SafeCross solve?',
      tag: 'Problem',
      a: 'Students crossing busy roads outside schools face high risk because vehicles often fail to slow down or yield at uncontrolled crossings. SafeCross provides an affordable pedestrian-activated traffic signal combined with vehicle-aware danger alerts.'
    },
    {
      q: '2. Why did you choose ESP32?',
      tag: 'Hardware',
      a: 'ESP32 is low-cost (₹500–700), fast, supports plenty of GPIO pins for LEDs, push-buttons, buzzers, and dual ultrasonic sensors, and includes built-in Wi-Fi/BLE for future monitoring dashboards.'
    },
    {
      q: '3. How do ultrasonic sensors work in this project?',
      tag: 'Sensing',
      a: 'Each HC-SR04 sensor sends a 10µs ultrasonic pulse from TRIG and measures the return echo duration on ECHO to calculate vehicle distance (approx. 2–4 m range). Note: 5V ECHO requires a voltage divider to protect ESP32 3.3V inputs.'
    },
    {
      q: '4. Why are two sensors used?',
      tag: 'Sensing',
      a: 'School-zone roads typically carry two-way traffic. Placing Sensor 1 on the West approach and Sensor 2 on the East approach monitors approaching vehicles from both directions.'
    },
    {
      q: '5. What happens when a student presses the button?',
      tag: 'Workflow',
      a: 'The controller registers the request, turns the traffic LED RED, activates the warning buzzer, starts the configurable 10-second crossing countdown, and actively checks both ultrasonic sensors.'
    },
    {
      q: '6. How does the system identify a danger condition?',
      tag: 'Safety Logic',
      a: 'Implemented rule-based logic: during an active RED crossing phase, if either ultrasonic sensor detects a vehicle at or below the configurable danger threshold (100 cm default), it triggers flashing RED lights, fast buzzer alerts, and logs the incident.'
    },
    {
      q: '7. Why is the system affordable?',
      tag: 'Economics',
      a: 'The prototype uses widely available educational electronics (ESP32, two HC-SR04 sensors, LEDs, buzzer, push-button, breadboard/enclosure) totaling approximately ₹1,500–2,500, compared to expensive commercial traffic controllers.'
    },
    {
      q: '8. What are its current limitations?',
      tag: 'Transparency',
      a: 'Ultrasonic range is ~2–4 metres and can be affected by rain, wind, or vehicle angle. Sensor fault detection and false-alert filtering need further development, and the hardware prototype is simulated in the web dashboard unless linked to an ESP32.'
    },
    {
      q: '9. How can it work during power or internet failure?',
      tag: 'Resilience',
      a: 'Core crossing and danger logic runs locally on the ESP32 without requiring internet access. Power can be supplied by a 5V power bank today, with solar + battery backup planned for future outdoor units.'
    },
    {
      q: '10. How will you scale it to other schools?',
      tag: 'Scalability',
      a: 'Through a phased roadmap: bench validation → stakeholder feedback → permission-based single school-gate pilot → weatherproofing → expansion across school clusters, hospitals, and public crossings.'
    },
    {
      q: '11. How is AI Vision different from ultrasonic sensing?',
      tag: 'AI Vision',
      a: 'Ultrasonic sensors measure physical distance in cm, while AI Vision (OpenCV + YOLO when a .pt model is loaded, or Simulation Demo otherwise) classifies objects (person, car, bus, motorcycle, bicycle) inside a virtual ROI. AI Vision supplements awareness and never replaces distance sensors.'
    },
    {
      q: '12. What is the purpose of the Digital Twin?',
      tag: 'Digital Twin',
      a: 'The 3D/2D Digital Twin mirrors SafeCrossEngine in real time so judges, teachers, and planners can safely test traffic scenarios, crossing timers, and danger breaches without risking real students on a road.'
    },
    {
      q: '13. How will you reduce false alerts?',
      tag: 'Reliability',
      a: 'Future firmware iterations will add multi-sample median filtering, consecutive-frame confirmation before triggering danger alerts, and optional radar/IR sensor fusion.'
    },
    {
      q: '14. What permission is needed for a school-gate pilot?',
      tag: 'Governance',
      a: 'Any real-world school-gate trial requires formal approval from the School Principal / management and coordination with local Traffic Police and municipal road authorities.'
    },
    {
      q: '15. What improvements would you make in the next version?',
      tag: 'Future Scope',
      a: 'Solar power, weatherproof IP65 enclosures, radar/IR sensors for longer range, calibrated vehicle speed measurement, multi-sample false-alert filtering, and live Wi-Fi school-cluster telemetry.'
    }
  ];

  // ========================================================================
  // CONTROLLERS
  // ========================================================================
  const SafeCrossInnovation = {
    selectArchNode(key) {
      const c = ARCH_COMPONENTS[key];
      if (!c) return;
      document.querySelectorAll('.arch-node').forEach(n => n.classList.toggle('selected', n.dataset.arch === key));
      if ($('archTitle')) $('archTitle').textContent = c.title;
      if ($('archLayer')) $('archLayer').textContent = c.layer + ' · ' + c.classification;
      if ($('archStatus')) $('archStatus').textContent = c.status;
      if ($('archInputs')) $('archInputs').textContent = c.inputs;
      if ($('archOutputs')) $('archOutputs').textContent = c.outputs;
      if ($('archConn')) $('archConn').textContent = c.connection;
      if ($('archExplain')) $('archExplain').textContent = c.explanation;
    },

    selectPin(key) {
      const p = HW_PINS[key];
      if (!p) return;
      document.querySelectorAll('.pin-hotspot').forEach(el => el.classList.toggle('selected', el.dataset.pin === key));
      if ($('pinExpName')) $('pinExpName').textContent = p.name;
      if ($('pinExpGpio')) $('pinExpGpio').textContent = p.gpio;
      if ($('pinExpPower')) $('pinExpPower').textContent = p.power;
      if ($('pinExpNote')) $('pinExpNote').textContent = p.note;
    },

    setWorkflowStep(stepNum) {
      this.stopWorkflowAuto();
      applyWorkflowStep(stepNum, true);
    },

    nextWorkflowStep() {
      this.stopWorkflowAuto();
      applyWorkflowStep(currentWorkflowStep >= 6 ? 1 : currentWorkflowStep + 1, true);
    },

    prevWorkflowStep() {
      this.stopWorkflowAuto();
      applyWorkflowStep(currentWorkflowStep <= 1 ? 6 : currentWorkflowStep - 1, true);
    },

    replayWorkflowStep() {
      applyWorkflowStep(currentWorkflowStep, true);
    },

    toggleWorkflowSync(checked) {
      syncWorkflowSim = Boolean(checked);
    },

    toggleWorkflowAuto() {
      if (workflowAutoTimer) {
        this.stopWorkflowAuto();
        return;
      }
      if ($('btnWfAuto')) $('btnWfAuto').textContent = 'Stop Auto Walkthrough';
      applyWorkflowStep(1, true);
      workflowAutoTimer = setInterval(() => {
        if (currentWorkflowStep >= 6) {
          this.stopWorkflowAuto();
          return;
        }
        applyWorkflowStep(currentWorkflowStep + 1, true);
      }, 2300);
    },

    stopWorkflowAuto() {
      if (workflowAutoTimer) {
        clearInterval(workflowAutoTimer);
        workflowAutoTimer = null;
      }
      if ($('btnWfAuto')) $('btnWfAuto').textContent = 'Auto Walkthrough';
    },

    updateImpact() {
      const reqDay = Math.max(1, parseInt($('impRequests')?.value || '45', 10));
      const trafDay = Math.max(1, parseInt($('impTraffic')?.value || '320', 10));
      const dangerPct = Math.max(0, Math.min(100, parseFloat($('impDangerPct')?.value || '4')));
      const days = Math.max(1, parseInt($('impDays')?.value || '200', 10));

      const totalCrossings = reqDay * days;
      const totalInteractions = trafDay * days;
      const dangerScenarios = Math.round((totalCrossings * dangerPct) / 100);
      const warningEvents = Math.round(totalInteractions * 0.08);
      const coverage = Math.min(100, Math.round((engine.getSensorAvailabilityPct() || 100)));

      if ($('impOutCrossings')) $('impOutCrossings').textContent = totalCrossings.toLocaleString('en-IN');
      if ($('impOutWarnings')) $('impOutWarnings').textContent = warningEvents.toLocaleString('en-IN');
      if ($('impOutDanger')) $('impOutDanger').textContent = dangerScenarios.toLocaleString('en-IN');
      if ($('impOutCoverage')) $('impOutCoverage').textContent = coverage + '% (Dual-Lane)';
    },

    updateCost() {
      const protoQty = Math.max(1, parseInt($('costProtoQty')?.value || '1', 10));
      const siteQty = Math.max(0, parseInt($('costSiteQty')?.value || '1', 10));

      const protoMin = protoQty * 1500;
      const protoMax = protoQty * 2500;
      const siteMin = siteQty * 5000;
      const siteMax = siteQty * 10000;

      if ($('costProtoTotal')) $('costProtoTotal').textContent = `₹${protoMin.toLocaleString('en-IN')} – ₹${protoMax.toLocaleString('en-IN')}`;
      if ($('costSiteTotal')) $('costSiteTotal').textContent = `₹${siteMin.toLocaleString('en-IN')} – ₹${siteMax.toLocaleString('en-IN')}`;
      if ($('costCombinedTotal')) $('costCombinedTotal').textContent = `₹${(protoMin + siteMin).toLocaleString('en-IN')} – ₹${(protoMax + siteMax).toLocaleString('en-IN')}`;
    },

    setProblemView(mode) {
      const before = $('probBeforeCol');
      const after = $('probAfterCol');
      document.querySelectorAll('[data-prob-view]').forEach(b => b.classList.toggle('active-toggle', b.dataset.probView === mode));
      if (!before || !after) return;
      before.style.display = (mode === 'both' || mode === 'before') ? 'block' : 'none';
      after.style.display = (mode === 'both' || mode === 'after') ? 'block' : 'none';
    }
  };

  // ========================================================================
  // JUDGE Q&A CONTROLLER
  // ========================================================================
  let qaVisible = new Set();
  let qaPracticeTimer = null;
  let qaPracticeSeconds = 0;
  let qaActiveRandomIdx = null;

  const SafeCrossQA = {
    render() {
      const container = $('qaListContainer');
      if (!container) return;
      container.innerHTML = JUDGE_QA.map((item, idx) => {
        const isOpen = qaVisible.has(idx);
        const isHighlighted = qaActiveRandomIdx === idx;
        return `
          <div class="card qa-card ${isHighlighted ? 'qa-highlight' : ''}" id="qa-item-${idx}">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
              <div>
                <span class="badge badge-cyan" style="margin-bottom:6px">${esc(item.tag)}</span>
                <h4 style="font-size:0.96rem;color:var(--text-primary)">${esc(item.q)}</h4>
              </div>
              <button class="btn btn-sm" onclick="SafeCrossQA.toggle(${idx})">${isOpen ? 'Hide Answer' : 'Show Answer'}</button>
            </div>
            ${isOpen ? `<p class="qa-answer">${esc(item.a)}</p>` : ''}
          </div>
        `;
      }).join('');
    },

    toggle(idx) {
      if (qaVisible.has(idx)) qaVisible.delete(idx);
      else qaVisible.add(idx);
      this.render();
    },

    showAll() {
      JUDGE_QA.forEach((_, i) => qaVisible.add(i));
      this.render();
    },

    hideAll() {
      qaVisible.clear();
      qaActiveRandomIdx = null;
      this.render();
    },

    randomQuestion() {
      const idx = Math.floor(Math.random() * JUDGE_QA.length);
      qaActiveRandomIdx = idx;
      qaVisible.clear();
      this.render();
      const el = $('qa-item-' + idx);
      if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },

    togglePracticeMode() {
      if (qaPracticeTimer) {
        clearInterval(qaPracticeTimer);
        qaPracticeTimer = null;
        if ($('btnQaPractice')) $('btnQaPractice').textContent = 'Start Practice Timer';
        return;
      }
      qaPracticeSeconds = 0;
      this.randomQuestion();
      if ($('btnQaPractice')) $('btnQaPractice').textContent = 'Stop Practice Timer';
      qaPracticeTimer = setInterval(() => {
        qaPracticeSeconds++;
        const mm = String(Math.floor(qaPracticeSeconds / 60)).padStart(2, '0');
        const ss = String(qaPracticeSeconds % 60).padStart(2, '0');
        if ($('qaPracticeClock')) $('qaPracticeClock').textContent = `${mm}:${ss}`;
      }, 1000);
    }
  };

  // ========================================================================
  // MODULE 14: PROFESSIONAL EXPORT CENTRE (8 BRANDED REPORTS)
  // ========================================================================
  const REPORT_META = {
    overview: '1. Project Overview Report',
    architecture: '2. Technical Architecture Report',
    hardware: '3. Hardware Connection Reference',
    cost: '4. Cost & Affordability Breakdown',
    innovation: '5. Innovation Summary',
    impact: '6. Social Impact Report',
    roadmap: '7. Implementation & Scalability Roadmap',
    incidents: '8. Live Incident Report (Actual Application Records)'
  };

  let currentReportKey = 'overview';

  function buildReportHTML(key) {
    const title = REPORT_META[key] || REPORT_META.overview;
    const nowStr = new Date().toLocaleString('en-GB', { hour12: false });
    const st = engine.state;

    const header = `
      <div class="export-doc-header">
        <div style="display:flex;align-items:center;gap:12px">
          <div class="export-logo-badge">SC</div>
          <div>
            <h2 style="margin:0;font-size:1.2rem">SAFECROSS — Smart School-Zone Road Safety System</h2>
            <p style="margin:2px 0 0;font-size:0.78rem;opacity:0.8">PM SHRI Kendriya Vidyalaya ASC Centre(S), Bengaluru · Sewa First Innovation Challenge (Theme 5: Surakshit Bharat · Track A)</p>
          </div>
        </div>
        <div style="text-align:right;font-size:0.74rem">
          <div><strong>${esc(title)}</strong></div>
          <div>Generated: ${esc(nowStr)}</div>
        </div>
      </div>
    `;

    const footer = (pageLabel) => `
      <div class="export-doc-footer">
        <span>SafeCross · Intelligent Technology. Safer Crossings. Better Communities.</span>
        <span>${esc(pageLabel)}</span>
      </div>
    `;

    let body = '';
    if (key === 'overview') {
      body = `
        <h3>Project Overview</h3>
        <p>SafeCross addresses the safety risks students face when crossing roads near school gates where vehicles may not slow down or stop. It integrates a pedestrian crossing button, traffic signal LEDs, a warning buzzer, dual ultrasonic sensors, and an ESP32 controller, extended in software with AI Vision monitoring and a synchronized 3D/2D Digital Twin.</p>
        <table class="export-table">
          <tr><th>Project Name</th><td>SafeCross – Smart School-Zone Road Safety System</td></tr>
          <tr><th>Organisation</th><td>PM SHRI Kendriya Vidyalaya ASC Centre(S), Bengaluru</td></tr>
          <tr><th>Competition</th><td>Sewa First Innovation Challenge – Sewa Sankalp Abhiyan</td></tr>
          <tr><th>Theme &amp; Track</th><td>Theme 5 – Surakshit Bharat · Track A – Product or Technology Solution</td></tr>
          <tr><th>Prototype Estimate</th><td>Approximately ₹1,500–2,500 (Outdoor future installation ≈ ₹5,000–10,000/site)</td></tr>
        </table>
      ` + footer('Page 1 of 1');
    } else if (key === 'architecture') {
      body = `
        <h3>4-Layer Technical Architecture</h3>
        <table class="export-table">
          <thead><tr><th>Layer</th><th>Components</th><th>Classification</th></tr></thead>
          <tbody>
            <tr><td>Input Layer</td><td>Pedestrian Push-Button (GPIO 4), Ultrasonic Sensor 1 (5/18), Ultrasonic Sensor 2 (19/21)</td><td>Proposed Hardware</td></tr>
            <tr><td>Processing Layer</td><td>ESP32 Controller, Signal State Machine, Crossing Timer, Distance &amp; Danger Check</td><td>Core Logic</td></tr>
            <tr><td>Output Layer</td><td>Red, Yellow, Green LEDs (25/26/27), Warning Buzzer (23), Critical Alert UI</td><td>Proposed Hardware / Software</td></tr>
            <tr><td>Advanced Software</td><td>AI Vision Center (OpenCV/YOLO optional), Digital Twin (3D/2D), Analytics, Incident Log</td><td>Software Extension</td></tr>
          </tbody>
        </table>
      ` + footer('Page 1 of 1');
    } else if (key === 'hardware') {
      body = `
        <h3>Proposed ESP32 Pin Connections (Concept Document)</h3>
        <table class="export-table">
          <thead><tr><th>Component</th><th>GPIO Pin</th><th>Notes</th></tr></thead>
          <tbody>
            <tr><td>Push-Button</td><td>GPIO 4</td><td>Pedestrian crossing request input</td></tr>
            <tr><td>Red LED</td><td>GPIO 25</td><td>Solid RED during crossing; flashes in danger</td></tr>
            <tr><td>Yellow LED</td><td>GPIO 26</td><td>Caution state</td></tr>
            <tr><td>Green LED</td><td>GPIO 27</td><td>Normal traffic flow</td></tr>
            <tr><td>Warning Buzzer</td><td>GPIO 23</td><td>Crossing cue &amp; rapid danger alert</td></tr>
            <tr><td>Ultrasonic Sensor 1</td><td>TRIG 5 / ECHO 18</td><td>5V ECHO requires voltage divider to 3.3V</td></tr>
            <tr><td>Ultrasonic Sensor 2</td><td>TRIG 19 / ECHO 21</td><td>5V ECHO requires voltage divider to 3.3V</td></tr>
            <tr><td>Power Supply</td><td>VIN / GND</td><td>5V USB / Power Bank</td></tr>
          </tbody>
        </table>
        <p style="margin-top:10px"><strong>Electrical Safety Note:</strong> Ultrasonic sensor ECHO outputs 5V. Always use an appropriate voltage divider to protect ESP32's 3.3V GPIO input.</p>
      ` + footer('Page 1 of 1');
    } else if (key === 'cost') {
      body = `
        <h3>Approximate Cost Breakdown (Concept Document Estimates)</h3>
        <table class="export-table">
          <thead><tr><th>Item</th><th>Min Estimate</th><th>Max Estimate</th></tr></thead>
          <tbody>
            <tr><td>ESP32 Microcontroller Board</td><td>₹500</td><td>₹700</td></tr>
            <tr><td>Ultrasonic Sensors (×2)</td><td>₹150</td><td>₹250</td></tr>
            <tr><td>LEDs &amp; Resistors</td><td>₹50</td><td>₹100</td></tr>
            <tr><td>Buzzer &amp; Push-Button</td><td>₹50</td><td>₹100</td></tr>
            <tr><td>Breadboard, Wires, Power Supply &amp; Enclosure</td><td>₹300</td><td>₹600</td></tr>
            <tr><td><strong>Total Prototype Estimate</strong></td><td><strong>≈ ₹1,500</strong></td><td><strong>≈ ₹2,500</strong></td></tr>
            <tr><td><strong>Future Outdoor Installation (Per Site)</strong></td><td><strong>≈ ₹5,000</strong></td><td><strong>≈ ₹10,000</strong></td></tr>
          </tbody>
        </table>
      ` + footer('Page 1 of 1');
    } else if (key === 'innovation') {
      body = `
        <h3>Original Innovation &amp; Software Extensions</h3>
        <ul>
          <li><strong>Original Innovation:</strong> Pedestrian-activated control, vehicle-aware danger detection, combined visual &amp; audio warnings, low-cost design, upgradeable ESP32 architecture.</li>
          <li><strong>Software Extensions:</strong> AI Vision Center (OpenCV/YOLO), 3D/2D Digital Twin, Rule-based Risk Analysis, Incident Management, Analytics Dashboard.</li>
          <li><strong>Proposed Future Extensions (Not Completed):</strong> Solar power, calibrated vehicle speed measurement, Wi-Fi network dashboard, radar/IR sensors, multi-school monitoring.</li>
        </ul>
      ` + footer('Page 1 of 1');
    } else if (key === 'impact') {
      body = `
        <h3>Beneficiaries &amp; Conceptual Social Impact</h3>
        <p><strong>Primary Beneficiaries:</strong> School students (especially Classes VI–VIII), parents, teachers, drivers, hospital visitors, elderly pedestrians, and the wider community.</p>
        <table class="export-table">
          <tr><th>Social Value</th><td>Structured crossing support and heightened driver awareness outside school gates.</td></tr>
          <tr><th>Economic Value</th><td>Affordable ₹1,500–2,500 prototype design suitable for local maintenance.</td></tr>
          <tr><th>Educational Value</th><td>Hands-on STEM learning across electronics, IoT, coding, and AI vision.</td></tr>
        </table>
        <p style="margin-top:10px"><em>Note: Any impact simulator outputs are hypothetical illustrations and do not represent measured real-world accident reduction statistics.</em></p>
      ` + footer('Page 1 of 1');
    } else if (key === 'roadmap') {
      body = `
        <h3>Phased Implementation Roadmap</h3>
        <table class="export-table">
          <thead><tr><th>Phase</th><th>Milestone</th></tr></thead>
          <tbody>
            <tr><td>Phase 1</td><td>Prototype testing on a model road</td></tr>
            <tr><td>Phase 2</td><td>Feedback from students, teachers, and drivers</td></tr>
            <tr><td>Phase 3</td><td>Proposed school-gate pilot with principal &amp; traffic-authority permission</td></tr>
            <tr><td>Phase 4</td><td>Improvement of sensor reliability and environmental protection</td></tr>
            <tr><td>Phase 5</td><td>Potential expansion to other schools</td></tr>
            <tr><td>Phase 6</td><td>Potential adoption at hospitals, markets, and other busy crossings</td></tr>
          </tbody>
        </table>
        <p style="margin-top:10px"><strong>Potential Adoption Partners (Proposed, Not Formally Approved):</strong> Kendriya Vidyalaya Sangathan, Municipal corporations, Traffic police, Hospitals, Road safety departments, Smart city projects, RWAs, CSR programmes, NGOs.</p>
      ` + footer('Page 1 of 1');
    } else if (key === 'incidents') {
      const rows = st.incidents.length
        ? st.incidents.map(inc => `
            <tr>
              <td>${esc(inc.id)}${inc.isDemo ? ' [DEMO]' : ''}</td>
              <td>${esc(inc.dateTime)}</td>
              <td>${esc(inc.severity)}</td>
              <td>${esc(inc.source)}</td>
              <td>${esc(inc.distance)}</td>
              <td>${esc(inc.description)}</td>
              <td>${esc(inc.status)}</td>
            </tr>
          `).join('')
        : '<tr><td colspan="7" style="text-align:center">No incidents have been recorded in the current application history. (No fabricated records inserted.)</td></tr>';
      body = `
        <h3>Actual Recorded Incident History (${st.incidents.length} record${st.incidents.length === 1 ? '' : 's'})</h3>
        <table class="export-table">
          <thead><tr><th>ID</th><th>Date &amp; Time</th><th>Severity</th><th>Source</th><th>Distance</th><th>Description</th><th>Status</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      ` + footer('Page 1 of 1');
    }

    return header + body;
  }

  const SafeCrossExport = {
    preview(key) {
      currentReportKey = REPORT_META[key] ? key : 'overview';
      document.querySelectorAll('[data-export-key]').forEach(b => b.classList.toggle('active-toggle', b.dataset.exportKey === currentReportKey));
      const box = $('exportPreviewDoc');
      if (box) box.innerHTML = buildReportHTML(currentReportKey);
    },

    printCurrent() {
      this.preview(currentReportKey);
      global.print();
    },

    getCurrentKey() {
      return currentReportKey;
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    SafeCrossInnovation.selectArchNode('proc-esp');
    SafeCrossInnovation.selectPin('s1');
    applyWorkflowStep(1, false);
    SafeCrossInnovation.updateImpact();
    SafeCrossInnovation.updateCost();
    SafeCrossQA.render();
    SafeCrossExport.preview('overview');
  });

  global.SafeCrossInnovation = SafeCrossInnovation;
  global.SafeCrossQA = SafeCrossQA;
  global.SafeCrossExport = SafeCrossExport;
})(window);
