const engine = require('../engine.js');

describe('SafeCross Sensor Classification — classifyDistance()', () => {
  beforeEach(() => {
    engine.resetSimulation();
    engine.updateThreshold(100);
  });

  test('returns OFFLINE when sensor online flag is false', () => {
    expect(engine.classifyDistance(50, false)).toBe('OFFLINE');
    expect(engine.classifyDistance(350, false)).toBe('OFFLINE');
  });

  test('classifies DANGER at or below dangerThreshold (<= 100 cm)', () => {
    expect(engine.classifyDistance(100, true)).toBe('DANGER');
    expect(engine.classifyDistance(60, true)).toBe('DANGER');
    expect(engine.classifyDistance(15, true)).toBe('DANGER');
  });

  test('classifies WARNING between dangerThreshold+1 and 2*dangerThreshold (101..200 cm)', () => {
    expect(engine.classifyDistance(101, true)).toBe('WARNING');
    expect(engine.classifyDistance(150, true)).toBe('WARNING');
    expect(engine.classifyDistance(200, true)).toBe('WARNING');
  });

  test('classifies SAFE strictly above 2*dangerThreshold (> 200 cm)', () => {
    expect(engine.classifyDistance(201, true)).toBe('SAFE');
    expect(engine.classifyDistance(380, true)).toBe('SAFE');
  });

  test('respects updated custom danger threshold dynamically', () => {
    engine.updateThreshold(150);
    expect(engine.classifyDistance(140, true)).toBe('DANGER');
    expect(engine.classifyDistance(250, true)).toBe('WARNING');
    expect(engine.classifyDistance(320, true)).toBe('SAFE');
  });
});
