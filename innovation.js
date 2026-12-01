/* ==========================================================================
   SAFECROSS — FINAL INNOVATION EDITION
   Competition Presentation, Architecture Explorer, Calculators,
   13-Slide Judge Presentation Mode, Q&A Prep & Branded Export Centre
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
  // MODULE 12: FULL-SCREEN 13-SLIDE JUDGE PRESENTATION MODE
  // ========================================================================
  const JUDGE_SLIDES = [
    {
      num: 1,
      kicker: 'SEWA FIRST INNOVATION CHALLENGE · THEME 5: SURAKSHIT BHARAT · TRACK A',
      title: 'SAFECROSS',
      subtitle: 'Smart School-Zone Road Safety System',
      body: `
        <p class="slide-lead">"Intelligent Technology. Safer Crossings. Better Communities."</p>
        <div class="slide-meta-grid">
          <div class="slide-stat-box"><span>Organisation</span><strong>PM SHRI Kendriya Vidyalaya ASC Centre(S), Bengaluru</strong></div>
          <div class="slide-stat-box"><span>Competition</span><strong>Sewa First Innovation Challenge – Sewa Sankalp Abhiyan</strong></div>
          <div class="slide-stat-box"><span>Theme &amp; Track</span><strong>Theme 5: Surakshit Bharat · Track A (Product / Tech Solution)</strong></div>
          <div class="slide-stat-box"><span>Core Platform</span><strong>ESP32 Hardware Concept + AI Vision + Digital Twin</strong></div>
        </div>`
    },
    {
      num: 2,
      kicker: 'SLIDE 02 · PROBLEM STATEMENT',
      title: 'The School-Zone Road Safety Problem',
      subtitle: 'Why students face daily risk outside school gates',
      body: `
        <div class="slide-two-col">
          <div class="slide-panel">
            <h4>Observed School-Zone Challenges</h4>
            <ul class="slide-list">
              <li>Lack of controlled pedestrian crossings near school gates.</li>
              <li>Vehicles may fail to slow down or yield in time.</li>
              <li>Mixed traffic conditions (cars, two-wheelers, buses, bicycles).</li>
              <li>Heightened risk for younger children (especially Classes VI–VIII and primary students).</li>
              <li>High cost of commercial smart-traffic infrastructure limits deployment.</li>
            </ul>
          </div>
          <div class="slide-panel accent-amber">
            <h4>The Core Gap</h4>
            <p>Static painted zebra crossings and warning boards do not actively alert distracted drivers or warn students when an approaching vehicle fails to stop.</p>
          </div>
        </div>`
    },
    {
      num: 3,
      kicker: 'SLIDE 03 · PROPOSED SOLUTION',
      title: 'The SafeCross Solution',
      subtitle: 'Responsive, affordable, vehicle-aware pedestrian protection',
      body: `
        <div class="slide-two-col">
          <div class="slide-panel">
            <h4>Core Hardware Concept</h4>
            <ul class="slide-list">
              <li><strong>Pedestrian Push-Button (GPIO 4)</strong> for on-demand crossing requests.</li>
              <li><strong>Traffic LEDs (GPIO 25/26/27)</strong> displaying Green, Yellow, Red &amp; Flashing Red.</li>
              <li><strong>Warning Buzzer (GPIO 23)</strong> providing audio alerts for drivers and students.</li>
              <li><strong>Dual Ultrasonic Sensors (GPIO 5/18 &amp; 19/21)</strong> monitoring both lanes.</li>
              <li><strong>ESP32 Controller</strong> coordinating deterministic timing and safety logic.</li>
            </ul>
          </div>
          <div class="slide-panel accent-cyan">
            <h4>Before vs. After SafeCross</h4>
            <p><strong>Before:</strong> Uncontrolled crossing, no vehicle warning, no danger detection.</p>
            <p style="margin-top:10px"><strong>After:</strong> Student triggers RED signal → Sensors verify approaching vehicles → Immediate flashing red + fast buzzer alert if a vehicle enters &le; 100 cm.</p>
          </div>
        </div>`
    },
    {
      num: 4,
      kicker: 'SLIDE 04 · SYSTEM WORKFLOW',
      title: 'How SafeCross Works',
      subtitle: 'Deterministic 6-step crossing & danger-response cycle',
      body: `
        <div class="slide-steps-grid">
          <div class="slide-step"><span>01</span><strong>Normal Flow</strong><p>Green signal active; ultrasonic sensors monitor both lanes.</p></div>
          <div class="slide-step"><span>02</span><strong>Button Press</strong><p>Student presses crossing button (GPIO 4).</p></div>
          <div class="slide-step"><span>03</span><strong>RED + Buzzer</strong><p>Signal turns RED; buzzer sounds; 10s timer starts.</p></div>
          <div class="slide-step"><span>04</span><strong>Lane Scan</strong><p>Ultrasonic sensors track vehicle distance in real time.</p></div>
          <div class="slide-step"><span>05</span><strong>Danger Alert</strong><p>Vehicle &le; 100 cm triggers flashing RED + fast buzzer + log.</p></div>
          <div class="slide-step"><span>06</span><strong>Safe Reset</strong><p>Crossing timer completes and traffic returns to GREEN.</p></div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-primary" onclick="SafeCrossEngine.requestCrossing()">Trigger Live Crossing Now</button>
          <button class="btn btn-danger" onclick="SafeCrossEngine.simDangerScenario()">Trigger Live Danger Alert</button>
        </div>`
    },
    {
      num: 5,
      kicker: 'SLIDE 05 · HARDWARE & ESP32 ARCHITECTURE',
      title: 'Proposed ESP32 Hardware Architecture',
      subtitle: 'Concept-document pinout with electrical safety engineering',
      body: `
        <div class="slide-two-col">
          <div class="slide-panel">
            <table class="data-table">
              <thead><tr><th>Component</th><th>Proposed GPIO</th></tr></thead>
              <tbody>
                <tr><td>Pedestrian Push-Button</td><td class="mono">GPIO 4</td></tr>
                <tr><td>Red / Yellow / Green LEDs</td><td class="mono">GPIO 25 / 26 / 27</td></tr>
                <tr><td>Warning Buzzer</td><td class="mono">GPIO 23</td></tr>
                <tr><td>Ultrasonic Sensor 1 (TRIG/ECHO)</td><td class="mono">GPIO 5 / 18</td></tr>
                <tr><td>Ultrasonic Sensor 2 (TRIG/ECHO)</td><td class="mono">GPIO 19 / 21</td></tr>
                <tr><td>Power Supply</td><td class="mono">5V USB / Power Bank (VIN/GND)</td></tr>
              </tbody>
            </table>
          </div>
          <div class="slide-panel accent-amber">
            <h4>Electrical Safety &amp; Transparency</h4>
            <p>HC-SR04 ECHO outputs <strong>5V</strong>. A resistive voltage divider (e.g., 1 kΩ + 2 kΩ) steps this down to protect the ESP32 <strong>3.3V</strong> GPIO input.</p>
            <p style="margin-top:10px">Note: Web dashboard runs in clearly labeled <strong>Simulation Mode</strong> when physical ESP32 hardware is not attached.</p>
          </div>
        </div>`
    },
    {
      num: 6,
      kicker: 'SLIDE 06 · AI VISION INTELLIGENCE',
      title: 'AI Vision Center Demonstration',
      subtitle: 'Local computer vision with strict privacy & honest status indicators',
      body: `
        <div class="slide-two-col">
          <div class="slide-panel">
            <h4>Capabilities &amp; Ethics</h4>
            <ul class="slide-list">
              <li>Supports authorized local webcam + Flask OpenCV/YOLO backend (<code>person, car, motorcycle, bus, truck, bicycle</code>).</li>
              <li>Configurable virtual school-zone ROI with zone occupancy status.</li>
              <li>Privacy-first: local processing, no facial recognition, no identity tracking, no default footage storage.</li>
              <li>Explicitly labeled <strong>Simulated Vision Demo</strong> when no <code>.pt</code> weights or camera are present.</li>
            </ul>
            <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-cyan" onclick="SafeCrossVision.setSimScenario('both')">Run Vision Demo Frame</button>
              <button class="btn" onclick="SafeCrossDeck.close(); showPage('vision')">Open AI Vision Center</button>
            </div>
          </div>
          <div class="slide-panel accent-cyan">
            <h4>Live Vision State</h4>
            <div id="deckVisionStatus" style="font-size:0.9rem;line-height:1.7"></div>
          </div>
        </div>`
    },
    {
      num: 7,
      kicker: 'SLIDE 07 · DIGITAL TWIN ENGINE',
      title: 'Interactive School-Zone Digital Twin',
      subtitle: 'Synchronized 3D / 2D virtual twin connected to SafeCrossEngine',
      body: `
        <div class="slide-two-col">
          <div class="slide-panel">
            <h4>Single Source of Truth</h4>
            <ul class="slide-list">
              <li>3D interactive school campus, road lanes, zebra crossing, signal mast, and dual ultrasonic cones.</li>
              <li>Supports Cars, School Buses, Motorcycles, and Bicycles across two lanes.</li>
              <li>Synchronized live with dashboard traffic lights, countdown, and danger alerts.</li>
              <li>Interactive camera orbit, zoom, 2D/3D toggle, and layer controls.</li>
            </ul>
            <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-primary" onclick="SafeCrossTwin.runScenario('danger')">Run Twin Danger Scenario</button>
              <button class="btn" onclick="SafeCrossDeck.close(); showPage('digital-twin')">Open 3D Digital Twin</button>
            </div>
          </div>
          <div class="slide-panel accent-cyan">
            <h4>Live Synchronized Twin Telemetry</h4>
            <div id="deckTwinStatus" style="font-size:0.9rem;line-height:1.7"></div>
          </div>
        </div>`
    },
    {
      num: 8,
      kicker: 'SLIDE 08 · INNOVATION & DIFFERENTIATION',
      title: 'Innovation & Unique Features',
      subtitle: 'Original hardware concept + modern software extensions',
      body: `
        <div class="slide-two-col">
          <div class="slide-panel">
            <h4>Original Concept Innovation</h4>
            <ul class="slide-list">
              <li>Pedestrian-activated traffic control instead of blind timers.</li>
              <li>Vehicle-aware danger detection using dual ultrasonic sensors.</li>
              <li>Combined visual (flashing LED) and audio (buzzer) alerts.</li>
              <li>Low-cost modular build using off-the-shelf components.</li>
              <li>Upgradeable ESP32 architecture for future solar &amp; IoT expansion.</li>
            </ul>
          </div>
          <div class="slide-panel accent-cyan">
            <h4>SafeCross 3.0 Software Extensions</h4>
            <ul class="slide-list">
              <li>AI Vision Center for vehicle/pedestrian ROI detection.</li>
              <li>Interactive 3D / 2D Digital Twin simulation.</li>
              <li>Transparent rule-based Risk Analysis engine.</li>
              <li>Real-time Alert Centre, Incident Audit Log &amp; Analytics.</li>
            </ul>
          </div>
        </div>`
    },
    {
      num: 9,
      kicker: 'SLIDE 09 · COST & AFFORDABILITY',
      title: 'Estimated Cost & Affordability',
      subtitle: 'Approximate estimates from the SafeCross Concept Document',
      body: `
        <div class="slide-two-col">
          <div class="slide-panel">
            <table class="data-table">
              <thead><tr><th>Prototype Component</th><th>Approx. Estimate</th></tr></thead>
              <tbody>
                <tr><td>ESP32 Microcontroller Board</td><td class="mono">₹500–700</td></tr>
                <tr><td>Ultrasonic Sensors (×2)</td><td class="mono">₹150–250</td></tr>
                <tr><td>Traffic LEDs &amp; Resistors</td><td class="mono">₹50–100</td></tr>
                <tr><td>Buzzer &amp; Push-Button</td><td class="mono">₹50–100</td></tr>
                <tr><td>Breadboard, Wires, Power &amp; Enclosure</td><td class="mono">₹300–600</td></tr>
                <tr><td><strong>Total Prototype Cost</strong></td><td class="mono" style="color:var(--cyan)"><strong>≈ ₹1,500–2,500</strong></td></tr>
              </tbody>
            </table>
          </div>
          <div class="slide-panel accent-cyan">
            <h4>Deployment Economics</h4>
            <p><strong>Prototype Build:</strong> ≈ ₹1,500–2,500 per bench/model unit.</p>
            <p style="margin-top:10px"><strong>Proposed Future Outdoor Installation:</strong> ≈ ₹5,000–10,000 per school-gate site (weatherproof housing, poles, high-brightness lamps &amp; power).</p>
            <p style="margin-top:10px;font-size:0.8rem;color:var(--text-muted)">All figures are approximate estimates from the concept document, not supplier quotes.</p>
          </div>
        </div>`
    },
    {
      num: 10,
      kicker: 'SLIDE 10 · SOCIAL IMPACT',
      title: 'Beneficiaries & Community Value',
      subtitle: 'Designed for safer school crossings and STEM empowerment',
      body: `
        <div class="slide-steps-grid">
          <div class="slide-step"><span>01</span><strong>Students (Classes VI–VIII+)</strong><p>Structured, visible crossing support outside school gates.</p></div>
          <div class="slide-step"><span>02</span><strong>Parents &amp; Teachers</strong><p>Greater confidence and safer dismissal supervision.</p></div>
          <div class="slide-step"><span>03</span><strong>Drivers &amp; Commuters</strong><p>Clear visual/audio warnings in congested school zones.</p></div>
          <div class="slide-step"><span>04</span><strong>Hospitals &amp; Elderly</strong><p>Transferable concept for clinics and senior crossings.</p></div>
          <div class="slide-step"><span>05</span><strong>Economic Value</strong><p>Affordable components enabling local school maintenance.</p></div>
          <div class="slide-step"><span>06</span><strong>STEM Learning</strong><p>Hands-on electronics, IoT, coding &amp; AI education.</p></div>
        </div>`
    },
    {
      num: 11,
      kicker: 'SLIDE 11 · ROADMAP & SCALABILITY',
      title: 'Phased Implementation Roadmap',
      subtitle: 'Responsible progression from model testing to community pilots',
      body: `
        <div class="slide-steps-grid">
          <div class="slide-step"><span>P1</span><strong>Model Road Testing</strong><p>Bench &amp; tabletop prototype validation.</p></div>
          <div class="slide-step"><span>P2</span><strong>Stakeholder Feedback</strong><p>Inputs from students, teachers &amp; drivers.</p></div>
          <div class="slide-step"><span>P3</span><strong>School-Gate Pilot</strong><p>Proposed pilot with principal &amp; traffic authority permission.</p></div>
          <div class="slide-step"><span>P4</span><strong>Weatherproofing</strong><p>Sensor reliability, enclosure &amp; filtering upgrades.</p></div>
          <div class="slide-step"><span>P5</span><strong>Multi-School Scale</strong><p>Potential expansion across school clusters.</p></div>
          <div class="slide-step"><span>P6</span><strong>Public Crossings</strong><p>Potential adoption near hospitals &amp; markets.</p></div>
        </div>`
    },
    {
      num: 12,
      kicker: 'SLIDE 12 · LIMITATIONS & FUTURE SCOPE',
      title: 'Engineering Transparency & Next Steps',
      subtitle: 'Honest separation of implemented, simulated, and planned capabilities',
      body: `
        <div class="slide-two-col">
          <div class="slide-panel accent-amber">
            <h4>Known Limitations</h4>
            <ul class="slide-list">
              <li>Ultrasonic sensor range is ~2–4 metres.</li>
              <li>Rain, dust, and mounting angle can affect ultrasonic readings.</li>
              <li>Sensor failure protection &amp; false-alert filtering need further development.</li>
              <li>Supports road safety monitoring but never replaces traffic police or driver discipline.</li>
            </ul>
          </div>
          <div class="slide-panel accent-cyan">
            <h4>Planned Future Extensions</h4>
            <ul class="slide-list">
              <li>Solar power system for off-grid school gates.</li>
              <li>Calibrated vehicle speed measurement.</li>
              <li>Live Wi-Fi monitoring network across schools.</li>
              <li>Weather-resilient radar or IR sensors.</li>
            </ul>
          </div>
        </div>`
    },
    {
      num: 13,
      kicker: 'SLIDE 13 · CONCLUSION',
      title: 'SafeCross — Surakshit Bharat',
      subtitle: 'Intelligent Technology. Safer Crossings. Better Communities.',
      body: `
        <div class="slide-panel" style="text-align:center;padding:28px">
          <h3 style="color:var(--cyan);font-size:1.35rem;margin-bottom:10px">Thank You, Judges &amp; Evaluators</h3>
          <p style="max-width:720px;margin:0 auto 18px;color:var(--text-secondary)">
            SafeCross combines an affordable ₹1,500–2,500 ESP32 hardware concept with AI Vision awareness, a synchronized 3D Digital Twin, and transparent risk analytics to make school-zone crossings safer.
          </p>
          <p style="font-size:0.85rem;color:var(--text-muted)">
            PM SHRI Kendriya Vidyalaya ASC Centre(S), Bengaluru · Sewa First Innovation Challenge – Sewa Sankalp Abhiyan
          </p>
          <div style="margin-top:20px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
            <button class="btn btn-primary" onclick="SafeCrossDeck.close(); SafeCrossEngine.startPresentationMode()">Run 16-Step Live AI Simulation</button>
            <button class="btn btn-cyan" onclick="SafeCrossDeck.close(); showPage('qa')">Open Judge Q&amp;A Prep</button>
            <button class="btn" onclick="SafeCrossDeck.close(); showPage('export-centre')">Export Judge PDFs</button>
          </div>
        </div>`
    }
  ];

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
  // JUDGE 13-SLIDE PRESENTATION MODE CONTROLLER
  // ========================================================================
  let deckIndex = 0;
  let deckAutoTimer = null;
  let deckTimerInterval = null;
  let deckStartedAt = 0;

  const SafeCrossDeck = {
    open(startSlide) {
      deckIndex = typeof startSlide === 'number' ? Math.max(0, Math.min(JUDGE_SLIDES.length - 1, startSlide)) : 0;
      const overlay = $('judgeDeckOverlay');
      if (!overlay) return;
      overlay.classList.add('open');
      deckStartedAt = Date.now();
      if (deckTimerInterval) clearInterval(deckTimerInterval);
      deckTimerInterval = setInterval(() => {
        const sec = Math.floor((Date.now() - deckStartedAt) / 1000);
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        if ($('deckTimer')) $('deckTimer').textContent = `${mm}:${ss}`;
      }, 1000);
      this.renderSlide();
    },

    close() {
      this.stopAuto();
      if (deckTimerInterval) {
        clearInterval(deckTimerInterval);
        deckTimerInterval = null;
      }
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      const overlay = $('judgeDeckOverlay');
      if (overlay) overlay.classList.remove('open');
    },

    next() {
      if (deckIndex < JUDGE_SLIDES.length - 1) {
        deckIndex++;
        this.renderSlide();
      } else {
        this.stopAuto();
      }
    },

    prev() {
      if (deckIndex > 0) {
        deckIndex--;
        this.renderSlide();
      }
    },

    goTo(idx) {
      deckIndex = Math.max(0, Math.min(JUDGE_SLIDES.length - 1, idx));
      this.renderSlide();
    },

    toggleFullscreen() {
      const overlay = $('judgeDeckOverlay');
      if (!overlay) return;
      if (!document.fullscreenElement) {
        if (overlay.requestFullscreen) overlay.requestFullscreen().catch(() => {});
      } else if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    },

    toggleAuto() {
      if (deckAutoTimer) {
        this.stopAuto();
        return;
      }
      if ($('deckAutoBtn')) $('deckAutoBtn').textContent = 'Pause Walkthrough';
      deckAutoTimer = setInterval(() => {
        if (deckIndex >= JUDGE_SLIDES.length - 1) {
          this.stopAuto();
        } else {
          this.next();
        }
      }, 6500);
    },

    stopAuto() {
      if (deckAutoTimer) {
        clearInterval(deckAutoTimer);
        deckAutoTimer = null;
      }
      if ($('deckAutoBtn')) $('deckAutoBtn').textContent = 'Auto Walkthrough';
    },

    renderSlide() {
      const s = JUDGE_SLIDES[deckIndex];
      if (!s) return;
      if ($('deckKicker')) $('deckKicker').textContent = s.kicker;
      if ($('deckTitle')) $('deckTitle').textContent = s.title;
      if ($('deckSubtitle')) $('deckSubtitle').textContent = s.subtitle;
      if ($('deckBody')) $('deckBody').innerHTML = s.body;
      if ($('deckCounter')) $('deckCounter').textContent = `Slide ${s.num} / ${JUDGE_SLIDES.length}`;
      if ($('deckProgress')) $('deckProgress').style.width = `${Math.round((s.num / JUDGE_SLIDES.length) * 100)}%`;
      if ($('deckPrevBtn')) $('deckPrevBtn').disabled = deckIndex === 0;
      if ($('deckNextBtn')) $('deckNextBtn').disabled = deckIndex === JUDGE_SLIDES.length - 1;

      this.syncLiveSlideTelemetry();
    },

    syncLiveSlideTelemetry() {
      const st = engine.state;
      if ($('deckVisionStatus')) {
        const v = st.vision;
        $('deckVisionStatus').innerHTML = `
          <div><strong>Mode:</strong> ${v.mode === 'LIVE_CAMERA' && v.modelAvailable ? 'Live YOLO Camera' : 'Simulated Vision Demo'}</div>
          <div><strong>Model:</strong> ${esc(v.modelName || 'None loaded (Simulation active)')}</div>
          <div><strong>Detections:</strong> ${v.counts.totalVehicles} vehicles · ${v.counts.person} pedestrians</div>
          <div><strong>Risk Category:</strong> <span class="badge badge-${st.risk.category === 'CRITICAL' ? 'red' : st.risk.category === 'WARNING' ? 'amber' : 'green'}">${st.risk.category}</span></div>
        `;
      }
      if ($('deckTwinStatus')) {
        $('deckTwinStatus').innerHTML = `
          <div><strong>Traffic Light:</strong> ${st.trafficLight.toUpperCase()}${st.flashingRed ? ' (FLASHING)' : ''}</div>
          <div><strong>Crossing:</strong> ${st.crossingActive ? 'Active (' + st.countdown + 's)' : 'Standby'}</div>
          <div><strong>Sensor 01 / 02:</strong> ${st.sensor1} cm / ${st.sensor2} cm</div>
          <div><strong>Vehicles in Twin:</strong> ${st.digitalTwin.vehicles.length}</div>
        `;
      }
    }
  };

  // Keyboard navigation for Judge Presentation Mode
  document.addEventListener('keydown', e => {
    const overlay = $('judgeDeckOverlay');
    if (!overlay || !overlay.classList.contains('open')) return;
    if (e.key === 'ArrowRight' || e.key === ' ') {
      e.preventDefault();
      SafeCrossDeck.next();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      SafeCrossDeck.prev();
    } else if (e.key === 'Escape') {
      SafeCrossDeck.close();
    } else if (e.key === 'f' || e.key === 'F') {
      SafeCrossDeck.toggleFullscreen();
    }
  });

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
  // MODULE 14: PROFESSIONAL EXPORT CENTRE (9 BRANDED REPORTS)
  // ========================================================================
  const REPORT_META = {
    overview: '1. Project Overview Report',
    architecture: '2. Technical Architecture Report',
    hardware: '3. Hardware Connection Reference',
    cost: '4. Cost & Affordability Breakdown',
    innovation: '5. Innovation Summary',
    impact: '6. Social Impact Report',
    roadmap: '7. Implementation & Scalability Roadmap',
    presentation: '8. Complete Judge Presentation PDF (13 Slides)',
    incidents: '9. Live Incident Report (Actual Application Records)'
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
    } else if (key === 'presentation') {
      body = JUDGE_SLIDES.map((s, idx) => `
        <div class="export-slide-block">
          <div style="font-size:0.72rem;font-weight:700;opacity:0.7">${esc(s.kicker)}</div>
          <h3 style="margin:4px 0">${s.num}. ${esc(s.title)} — <span style="font-weight:400">${esc(s.subtitle)}</span></h3>
          <div>${s.body}</div>
          ${footer(`Slide ${idx + 1} of ${JUDGE_SLIDES.length}`)}
        </div>
      `).join('');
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

  engine.subscribe(() => {
    const overlay = $('judgeDeckOverlay');
    if (overlay && overlay.classList.contains('open')) {
      SafeCrossDeck.syncLiveSlideTelemetry();
    }
  });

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
  global.SafeCrossDeck = SafeCrossDeck;
  global.SafeCrossQA = SafeCrossQA;
  global.SafeCrossExport = SafeCrossExport;
})(window);
