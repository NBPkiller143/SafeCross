/* ==========================================================================
   SAFECROSS 2.0 — Core Simulation, State Machine, Storage & Hardware Layer
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEYS = {
    SETTINGS: 'safecross_settings_v2',
    HISTORY: 'safecross_history_v2'
  };

  const DEFAULT_SETTINGS = {
    schoolName: 'PM SHRI Kendriya Vidyalaya ASC Centre(S), Bengaluru',
    systemName: 'SafeCross',
    dangerThreshold: 100,
    crossingDuration: 10,
    browserNotifications: false,
    audioBuzzer: false,
    autoLogWarnings: true,
    defaultVehicleSpeed: 2,
    ambientJitter: true,
    compactDensity: false,
    showRoadGrid: true,
    hardwareEndpoint: 'ws://192.168.4.1/ws'
  };

  // Sample dataset ONLY shown when explicitly viewed in DEMO preview mode
  const SAMPLE_DEMO_ANALYTICS = {
    isDemo: true,
    hourlyRequests: [2, 5, 9, 4, 3, 7, 11, 6],
    hourlyLabels: ['07:30', '08:00', '08:30', '09:00', '12:30', '13:30', '14:30', '15:30'],
    dailyActivity: [18, 24, 21, 27, 22, 11, 14],
    dailyLabels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    safeCount: 38,
    dangerCount: 4,
    s1Detections: 26,
    s2Detections: 19,
    avgDistance: 184
  };

  // ========================================================================
  // 1. STORAGE LAYER
  // ========================================================================
  const SafeCrossStorage = {
    loadSettings() {
      try {
        if (typeof localStorage === 'undefined') return { ...DEFAULT_SETTINGS };
        const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
        if (!raw) return { ...DEFAULT_SETTINGS };
        return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
      } catch (err) {
        console.warn('SafeCrossStorage.loadSettings fallback:', err);
        return { ...DEFAULT_SETTINGS };
      }
    },

    saveSettings(settings) {
      try {
        if (typeof localStorage === 'undefined') return false;
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
        return true;
      } catch (err) {
        console.warn('SafeCrossStorage.saveSettings error:', err);
        return false;
      }
    },

    loadHistory() {
      const empty = {
        totalRequests: 0,
        safeCrossings: 0,
        totalDanger: 0,
        sensorDetections: 0,
        s1Detections: 0,
        s2Detections: 0,
        distanceSamples: [],
        distanceSampleLogs: [],
        requestTimestamps: [],
        alerts: [],
        incidents: [],
        incidentSeq: 1001,
        alertSeq: 1
      };
      try {
        if (typeof localStorage === 'undefined') return empty;
        const raw = localStorage.getItem(STORAGE_KEYS.HISTORY);
        if (!raw) return empty;
        const parsed = JSON.parse(raw);
        return {
          totalRequests: Number(parsed.totalRequests) || 0,
          safeCrossings: Number(parsed.safeCrossings) || 0,
          totalDanger: Number(parsed.totalDanger) || 0,
          sensorDetections: Number(parsed.sensorDetections) || 0,
          s1Detections: Number(parsed.s1Detections) || 0,
          s2Detections: Number(parsed.s2Detections) || 0,
          distanceSamples: Array.isArray(parsed.distanceSamples) ? parsed.distanceSamples.slice(-500) : [],
          distanceSampleLogs: Array.isArray(parsed.distanceSampleLogs) ? parsed.distanceSampleLogs.slice(-500) : [],
          requestTimestamps: Array.isArray(parsed.requestTimestamps) ? parsed.requestTimestamps.slice(-500) : [],
          alerts: Array.isArray(parsed.alerts) ? parsed.alerts.slice(0, 200) : [],
          incidents: Array.isArray(parsed.incidents) ? parsed.incidents.slice(0, 200) : [],
          incidentSeq: Number(parsed.incidentSeq) || 1001,
          alertSeq: Number(parsed.alertSeq) || 1
        };
      } catch (err) {
        console.warn('SafeCrossStorage.loadHistory fallback:', err);
        return empty;
      }
    },

    saveHistory(history) {
      try {
        if (typeof localStorage === 'undefined') return false;
        localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history));
        return true;
      } catch (err) {
        console.warn('SafeCrossStorage.saveHistory error:', err);
        return false;
      }
    },

    clearHistory() {
      try {
        if (typeof localStorage === 'undefined') return false;
        localStorage.removeItem(STORAGE_KEYS.HISTORY);
        return true;
      } catch (err) {
        return false;
      }
    }
  };

  // ========================================================================
  // 2. HARDWARE ABSTRACTION LAYER (Simulation vs Future Real ESP32 Link)
  // ========================================================================
  const SafeCrossHardware = {
    mode: 'SIMULATION', // 'SIMULATION' | 'HARDWARE'
    controllerConnected: false,
    wifiStatus: 'Not Linked (Local Sim)',
    signalRssi: null,
    wsSocket: null,
    wsStatus: 'DISCONNECTED', // 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'ERROR'
    serialLog: [],
    lastCommunication: null,
    hardwareError: null,
    pins: [
      { component: 'Pedestrian Push Button', gpio: 'GPIO 4', direction: 'INPUT_PULLUP', notes: 'Active LOW trigger for crossing request' },
      { component: 'Traffic Red LED', gpio: 'GPIO 25', direction: 'OUTPUT', notes: 'Stop signal + flashing alert' },
      { component: 'Traffic Yellow LED', gpio: 'GPIO 26', direction: 'OUTPUT', notes: 'Caution / transition signal' },
      { component: 'Traffic Green LED', gpio: 'GPIO 27', direction: 'OUTPUT', notes: 'Normal traffic flow' },
      { component: 'Warning Buzzer', gpio: 'GPIO 23', direction: 'OUTPUT (PWM)', notes: 'Pulse alert on crossing & rapid beep on danger' },
      { component: 'Ultrasonic Sensor 1 — TRIG', gpio: 'GPIO 5', direction: 'OUTPUT', notes: 'West approach lane trigger pulse (10µs)' },
      { component: 'Ultrasonic Sensor 1 — ECHO', gpio: 'GPIO 18', direction: 'INPUT (3.3V)', notes: 'Requires 5V → 3.3V voltage divider' },
      { component: 'Ultrasonic Sensor 2 — TRIG', gpio: 'GPIO 19', direction: 'OUTPUT', notes: 'East approach lane trigger pulse (10µs)' },
      { component: 'Ultrasonic Sensor 2 — ECHO', gpio: 'GPIO 21', direction: 'INPUT (3.3V)', notes: 'Requires 5V → 3.3V voltage divider' }
    ],

    appendSerialLog(direction, line) {
      this.serialLog.unshift({
        time: new Date().toLocaleTimeString('en-GB'),
        direction,
        line
      });
      if (this.serialLog.length > 80) this.serialLog.length = 80;
    },

    requestHardwareMode(endpoint) {
      this.mode = 'HARDWARE';
      this.controllerConnected = false;
      this.wifiStatus = 'Awaiting ESP32 Handshake';
      this.hardwareError = 'No physical ESP32 detected at ' + (endpoint || 'configured port') + '. Readings paused until hardware responds.';
      return {
        connected: false,
        message: this.hardwareError
      };
    },

    connectWebSocket(endpoint) {
      const targetUrl = (endpoint || settings.hardwareEndpoint || 'ws://192.168.4.1/ws').trim();
      this.disconnectWebSocket(true);
      this.wsStatus = 'CONNECTING';
      this.wifiStatus = 'Connecting to ' + targetUrl;
      this.hardwareError = null;
      this.appendSerialLog('SYS', 'Attempting WebSocket connection to ' + targetUrl + ' ...');
      notifyUI('hardwareTest');

      if (typeof WebSocket === 'undefined') {
        this.wsStatus = 'ERROR';
        this.wifiStatus = 'WebSocket Unsupported';
        this.hardwareError = 'WebSocket client not available in this environment.';
        this.appendSerialLog('ERR', this.hardwareError);
        notifyUI('hardwareTest');
        return false;
      }

      try {
        const ws = new WebSocket(targetUrl);
        this.wsSocket = ws;
        ws.onopen = () => {
          this.mode = 'HARDWARE';
          this.wsStatus = 'CONNECTED';
          this.controllerConnected = true;
          this.wifiStatus = 'Connected (' + targetUrl + ')';
          this.signalRssi = -54;
          this.lastCommunication = new Date().toISOString();
          this.hardwareError = null;
          this.appendSerialLog('SYS', 'Connected to ESP32 WebSocket telemetry stream.');
          notifyUI('hardwareTest');
        };
        ws.onmessage = evt => {
          const raw = String(evt.data || '');
          this.appendSerialLog('RX', raw);
          try {
            const pkt = JSON.parse(raw);
            this.ingestTelemetryPacket(pkt);
          } catch (_) {
            // Non-JSON serial line logged as-is
          }
          notifyUI('hardwareTest');
        };
        ws.onerror = () => {
          this.wsStatus = 'ERROR';
          this.controllerConnected = false;
          this.signalRssi = null;
          this.wifiStatus = 'Connection Failed';
          this.hardwareError = 'Unable to reach ESP32 at ' + targetUrl + '. Ensure device is powered on and on the same network.';
          this.appendSerialLog('ERR', 'WebSocket connection failed: ' + targetUrl);
          notifyUI('hardwareTest');
        };
        ws.onclose = () => {
          if (this.wsStatus === 'CONNECTED') {
            this.wsStatus = 'DISCONNECTED';
            this.wifiStatus = 'Disconnected';
          }
          this.controllerConnected = false;
          this.signalRssi = null;
          this.wsSocket = null;
          notifyUI('hardwareTest');
        };
        return true;
      } catch (err) {
        this.wsStatus = 'ERROR';
        this.hardwareError = 'Invalid WebSocket URL: ' + err.message;
        this.appendSerialLog('ERR', this.hardwareError);
        notifyUI('hardwareTest');
        return false;
      }
    },

    disconnectWebSocket(silent) {
      if (this.wsSocket) {
        try { this.wsSocket.close(); } catch (_) {}
        this.wsSocket = null;
      }
      this.wsStatus = 'DISCONNECTED';
      this.controllerConnected = false;
      this.signalRssi = null;
      if (!silent) {
        this.wifiStatus = this.mode === 'SIMULATION' ? 'Simulated Local Loop' : 'Disconnected';
        this.appendSerialLog('SYS', 'WebSocket disconnected.');
        notifyUI('hardwareTest');
      }
    },

    sendCommand(cmd) {
      if (this.wsSocket && this.wsStatus === 'CONNECTED') {
        try {
          this.wsSocket.send(cmd);
          this.appendSerialLog('TX', cmd);
          return true;
        } catch (err) {
          this.appendSerialLog('ERR', 'Send failed: ' + err.message);
          return false;
        }
      }
      this.appendSerialLog('TX (SIM)', cmd + ' [No physical ESP32 linked — executed on simulation model]');
      return false;
    },

    setSimulationMode() {
      this.disconnectWebSocket(true);
      this.mode = 'SIMULATION';
      this.controllerConnected = false;
      this.wifiStatus = 'Simulated Local Loop';
      this.hardwareError = null;
      this.lastCommunication = new Date().toISOString();
    },

    // Ready-to-wire hook for future WebSocket/REST/Serial ESP32 telemetry
    ingestTelemetryPacket(packet) {
      if (!packet || typeof packet !== 'object') return false;
      this.lastCommunication = new Date().toISOString();
      this.controllerConnected = true;
      if (typeof packet.rssi === 'number') this.signalRssi = packet.rssi;
      this.wifiStatus = 'Connected (ESP32 Live)';
      this.hardwareError = null;
      if (typeof packet.sensor1 === 'number') state.sensor1 = Math.max(2, Math.min(400, packet.sensor1));
      if (typeof packet.sensor2 === 'number') state.sensor2 = Math.max(2, Math.min(400, packet.sensor2));
      if (packet.buttonPressed || packet.crossing === true) engine.requestCrossing();
      engine.evaluateSensors();
      return true;
    }
  };

  // ========================================================================
  // 3. APPLICATION STATE
  // ========================================================================
  const settings = SafeCrossStorage.loadSettings();
  const persisted = SafeCrossStorage.loadHistory();

  const state = {
    currentPage: 'showcase',
    simRunning: true,
    crossingActive: false,
    crossingTimerId: null,
    countdown: settings.crossingDuration,
    crossingDuration: settings.crossingDuration,
    dangerActive: false,
    dangerLoggedForCrossing: false,
    dangerThreshold: settings.dangerThreshold,
    cautionManual: false,

    // Sensors (raw + 5-sample median filter buffers)
    sensor1: 380,
    sensor2: 390,
    sensor1Buffer: [],
    sensor2Buffer: [],
    sensor1Online: true,
    sensor2Online: true,
    controllerOnline: true,
    targetSensor: 1,

    // Vehicle physics / animation
    vehicleActive: false,
    vehicleDist: 400,
    vehicleSpeed: settings.defaultVehicleSpeed, // 1=Slow, 2=Medium, 3=Fast
    vehicleScenario: 'idle', // 'idle' | 'safe' | 'approaching' | 'danger'
    vehicleTargetDist: 400,
    vehiclePhase: 'none', // 'approaching' | 'passed' | 'stopped' | 'retreating'
    pedestrianProgress: 0, // 0 waiting, 0..100 crossing

    // Signals
    trafficLight: 'green', // 'green' | 'yellow' | 'red'
    flashingRed: false,
    buzzer: false,
    buzzerMode: 'OFF', // 'OFF' | 'CROSSING' | 'DANGER'

    // Telemetry & Logs
    totalRequests: persisted.totalRequests,
    safeCrossings: persisted.safeCrossings,
    totalDanger: persisted.totalDanger,
    sensorDetections: persisted.sensorDetections,
    s1Detections: persisted.s1Detections,
    s2Detections: persisted.s2Detections,
    distanceSamples: persisted.distanceSamples,
    distanceSampleLogs: persisted.distanceSampleLogs,
    requestTimestamps: persisted.requestTimestamps,
    alerts: persisted.alerts,
    incidents: persisted.incidents,
    incidentSeq: persisted.incidentSeq,
    alertSeq: persisted.alertSeq,
    activityLog: [],

    // Filters & Analytics
    analyticsTimeframe: 'today',
    analyticsStartDate: new Date().toISOString().slice(0, 10),
    analyticsEndDate: new Date().toISOString().slice(0, 10),
    showSampleAnalyticsPreview: false,
    incidentFilter: 'all',
    incidentSearch: '',
    alertFilter: 'all',

    // Uptime & Presentation
    startTime: Date.now(),
    presentationMode: false,
    presentationPaused: false,
    presentationStep: 0,
    presentationCaption: '',
    presentationSnapshot: null,

    // SafeCross 3.0 — AI Vision State (Single Source of Truth)
    vision: {
      mode: 'SIMULATION', // 'SIMULATION' | 'LIVE_CAMERA'
      cameraActive: false,
      cameraStatus: 'Standby',
      selectedCameraId: '',
      backendOnline: false,
      opencvAvailable: false,
      modelAvailable: false,
      modelName: null,
      modelError: 'Checking local Flask AI backend...',
      processingStatus: 'Idle',
      processingMs: 0,
      recordingEnabled: false,
      simRunning: false,
      confidenceThreshold: 0.4,
      zone: { x: 0.22, y: 0.30, w: 0.56, h: 0.52 },
      detections: [],
      counts: {
        totalVehicles: 0,
        car: 0,
        motorcycle: 0,
        bus: 0,
        truck: 0,
        bicycle: 0,
        person: 0,
        currentObjects: 0
      },
      zoneOccupancy: {
        vehiclePresent: false,
        pedestrianPresent: false,
        occupiedCount: 0
      },
      history: []
    },

    // SafeCross 3.0 — Rule-Based Intelligent Risk Analysis
    risk: {
      category: 'SAFE', // 'SAFE' | 'WARNING' | 'CRITICAL'
      trigger: 'None',
      source: 'Rule-Based Fusion Engine',
      sensorReading: 'S1: 380 cm · S2: 390 cm',
      visionSummary: 'AI Vision standby',
      timestamp: new Date().toLocaleTimeString('en-GB'),
      explanation: 'No configured danger or warning condition detected across ultrasonic sensors and virtual school zone.',
      provenance: 'Rule-Based Assessment + Simulated Sensor Telemetry'
    },

    // SafeCross 3.0 — Digital Twin State
    digitalTwin: {
      viewMode: '3D', // '3D' | '2D'
      showSensors: true,
      showPaths: true,
      showDangerZones: true,
      showLabels: true,
      zoneLengthCm: 200,
      simSpeedMultiplier: 1,
      activeScenario: 'idle',
      cameraYaw: -0.58,
      cameraPitch: 0.62,
      cameraZoom: 1.0,
      vehicles: [],
      timeline: []
    }
  };

  // Optional lightweight Web Audio beep (only when user enables audioBuzzer)
  let audioCtx = null;
  let lastBeepAt = 0;
  function playBuzzerTone(freq, durationMs) {
    if (!settings.audioBuzzer) return;
    const now = Date.now();
    if (now - lastBeepAt < 350) return;
    lastBeepAt = now;
    try {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + durationMs / 1000);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + durationMs / 1000);
    } catch (_) {
      // Ignore audio restrictions silently
    }
  }

  function sendBrowserNotification(title, body) {
    if (!settings.browserNotifications) return;
    if (!('Notification' in global)) return;
    if (Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch (_) {}
    }
  }

  // ========================================================================
  // 4. PERSISTENCE HELPER (Respects Presentation Mode Isolation)
  // ========================================================================
  function persistCurrentHistory() {
    // Never overwrite genuine historical data while in Presentation Mode
    if (state.presentationMode) return;
    SafeCrossStorage.saveHistory({
      totalRequests: state.totalRequests,
      safeCrossings: state.safeCrossings,
      totalDanger: state.totalDanger,
      sensorDetections: state.sensorDetections,
      s1Detections: state.s1Detections,
      s2Detections: state.s2Detections,
      distanceSamples: state.distanceSamples.slice(-500),
      distanceSampleLogs: state.distanceSampleLogs.slice(-500),
      requestTimestamps: state.requestTimestamps.slice(-500),
      alerts: state.alerts.slice(0, 200),
      incidents: state.incidents.slice(0, 200),
      incidentSeq: state.incidentSeq,
      alertSeq: state.alertSeq
    });
  }

  // Subscribers notified on state change
  const listeners = new Set();
  function notifyUI(reason) {
    listeners.forEach(fn => {
      try { fn(state, settings, SafeCrossHardware, reason); } catch (e) { console.error(e); }
    });
  }

  // ========================================================================
  // 5. SIMULATION ENGINE & BUSINESS LOGIC
  // ========================================================================
  let vehicleAnimTimer = null;
  let warningCooldown = { 1: 0, 2: 0 };

  function classifyDistance(dist, online) {
    if (!online) return 'OFFLINE';
    if (dist <= state.dangerThreshold) return 'DANGER';
    if (dist <= state.dangerThreshold * 2) return 'WARNING';
    return 'SAFE';
  }

  /**
   * Compute median of a numeric array without mutating the original buffer.
   */
  function computeMedian(values) {
    if (!Array.isArray(values) || values.length === 0) return 0;
    const sorted = values.slice().sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 1) return sorted[mid];
    return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }

  /**
   * Maintain a 5-sample sliding buffer and reject sudden ultrasonic jumps (>100 cm).
   */
  function pushFilteredSample(buffer, rawVal, fallbackVal) {
    const val = Number(rawVal);
    if (!Number.isFinite(val)) return buffer.length ? computeMedian(buffer) : fallbackVal;
    if (buffer.length > 0 && Math.abs(val - buffer[buffer.length - 1]) > 100) {
      // Reject noisy spike exceeding 100cm single-sample jump
      return computeMedian(buffer);
    }
    buffer.push(val);
    if (buffer.length > 5) buffer.shift();
    return computeMedian(buffer);
  }

  function createAlert(type, description, sensorLabel, distanceCm) {
    const now = new Date();
    const alert = {
      id: 'ALT-' + String(state.alertSeq++).padStart(4, '0'),
      timestamp: now.toISOString(),
      displayTime: now.toLocaleTimeString('en-GB'),
      type: type, // 'CRITICAL' | 'WARNING' | 'INFO' | 'SYSTEM'
      description: description,
      sensor: sensorLabel || 'System',
      distance: typeof distanceCm === 'number' ? distanceCm : null,
      acknowledged: false,
      resolved: type === 'INFO',
      isDemo: state.presentationMode
    };
    state.alerts.unshift(alert);
    if (state.alerts.length > 200) state.alerts.length = 200;

    state.activityLog.unshift({
      time: alert.displayTime,
      type: type,
      msg: description
    });
    if (state.activityLog.length > 100) state.activityLog.length = 100;

    if (type === 'CRITICAL') {
      sendBrowserNotification('SafeCross Critical Alert', description);
    }

    persistCurrentHistory();
    return alert;
  }

  function createIncident(severity, source, distanceCm, description) {
    const now = new Date();
    const inc = {
      id: 'INC-' + state.incidentSeq++,
      timestamp: now.toISOString(),
      dateTime: now.toLocaleString('en-GB', { hour12: false }),
      severity: severity, // 'CRITICAL' | 'WARNING' | 'SYSTEM'
      source: source,
      distance: typeof distanceCm === 'number' ? distanceCm + ' cm' : 'N/A',
      description: description,
      status: 'Open', // 'Open' | 'Acknowledged' | 'Resolved'
      isDemo: state.presentationMode
    };
    state.incidents.unshift(inc);
    if (state.incidents.length > 200) state.incidents.length = 200;
    persistCurrentHistory();
    return inc;
  }

  const engine = {
    state,
    settings,
    hardware: SafeCrossHardware,
    sampleDemoAnalytics: SAMPLE_DEMO_ANALYTICS,

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    classifyDistance,
    computeMedian,
    pushFilteredSample,

    getSensorAvailabilityPct() {
      if (!state.controllerOnline || (SafeCrossHardware.mode === 'HARDWARE' && !SafeCrossHardware.controllerConnected)) {
        return 0;
      }
      const up = (state.sensor1Online ? 1 : 0) + (state.sensor2Online ? 1 : 0);
      return Math.round((up / 2) * 100);
    },

    getTrafficStatusLabel() {
      if (state.dangerActive) return 'CRITICAL ALERT';
      if (!state.simRunning && SafeCrossHardware.mode === 'SIMULATION') return 'SIMULATION PAUSED';
      if (state.crossingActive) return 'PEDESTRIAN CROSSING';
      if (state.trafficLight === 'yellow') return 'CAUTION MODE';
      return 'NORMAL FLOW';
    },

    setTrafficLight(color, flash) {
      state.trafficLight = color;
      state.flashingRed = Boolean(flash && color === 'red');
      notifyUI('trafficLight');
    },

    setCautionMode() {
      if (state.crossingActive) return;
      state.cautionManual = !state.cautionManual;
      this.setTrafficLight(state.cautionManual ? 'yellow' : 'green', false);
      createAlert('INFO', state.cautionManual ? 'Traffic signal switched to YELLOW caution mode' : 'Traffic signal restored to GREEN normal mode', 'Traffic Controller', null);
      notifyUI('caution');
    },

    setBuzzer(on, mode) {
      state.buzzer = Boolean(on);
      state.buzzerMode = on ? (mode || 'CROSSING') : 'OFF';
      if (on) {
        playBuzzerTone(mode === 'DANGER' ? 980 : 580, mode === 'DANGER' ? 160 : 100);
      }
      notifyUI('buzzer');
    },

    triggerDanger(sensorNum, dist) {
      const sensorName = sensorNum === 1 ? 'Sensor 01 (West)' : 'Sensor 02 (East)';
      if (!state.dangerActive) {
        state.dangerActive = true;
        state.dangerLoggedForCrossing = true;
        state.totalDanger++;
        state.sensorDetections++;
        if (sensorNum === 1) state.s1Detections++;
        else state.s2Detections++;

        this.setTrafficLight('red', true);
        this.setBuzzer(true, 'DANGER');
        const msg = 'Vehicle detected inside danger zone (' + dist + ' cm <= ' + state.dangerThreshold + ' cm threshold) during active crossing.';
        createAlert('CRITICAL', msg, sensorName, dist);
        createIncident('CRITICAL', sensorName, dist, msg);
      } else {
        playBuzzerTone(980, 140);
      }
      state.dangerSensor = sensorNum;
      state.dangerDistance = dist;
      notifyUI('danger');
    },

    clearDanger() {
      if (!state.dangerActive) return;
      state.dangerActive = false;
      if (state.crossingActive) {
        this.setTrafficLight('red', false);
        this.setBuzzer(true, 'CROSSING');
      } else {
        this.setTrafficLight(state.cautionManual ? 'yellow' : 'green', false);
        this.setBuzzer(false, 'OFF');
      }
      notifyUI('dangerCleared');
    },

    evaluateSensors() {
      if (SafeCrossHardware.mode === 'HARDWARE' && !SafeCrossHardware.controllerConnected) {
        return;
      }

      // Apply 5-sample median filter with >100cm spike rejection per sensor
      const filtered1 = state.sensor1Online
        ? pushFilteredSample(state.sensor1Buffer, state.sensor1, state.sensor1)
        : state.sensor1;
      const filtered2 = state.sensor2Online
        ? pushFilteredSample(state.sensor2Buffer, state.sensor2, state.sensor2)
        : state.sensor2;

      const s1Class = classifyDistance(filtered1, state.sensor1Online);
      const s2Class = classifyDistance(filtered2, state.sensor2Online);

      const sampleIso = new Date().toISOString();
      if (state.sensor1Online) {
        state.distanceSamples.push(filtered1);
        state.distanceSampleLogs.push({ value: filtered1, timestamp: sampleIso });
      }
      if (state.sensor2Online) {
        state.distanceSamples.push(filtered2);
        state.distanceSampleLogs.push({ value: filtered2, timestamp: sampleIso });
      }
      if (state.distanceSamples.length > 500) state.distanceSamples = state.distanceSamples.slice(-500);
      if (state.distanceSampleLogs.length > 500) state.distanceSampleLogs = state.distanceSampleLogs.slice(-500);

      // Check active crossing danger using filtered median distances
      let dangerTriggered = false;
      if (state.crossingActive) {
        if (s1Class === 'DANGER') {
          this.triggerDanger(1, filtered1);
          dangerTriggered = true;
        } else if (s2Class === 'DANGER') {
          this.triggerDanger(2, filtered2);
          dangerTriggered = true;
        }
      }

      if (!dangerTriggered && state.dangerActive) {
        // Vehicle cleared danger zone
        if (s1Class !== 'DANGER' && s2Class !== 'DANGER') {
          this.clearDanger();
        }
      }

      // Warning alert logging (rate-limited to avoid spam)
      const now = Date.now();
      if (settings.autoLogWarnings) {
        if (s1Class === 'WARNING' && now - warningCooldown[1] > 7000) {
          warningCooldown[1] = now;
          state.sensorDetections++;
          state.s1Detections++;
          const wMsg = 'Approaching vehicle detected at ' + filtered1 + ' cm on West approach.';
          createAlert('WARNING', wMsg, 'Sensor 01 (West)', filtered1);
          createIncident('WARNING', 'Sensor 01 (West)', filtered1, wMsg);
        }
        if (s2Class === 'WARNING' && now - warningCooldown[2] > 7000) {
          warningCooldown[2] = now;
          state.sensorDetections++;
          state.s2Detections++;
          const wMsg = 'Approaching vehicle detected at ' + filtered2 + ' cm on East approach.';
          createAlert('WARNING', wMsg, 'Sensor 02 (East)', filtered2);
          createIncident('WARNING', 'Sensor 02 (East)', filtered2, wMsg);
        }
      }

      notifyUI('sensors');
      this.evaluateRisk();
    },

    // ======================================================================
    // SafeCross 3.0 — AI Vision + Rule-Based Risk Analysis + Digital Twin Sync
    // ======================================================================
    createAlert: function (type, description, sensorLabel, distanceCm) {
      return createAlert(type, description, sensorLabel, distanceCm);
    },

    createIncident: function (severity, source, distanceCm, description) {
      return createIncident(severity, source, distanceCm, description);
    },

    notifyUI: function (reason) {
      notifyUI(reason);
    },

    updateVisionState(patch) {
      Object.assign(state.vision, patch);
      notifyUI('vision');
    },

    recordVisionDetections(detections, sourceKind, processingMs) {
      const z = state.vision.zone;
      let vehInZone = false;
      let pedInZone = false;
      let zoneCount = 0;
      const counts = {
        totalVehicles: 0,
        car: 0,
        motorcycle: 0,
        bus: 0,
        truck: 0,
        bicycle: 0,
        person: 0,
        currentObjects: detections.length
      };

      const mapped = detections.map((d, idx) => {
        const [x1, y1, x2, y2] = d.bbox_norm;
        const cx = (x1 + x2) / 2;
        const cy = (y1 + y2) / 2;
        const inZone = cx >= z.x && cx <= (z.x + z.w) && cy >= z.y && cy <= (z.y + z.h);
        const cls = d.class;
        if (cls === 'person') {
          counts.person++;
          if (inZone) pedInZone = true;
        } else if (counts[cls] !== undefined) {
          counts[cls]++;
          counts.totalVehicles++;
          if (inZone) vehInZone = true;
        }
        if (inZone) zoneCount++;
        return {
          id: idx + 1,
          class: cls,
          confidence: d.confidence,
          bbox_norm: d.bbox_norm,
          inZone,
          source: sourceKind, // 'LIVE_AI' | 'SIMULATED_DEMO'
          timestamp: new Date().toLocaleTimeString('en-GB')
        };
      });

      state.vision.detections = mapped;
      state.vision.counts = counts;
      state.vision.zoneOccupancy = {
        vehiclePresent: vehInZone,
        pedestrianPresent: pedInZone,
        occupiedCount: zoneCount
      };
      state.vision.processingMs = processingMs || 0;

      if (mapped.length > 0) {
        const top = mapped[0];
        const tag = sourceKind === 'LIVE_AI' ? 'LIVE AI' : 'SIMULATED DEMO';
        const last = state.vision.history[0];
        if (!last || last.summary !== `${counts.totalVehicles} veh / ${counts.person} ped` || last.source !== tag) {
          state.vision.history.unshift({
            time: new Date().toLocaleTimeString('en-GB'),
            source: tag,
            summary: `${counts.totalVehicles} veh / ${counts.person} ped`,
            topClass: top.class,
            confidence: Math.round(top.confidence * 100) + '%',
            inZone: zoneCount > 0
          });
          if (state.vision.history.length > 30) state.vision.history.length = 30;
        }
      }

      this.evaluateRisk();
      notifyUI('visionDetections');
    },

    evaluateRisk() {
      const s1Cls = classifyDistance(state.sensor1, state.sensor1Online);
      const s2Cls = classifyDistance(state.sensor2, state.sensor2Online);
      const v = state.vision;
      const vehInZone = v.zoneOccupancy.vehiclePresent;
      const pedInZone = v.zoneOccupancy.pedestrianPresent;
      const isVisionSim = v.mode !== 'LIVE_CAMERA' || !v.modelAvailable;
      const visionSourceLabel = v.detections.length
        ? (isVisionSim ? 'AI Vision (Simulated Demo)' : `YOLO (${v.modelName || 'Live'})`)
        : 'AI Vision (Idle)';

      const sensorStr = `S1: ${state.sensor1Online ? state.sensor1 + ' cm' : 'OFFLINE'} · S2: ${state.sensor2Online ? state.sensor2 + ' cm' : 'OFFLINE'}`;
      const visionStr = `${v.counts.totalVehicles} vehicles, ${v.counts.person} pedestrians${vehInZone || pedInZone ? ' (Zone Occupied)' : ''}`;

      let category = 'SAFE';
      let trigger = 'No active danger conditions';
      let source = 'Ultrasonic Array + Rule Engine';
      let explanation = 'All ultrasonic lanes clear and no conflicting vehicle/pedestrian zone occupancy detected.';

      if (state.dangerActive) {
        category = 'CRITICAL';
        trigger = `Vehicle <= ${state.dangerThreshold} cm threshold during active crossing`;
        source = `Sensor 0${state.dangerSensor || state.targetSensor} + Crossing Controller${vehInZone ? ' + ' + visionSourceLabel : ''}`;
        explanation = 'Ultrasonic sensor measured a vehicle inside the danger zone while pedestrian crossing is RED. Flashing alert & buzzer engaged.';
      } else if (state.crossingActive && vehInZone && (s1Cls === 'WARNING' || s2Cls === 'WARNING')) {
        category = 'CRITICAL';
        trigger = 'Active crossing + Ultrasonic WARNING + Vision vehicle inside school zone';
        source = `${visionSourceLabel} + Ultrasonic Sensors`;
        explanation = 'Multi-modal risk rule triggered: approaching vehicle detected on ultrasonic sensor AND vehicle detected inside virtual school zone during active crossing.';
      } else if (s1Cls === 'WARNING' || s2Cls === 'WARNING') {
        category = 'WARNING';
        trigger = `Vehicle inside warning band (${state.dangerThreshold + 1}–${state.dangerThreshold * 2} cm)`;
        source = s1Cls === 'WARNING' ? 'Sensor 01 (West)' : 'Sensor 02 (East)';
        explanation = 'Ultrasonic telemetry indicates an approaching vehicle nearing the school-zone crossing.';
      } else if (vehInZone && pedInZone) {
        category = 'WARNING';
        trigger = 'Concurrent vehicle & pedestrian presence in virtual school zone';
        source = visionSourceLabel;
        explanation = 'Vision ROI shows both vehicle and pedestrian inside the monitored school-zone region (camera does not measure physical cm distance).';
      } else if (state.cautionManual || state.crossingActive) {
        category = 'WARNING';
        trigger = state.crossingActive ? 'Pedestrian crossing active' : 'Manual yellow caution signal';
        source = 'Traffic Controller';
        explanation = state.crossingActive
          ? 'Pedestrians actively crossing; sensors monitoring both lanes for non-yielding vehicles.'
          : 'Traffic signal placed in caution mode; heightened attention required.';
      }

      const provenanceParts = [];
      provenanceParts.push(SafeCrossHardware.mode === 'HARDWARE' && SafeCrossHardware.controllerConnected ? 'Real ESP32 Sensors' : 'Simulated Ultrasonic Data');
      if (v.detections.length > 0) {
        provenanceParts.push(isVisionSim ? 'Simulated AI Vision Demo' : 'Live YOLO AI Detection');
      }
      provenanceParts.push('Transparent Rule-Based Logic');

      state.risk = {
        category,
        trigger,
        source,
        sensorReading: sensorStr,
        visionSummary: visionStr,
        timestamp: new Date().toLocaleTimeString('en-GB'),
        explanation,
        provenance: provenanceParts.join(' · ')
      };
      notifyUI('risk');
      return state.risk;
    },

    logTwinTimeline(text, severity) {
      state.digitalTwin.timeline.unshift({
        time: new Date().toLocaleTimeString('en-GB'),
        text,
        severity: severity || 'INFO'
      });
      if (state.digitalTwin.timeline.length > 25) state.digitalTwin.timeline.length = 25;
      notifyUI('twinTimeline');
    },

    requestCrossing() {
      if (state.crossingActive) return false;
      if (!state.simRunning && SafeCrossHardware.mode === 'SIMULATION' && !state.presentationMode) {
        this.startSimulation();
      }
      state.cautionManual = false;
      state.crossingActive = true;
      state.dangerLoggedForCrossing = false;
      state.crossingDuration = settings.crossingDuration;
      state.countdown = settings.crossingDuration;
      state.totalRequests++;
      state.pedestrianProgress = 10;
      state.requestTimestamps.push(new Date().toISOString());
      if (state.requestTimestamps.length > 500) state.requestTimestamps.shift();

      this.setTrafficLight('red', false);
      this.setBuzzer(true, 'CROSSING');
      createAlert('INFO', 'Pedestrian crossing request registered (' + state.crossingDuration + 's safe window). Signal set to RED.', 'Push Button (GPIO 4)', null);

      // Evaluate immediately in case a vehicle is already inside danger threshold
      this.evaluateSensors();

      if (state.crossingTimerId) clearInterval(state.crossingTimerId);
      state.crossingTimerId = setInterval(() => {
        if (!state.simRunning && !state.presentationMode) return;
        state.countdown--;
        const elapsedRatio = 1 - Math.max(0, state.countdown) / Math.max(1, state.crossingDuration);
        state.pedestrianProgress = Math.min(100, Math.round(10 + elapsedRatio * 90));

        if (state.dangerActive) {
          playBuzzerTone(980, 140);
        }

        if (state.countdown <= 0) {
          // Safeguard: ensure any danger state is properly logged before finishing
          if (state.dangerActive && !state.dangerLoggedForCrossing) {
            this.triggerDanger(state.dangerSensor || state.targetSensor, state.dangerDistance || state.vehicleDist);
          }
          this.endCrossing();
        } else {
          notifyUI('countdown');
        }
      }, 1000);

      persistCurrentHistory();
      notifyUI('crossingStarted');
      return true;
    },

    endCrossing() {
      if (state.crossingTimerId) {
        clearInterval(state.crossingTimerId);
        state.crossingTimerId = null;
      }

      const hadDanger = state.dangerActive || state.dangerLoggedForCrossing;
      if (state.dangerActive) {
        createAlert('INFO', 'Crossing timer completed following critical danger event. Resolving active alert.', 'Traffic Controller', state.dangerDistance || null);
        this.clearDanger();
      }
      if (!hadDanger) {
        state.safeCrossings++;
        createAlert('INFO', 'Pedestrian crossing completed safely. Signal restored to GREEN.', 'Traffic Controller', null);
      }

      state.crossingActive = false;
      state.dangerLoggedForCrossing = false;
      state.countdown = settings.crossingDuration;
      state.pedestrianProgress = 0;

      this.setTrafficLight('green', false);
      this.setBuzzer(false, 'OFF');
      persistCurrentHistory();
      notifyUI('crossingEnded');
    },

    // Simulation Controls
    startSimulation() {
      state.simRunning = true;
      notifyUI('simState');
    },

    pauseSimulation() {
      state.simRunning = false;
      notifyUI('simState');
    },

    toggleSimulation() {
      state.simRunning = !state.simRunning;
      notifyUI('simState');
    },

    updateThreshold(val) {
      const n = Math.max(30, Math.min(300, parseInt(val, 10) || 100));
      state.dangerThreshold = n;
      settings.dangerThreshold = n;
      SafeCrossStorage.saveSettings(settings);
      this.evaluateSensors();
      notifyUI('threshold');
    },

    setCrossingDuration(sec) {
      const n = Math.max(5, Math.min(30, parseInt(sec, 10) || 10));
      settings.crossingDuration = n;
      state.crossingDuration = n;
      if (!state.crossingActive) state.countdown = n;
      SafeCrossStorage.saveSettings(settings);
      notifyUI('duration');
    },

    setVehicleDist(val) {
      const dist = Math.max(10, Math.min(400, parseInt(val, 10) || 400));
      state.vehicleDist = dist;
      state.vehicleActive = dist < 400;
      if (state.targetSensor === 1) {
        state.sensor1 = dist;
        state.sensor1Buffer = [];
      } else {
        state.sensor2 = dist;
        state.sensor2Buffer = [];
      }
      this.evaluateSensors();
      notifyUI('vehicleDist');
    },

    setVehicleSpeed(val) {
      state.vehicleSpeed = Math.max(1, Math.min(3, parseInt(val, 10) || 2));
      notifyUI('vehicleSpeed');
    },

    setTargetSensor(n) {
      state.targetSensor = n === 2 ? 2 : 1;
      notifyUI('targetSensor');
    },

    stopVehicleAnimation() {
      if (vehicleAnimTimer) {
        clearInterval(vehicleAnimTimer);
        vehicleAnimTimer = null;
      }
    },

    spawnVehicle() {
      this.stopVehicleAnimation();
      state.vehicleActive = true;
      state.vehicleScenario = 'spawned';
      state.vehiclePhase = 'waiting';
      state.vehicleDist = 380;
      if (state.targetSensor === 1) {
        state.sensor1 = 380;
        state.sensor2 = 395;
      } else {
        state.sensor2 = 380;
        state.sensor1 = 395;
      }
      state.sensor1Buffer = [];
      state.sensor2Buffer = [];
      createAlert('INFO', 'Simulated vehicle spawned on Sensor 0' + state.targetSensor + ' approach lane (380 cm).', 'Sensor 0' + state.targetSensor, 380);
      this.evaluateSensors();
      notifyUI('vehicleSpawn');
    },

    animateVehicle(targetDist, onComplete) {
      this.stopVehicleAnimation();
      if (!state.simRunning && !state.presentationMode) {
        this.startSimulation();
      }
      state.vehicleActive = true;
      state.vehiclePhase = 'approaching';
      let current = 400;
      if (state.targetSensor === 1) state.sensor1 = 400;
      else state.sensor2 = 400;

      const intervalMs = { 1: 55, 2: 32, 3: 18 }[state.vehicleSpeed] || 32;
      const step = 6;

      vehicleAnimTimer = setInterval(() => {
        if (!state.simRunning && !state.presentationMode) return;
        current -= step;
        if (current <= targetDist) {
          current = targetDist;
          this.stopVehicleAnimation();
          state.vehiclePhase = current <= state.dangerThreshold ? 'danger-hold' : 'stopped';
          if (typeof onComplete === 'function') onComplete();
        }
        state.vehicleDist = current;
        if (state.targetSensor === 1) state.sensor1 = current;
        else state.sensor2 = current;
        this.evaluateSensors();
      }, intervalMs);
    },

    simSafeVehicle() {
      state.vehicleScenario = 'safe';
      const safeDist = Math.min(350, state.dangerThreshold + 125);
      createAlert('INFO', 'Running Safe Vehicle Scenario — vehicle decelerates safely outside warning zone.', 'Sensor 0' + state.targetSensor, safeDist);
      this.animateVehicle(safeDist);
    },

    simApproachingVehicle() {
      state.vehicleScenario = 'approaching';
      const warnDist = Math.min(300, state.dangerThreshold + 45);
      this.animateVehicle(warnDist);
    },

    simDangerScenario() {
      state.vehicleScenario = 'danger';
      if (!state.crossingActive) {
        this.requestCrossing();
      }
      const dangerDist = Math.max(25, state.dangerThreshold - 55);
      setTimeout(() => {
        this.animateVehicle(dangerDist);
      }, 900);
    },

    runSelectedScenario(scenarioKey) {
      if (scenarioKey === 'safe') this.simSafeVehicle();
      else if (scenarioKey === 'approaching') this.simApproachingVehicle();
      else if (scenarioKey === 'danger') this.simDangerScenario();
      else this.spawnVehicle();
    },

    // System Fault Simulation (to genuinely demonstrate SYSTEM alerts & Sensor Availability)
    toggleSensorOnline(sensorNum) {
      if (sensorNum === 1) {
        state.sensor1Online = !state.sensor1Online;
        if (!state.sensor1Online) {
          createAlert('SYSTEM', 'Ultrasonic Sensor 01 (GPIO 5/18) disconnected or timed out.', 'Sensor 01 (West)', null);
          createIncident('SYSTEM', 'Sensor 01 (West)', null, 'Sensor 01 offline / echo timeout');
        } else {
          createAlert('INFO', 'Ultrasonic Sensor 01 restored online.', 'Sensor 01 (West)', state.sensor1);
        }
      } else {
        state.sensor2Online = !state.sensor2Online;
        if (!state.sensor2Online) {
          createAlert('SYSTEM', 'Ultrasonic Sensor 02 (GPIO 19/21) disconnected or timed out.', 'Sensor 02 (East)', null);
          createIncident('SYSTEM', 'Sensor 02 (East)', null, 'Sensor 02 offline / echo timeout');
        } else {
          createAlert('INFO', 'Ultrasonic Sensor 02 restored online.', 'Sensor 02 (East)', state.sensor2);
        }
      }
      notifyUI('sensorStatus');
    },

    toggleControllerOnline() {
      state.controllerOnline = !state.controllerOnline;
      if (!state.controllerOnline) {
        createAlert('SYSTEM', 'ESP32 Controller heartbeat lost — safety fallback engaged.', 'ESP32 Controller', null);
        createIncident('SYSTEM', 'ESP32 Controller', null, 'Controller link disconnected');
      } else {
        createAlert('INFO', 'ESP32 Controller link restored.', 'ESP32 Controller', null);
      }
      notifyUI('controllerStatus');
    },

    // Alert & Incident Actions
    acknowledgeAlert(alertId) {
      const item = state.alerts.find(a => a.id === alertId);
      if (item) {
        item.acknowledged = true;
        if (item.type !== 'CRITICAL') item.resolved = true;
        persistCurrentHistory();
        notifyUI('alerts');
      }
    },

    acknowledgeAllAlerts() {
      state.alerts.forEach(a => {
        a.acknowledged = true;
        if (a.type !== 'CRITICAL') a.resolved = true;
      });
      persistCurrentHistory();
      notifyUI('alerts');
    },

    clearResolvedAlerts() {
      state.alerts = state.alerts.filter(a => !a.resolved && !a.acknowledged);
      persistCurrentHistory();
      notifyUI('alerts');
    },

    acknowledgeIncident(incId) {
      const inc = state.incidents.find(i => i.id === incId);
      if (inc && inc.status === 'Open') {
        inc.status = 'Acknowledged';
        persistCurrentHistory();
        notifyUI('incidents');
      }
    },

    resolveIncident(incId) {
      const inc = state.incidents.find(i => i.id === incId);
      if (inc) {
        inc.status = 'Resolved';
        persistCurrentHistory();
        notifyUI('incidents');
      }
    },

    // Reset Simulation (current session / reset option)
    resetSimulation() {
      this.stopVehicleAnimation();
      if (state.crossingTimerId) {
        clearInterval(state.crossingTimerId);
        state.crossingTimerId = null;
      }
      state.crossingActive = false;
      state.dangerActive = false;
      state.dangerLoggedForCrossing = false;
      state.cautionManual = false;
      state.countdown = settings.crossingDuration;
      state.pedestrianProgress = 0;
      state.vehicleActive = false;
      state.vehicleDist = 400;
      state.vehicleScenario = 'idle';
      state.sensor1 = 380;
      state.sensor2 = 390;
      state.sensor1Buffer = [];
      state.sensor2Buffer = [];
      state.sensor1Online = true;
      state.sensor2Online = true;
      state.controllerOnline = true;

      if (!state.presentationMode) {
        state.totalRequests = 0;
        state.safeCrossings = 0;
        state.totalDanger = 0;
        state.sensorDetections = 0;
        state.s1Detections = 0;
        state.s2Detections = 0;
        state.distanceSamples = [];
        state.distanceSampleLogs = [];
        state.requestTimestamps = [];
        state.alerts = [];
        state.incidents = [];
        state.activityLog = [];
        state.startTime = Date.now();
        SafeCrossStorage.clearHistory();
      }

      this.setTrafficLight('green', false);
      this.setBuzzer(false, 'OFF');
      createAlert('INFO', 'Simulation reset — all live telemetry and counters reinitialized.', 'System', null);
      notifyUI('reset');
    },

    // ======================================================================
    // 6. PRESENTATION / JUDGE DEMO MODE (Isolated from Genuine History!)
    // ======================================================================
    _presTimers: [],
    _clearPresTimers() {
      this._presTimers.forEach(t => clearTimeout(t));
      this._presTimers = [];
    },

    startPresentationMode() {
      if (state.presentationMode) {
        this.restartPresentationMode();
        return;
      }

      // Snapshot genuine data BEFORE starting presentation mode
      state.presentationSnapshot = {
        totalRequests: state.totalRequests,
        safeCrossings: state.safeCrossings,
        totalDanger: state.totalDanger,
        sensorDetections: state.sensorDetections,
        s1Detections: state.s1Detections,
        s2Detections: state.s2Detections,
        distanceSamples: [...state.distanceSamples],
        requestTimestamps: [...state.requestTimestamps],
        alerts: JSON.parse(JSON.stringify(state.alerts)),
        incidents: JSON.parse(JSON.stringify(state.incidents)),
        incidentSeq: state.incidentSeq,
        alertSeq: state.alertSeq,
        currentPage: state.currentPage
      };

      state.presentationMode = true;
      this._runPresentationSequence();
    },

    restartPresentationMode() {
      if (!state.presentationMode) {
        this.startPresentationMode();
        return;
      }
      this._clearPresTimers();
      this.stopVehicleAnimation();
      if (state.crossingTimerId) {
        clearInterval(state.crossingTimerId);
        state.crossingTimerId = null;
      }
      state.crossingActive = false;
      state.dangerActive = false;
      this._runPresentationSequence();
    },

    _runPresentationSequence() {
      this._clearPresTimers();
      state.simRunning = true;
      this.setTrafficLight('green', false);
      this.setBuzzer(false, 'OFF');
      state.sensor1 = 385;
      state.sensor2 = 390;
      state.vehicleDist = 400;
      state.vehicleActive = false;
      state.targetSensor = 1;

      const schedule = (ms, fn) => {
        const id = setTimeout(() => {
          if (!state.presentationMode) return;
          fn();
        }, ms);
        this._presTimers.push(id);
      };

      const setStep = (num, caption, page) => {
        state.presentationStep = num;
        state.presentationCaption = caption;
        if (page) global.showPage(page);
        notifyUI('presentation');
      };

      // Step 1: SafeCross School-Zone Environment
      setStep(1, 'Step 1/16: Displaying SafeCross 3.0 Digital Twin & Command Center school-zone environment.', 'digital-twin');

      // Step 2: Normal traffic
      schedule(1600, () => {
        setStep(2, 'Step 2/16: Normal Traffic — Green signal active; both approach lanes clear.', 'digital-twin');
      });

      // Step 3 & 4: AI Vision detects a vehicle with class & confidence
      schedule(3200, () => {
        setStep(3, 'Step 3/16: AI Vision Center — Detecting vehicle entering virtual school-zone camera.', 'vision');
        if (global.SafeCrossVision && typeof global.SafeCrossVision.runDemoFrame === 'function') {
          global.SafeCrossVision.runDemoFrame('vehicle');
        }
      });

      schedule(5000, () => {
        setStep(4, 'Step 4/16: AI Classification — Vehicle class & confidence displayed (labeled Simulated Demo unless model loaded).', 'vision');
      });

      // Step 5: Pedestrian approaching
      schedule(6800, () => {
        setStep(5, 'Step 5/16: Pedestrian Approaching — Student detected at crossing waiting area.', 'vision');
        if (global.SafeCrossVision && typeof global.SafeCrossVision.runDemoFrame === 'function') {
          global.SafeCrossVision.runDemoFrame('both');
        }
      });

      // Step 6, 7, 8: Crossing request -> RED signal -> Countdown starts
      schedule(8600, () => {
        this.requestCrossing();
        this.logTwinTimeline('Demo pedestrian crossing activated (RED signal)', 'INFO');
        setStep(6, 'Step 6–8/16: Pedestrian button pressed — Signal turns RED, 10s countdown starts across Dashboard & Digital Twin.', 'digital-twin');
      });

      // Step 9 & 10: Simulate approaching vehicle + update ultrasonic sensor readings
      schedule(11200, () => {
        setStep(9, 'Step 9–10/16: Approaching Vehicle — Vehicle enters lane; Sensor 01 distance drops toward threshold.', 'digital-twin');
        this.setVehicleSpeed(2);
        this.animateVehicle(145);
      });

      // Step 11, 12, 13: Trigger danger alert, highlight vehicle in Digital Twin, critical notification
      schedule(14500, () => {
        setStep(11, 'Step 11–13/16: DANGER ALERT — Vehicle breaches < 100 cm zone! Digital Twin highlights threat, buzzer & critical toast active.', 'digital-twin');
        this.animateVehicle(46);
        this.logTwinTimeline('CRITICAL: Vehicle entered danger zone at 46 cm', 'CRITICAL');
      });

      // Step 14: Event recorded in Incident Reports
      schedule(18200, () => {
        setStep(14, 'Step 14/16: Incident Recorded — Breach logged in Alert Centre & Incident Reports (tagged DEMO).', 'incidents');
      });

      // Step 15: Updated Analytics
      schedule(21000, () => {
        setStep(15, 'Step 15/16: Analytics Updated — Metrics & charts reflect demo event without overwriting genuine history.', 'analytics');
      });

      // Step 16: Finish scenario & return to normal simulation mode
      schedule(24000, () => {
        global.showPage('command');
        state.sensor1 = 380;
        state.vehicleDist = 380;
        state.vehicleActive = false;
        this.clearDanger();
        if (state.crossingActive) this.endCrossing();
        setStep(16, 'Step 16/16: Demonstration Complete — Returning to normal mode and restoring genuine historical data.', 'command');
      });

      schedule(27200, () => {
        this.exitPresentationMode();
      });
    },

    pausePresentationMode() {
      if (!state.presentationMode) return;
      state.presentationPaused = !state.presentationPaused;
      if (state.presentationPaused) {
        this._clearPresTimers();
        this.stopVehicleAnimation();
        state.simRunning = false;
        state.presentationCaption = 'Demonstration Paused — Click Resume or Restart Demo.';
      } else {
        state.simRunning = true;
        this.restartPresentationMode();
      }
      notifyUI('presentation');
    },

    exitPresentationMode() {
      this._clearPresTimers();
      this.stopVehicleAnimation();
      if (state.crossingTimerId) {
        clearInterval(state.crossingTimerId);
        state.crossingTimerId = null;
      }
      state.crossingActive = false;
      state.dangerActive = false;
      state.dangerLoggedForCrossing = false;
      state.presentationMode = false;
      state.presentationPaused = false;
      state.presentationStep = 0;
      state.presentationCaption = '';
      state.pedestrianProgress = 0;
      state.vehicleActive = false;
      state.vehicleDist = 400;
      state.sensor1 = 380;
      state.sensor2 = 390;
      this.setTrafficLight('green', false);
      this.setBuzzer(false, 'OFF');
      state.vision.detections = [];
      state.vision.counts = { totalVehicles: 0, car: 0, motorcycle: 0, bus: 0, truck: 0, bicycle: 0, person: 0, currentObjects: 0 };
      state.vision.zoneOccupancy = { vehiclePresent: false, pedestrianPresent: false, occupiedCount: 0 };
      state.digitalTwin.timeline = [];
      this.evaluateRisk();

      // Restore genuine historical data cleanly
      if (state.presentationSnapshot) {
        const snap = state.presentationSnapshot;
        state.totalRequests = snap.totalRequests;
        state.safeCrossings = snap.safeCrossings;
        state.totalDanger = snap.totalDanger;
        state.sensorDetections = snap.sensorDetections;
        state.s1Detections = snap.s1Detections;
        state.s2Detections = snap.s2Detections;
        state.distanceSamples = snap.distanceSamples;
        state.requestTimestamps = snap.requestTimestamps;
        state.alerts = snap.alerts;
        state.incidents = snap.incidents;
        state.incidentSeq = snap.incidentSeq;
        state.alertSeq = snap.alertSeq;
        state.presentationSnapshot = null;
        global.showPage(snap.currentPage || 'command');
      }
      notifyUI('presentationEnded');
    },

    // ======================================================================
    // 7. DATA EXPORT (CSV & PRINT)
    // ======================================================================
    downloadCSV(filename, headers, rows) {
      const escape = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      const lines = [headers.map(escape).join(',')];
      rows.forEach(r => lines.push(r.map(escape).join(',')));
      const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    },

    exportAnalyticsCSV() {
      const avgDist = state.distanceSamples.length
        ? Math.round(state.distanceSamples.reduce((a, b) => a + b, 0) / state.distanceSamples.length)
        : 0;
      const rows = [
        ['School Name', settings.schoolName],
        ['System Name', settings.systemName],
        ['Data Mode', state.showSampleAnalyticsPreview ? 'DEMO PREVIEW ENABLED' : 'LIVE RECORDED DATA'],
        ['Timeframe Filter', state.analyticsTimeframe],
        ['Total Pedestrian Requests', state.totalRequests],
        ['Total Safe Crossings', state.safeCrossings],
        ['Danger Alerts', state.totalDanger],
        ['Sensor 01 Detections', state.s1Detections],
        ['Sensor 02 Detections', state.s2Detections],
        ['Average Recorded Sensor Distance (cm)', avgDist],
        ['Sensor Availability (%)', this.getSensorAvailabilityPct()]
      ];
      this.downloadCSV('safecross-analytics-' + new Date().toISOString().slice(0, 10) + '.csv', ['Metric', 'Value'], rows);
    },

    exportIncidentsCSV() {
      const rows = state.incidents.map(i => [
        i.id,
        i.dateTime,
        i.severity,
        i.source,
        i.distance,
        i.description,
        i.status,
        i.isDemo ? 'DEMO' : 'LIVE'
      ]);
      this.downloadCSV(
        'safecross-incidents-' + new Date().toISOString().slice(0, 10) + '.csv',
        ['Incident ID', 'Date & Time', 'Severity', 'Source', 'Distance', 'Description', 'Status', 'Origin'],
        rows
      );
    },

    printReport() {
      global.print();
    },

    // Settings
    saveSettings(patch) {
      Object.assign(settings, patch);
      state.dangerThreshold = Number(settings.dangerThreshold) || 100;
      state.crossingDuration = Number(settings.crossingDuration) || 10;
      if (!state.crossingActive) state.countdown = state.crossingDuration;
      state.vehicleSpeed = Number(settings.defaultVehicleSpeed) || 2;
      SafeCrossStorage.saveSettings(settings);
      notifyUI('settingsSaved');
    },

    resetDefaultSettings() {
      Object.assign(settings, DEFAULT_SETTINGS);
      this.saveSettings(DEFAULT_SETTINGS);
    }
  };

  // Ambient subtle sensor jitter when simulation is running and idle
  const ambientInterval = setInterval(() => {
    if (!state.simRunning || state.presentationMode) return;
    if (SafeCrossHardware.mode === 'HARDWARE') return;
    if (!settings.ambientJitter) return;
    if (!state.crossingActive && !state.dangerActive && !vehicleAnimTimer && !state.vehicleActive) {
      const jitter = () => Math.floor(Math.random() * 14) - 7;
      if (state.sensor1Online) state.sensor1 = Math.max(260, Math.min(400, state.sensor1 + jitter()));
      if (state.sensor2Online) state.sensor2 = Math.max(260, Math.min(400, state.sensor2 + jitter()));
      notifyUI('jitter');
    }
  }, 1800);
  if (typeof ambientInterval.unref === 'function') ambientInterval.unref();

  // Initialize first log entry
  if (state.activityLog.length === 0) {
    state.activityLog.push({
      time: new Date().toLocaleTimeString('en-GB'),
      type: 'INFO',
      msg: 'SafeCross 2.0 Command Center initialized in Live Simulation Mode.'
    });
  }

  // Expose public API & preserve v1 global functions
  global.SafeCrossEngine = engine;
  global.SafeCrossStorage = SafeCrossStorage;
  global.SafeCrossHardware = SafeCrossHardware;

  global.requestCrossing = () => engine.requestCrossing();
  global.endCrossing = () => engine.endCrossing();
  global.setTrafficLight = (c, f) => engine.setTrafficLight(c, f);
  global.updateThreshold = v => engine.updateThreshold(v);
  global.setVehicleDist = v => engine.setVehicleDist(v);
  global.setVehicleSpeed = v => engine.setVehicleSpeed(v);
  global.setTargetSensor = n => engine.setTargetSensor(n);
  global.spawnVehicle = () => engine.spawnVehicle();
  global.simSafeVehicle = () => engine.simSafeVehicle();
  global.simApproachingVehicle = () => engine.simApproachingVehicle();
  global.simDangerScenario = () => engine.simDangerScenario();
  global.resetSimulation = () => engine.resetSimulation();
  global.startDemo = () => engine.startPresentationMode();

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = engine;
  }
})(typeof window !== 'undefined' ? window : globalThis);

