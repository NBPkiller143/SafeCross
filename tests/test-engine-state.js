const engine = require('../engine.js');

describe('SafeCross Engine — Crossing State Transitions & Median Filter', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    engine.resetSimulation();
  });

  afterEach(() => {
    engine.endCrossing();
    jest.useRealTimers();
  });

  test('starts in GREEN state with crossingActive false', () => {
    expect(engine.state.trafficLight).toBe('green');
    expect(engine.state.crossingActive).toBe(false);
    expect(engine.state.dangerActive).toBe(false);
  });

  test('transitions GREEN -> RED on crossing request and returns RED -> GREEN on endCrossing', () => {
    const started = engine.requestCrossing();
    expect(started).toBe(true);
    expect(engine.state.crossingActive).toBe(true);
    expect(engine.state.trafficLight).toBe('red');
    expect(engine.state.buzzer).toBe(true);
    expect(engine.state.buzzerMode).toBe('CROSSING');

    engine.endCrossing();
    expect(engine.state.crossingActive).toBe(false);
    expect(engine.state.trafficLight).toBe('green');
    expect(engine.state.buzzer).toBe(false);
    expect(engine.state.safeCrossings).toBe(1);
  });

  test('auto-completes crossing from RED back to GREEN after crossingDuration seconds', () => {
    const duration = engine.state.crossingDuration;
    engine.requestCrossing();
    expect(engine.state.trafficLight).toBe('red');

    jest.advanceTimersByTime(duration * 1000);

    expect(engine.state.crossingActive).toBe(false);
    expect(engine.state.trafficLight).toBe('green');
    expect(engine.state.buzzer).toBe(false);
  });

  test('applies 5-sample median filter and rejects >100cm single-sample noise spikes', () => {
    engine.state.sensor1Buffer = [];
    // Normal smooth readings enter the 5-sample buffer
    [350, 340, 330, 320, 310].forEach(val => {
      engine.state.sensor1 = val;
      engine.evaluateSensors();
    });
    expect(engine.state.sensor1Buffer).toEqual([350, 340, 330, 320, 310]);
    expect(engine.computeMedian(engine.state.sensor1Buffer)).toBe(330);

    // Sudden 260cm drop (>100cm jump from last accepted 310) is rejected as sensor noise
    engine.state.sensor1 = 50;
    engine.evaluateSensors();
    expect(engine.state.sensor1Buffer).toEqual([350, 340, 330, 320, 310]);
    expect(engine.state.dangerActive).toBe(false);
  });
});
