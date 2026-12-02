const engine = require('../engine.js');

describe('SafeCross Danger Logic & Digital Twin Yield Rules', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    engine.resetSimulation();
    engine.updateThreshold(100);
  });

  afterEach(() => {
    engine.endCrossing();
    jest.useRealTimers();
  });

  test('does NOT trigger danger when crossingActive is false (GREEN traffic flow)', () => {
    expect(engine.state.crossingActive).toBe(false);
    engine.setVehicleDist(65);

    expect(engine.state.dangerActive).toBe(false);
    expect(engine.state.flashingRed).toBe(false);
    expect(engine.state.totalDanger).toBe(0);
  });

  test('triggers danger ONLY when crossingActive is true AND filtered distance <= threshold', () => {
    engine.requestCrossing();
    expect(engine.state.crossingActive).toBe(true);

    // Outside danger threshold (150 cm -> WARNING, not DANGER)
    engine.setVehicleDist(150);
    expect(engine.state.dangerActive).toBe(false);

    // Enters danger threshold (75 cm <= 100 cm)
    engine.setVehicleDist(75);
    expect(engine.state.dangerActive).toBe(true);
    expect(engine.state.flashingRed).toBe(true);
    expect(engine.state.buzzerMode).toBe('DANGER');
    expect(engine.state.totalDanger).toBe(1);
  });

  test('clears active danger cleanly when vehicle moves back outside danger threshold', () => {
    engine.requestCrossing();
    engine.setVehicleDist(70);
    expect(engine.state.dangerActive).toBe(true);

    // Gradual retreat within <=100cm step size to pass median filter naturally
    [120, 160, 220, 260, 290].forEach(d => {
      engine.state.sensor1 = d;
      engine.evaluateSensors();
    });

    expect(engine.state.dangerActive).toBe(false);
    expect(engine.state.flashingRed).toBe(false);
  });

  test('Digital Twin holds vehicles at stop lines (-46 / +46) as YIELDING and suppresses wrap during active crossing', () => {
    global.window = global;
    global.document = {
      getElementById: () => null,
      addEventListener: () => {}
    };
    global.SafeCrossEngine = engine;
    const prevRaf = global.requestAnimationFrame;
    global.requestAnimationFrame = () => 1;

    require('../digital_twin.js');
    const twin = global.SafeCrossTwin;

    engine.state.digitalTwin.vehicles = [
      { id: 'V1', lane: 1, x: -60, speed: 50, status: 'MOVING', type: 'car' },
      { id: 'V2', lane: 2, x: 70, speed: 50, status: 'MOVING', type: 'car' },
      { id: 'V3', lane: 1, x: 270, speed: 50, status: 'MOVING', type: 'car' }
    ];
    engine.state.digitalTwin.activeScenario = 'safe';
    engine.state.simRunning = true;
    engine.state.crossingActive = true;

    twin.updatePhysics(0.5);

    const [v1, v2, v3] = engine.state.digitalTwin.vehicles;
    expect(v1.status).toBe('YIELDING');
    expect(v1.x).toBe(-60);
    expect(v2.status).toBe('YIELDING');
    expect(v2.x).toBe(70);
    // Past crossing exit does NOT wrap around to -275 while crossingActive is true
    expect(v3.x).toBe(275);

    // Resumes movement and wraps once crossing ends (GREEN)
    engine.state.crossingActive = false;
    twin.updatePhysics(0.5);
    expect(v1.status).toBe('MOVING');
    expect(v1.x).toBeGreaterThan(-60);
    expect(v3.x).toBe(-275);

    if (prevRaf) global.requestAnimationFrame = prevRaf;
  });
});
