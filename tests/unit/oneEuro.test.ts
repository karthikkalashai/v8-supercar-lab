import { describe, it, expect } from 'vitest';
import { OneEuroFilter, OneEuroFilter2D } from '../../src/input/oneEuro';

describe('OneEuroFilter', () => {
  it('suppresses high-frequency jitter around a stationary signal', () => {
    const f = new OneEuroFilter({ minCutoff: 1.0, beta: 0.007 });
    const raw: number[] = [];
    const filtered: number[] = [];

    for (let i = 0; i < 60; i++) {
      const t = i / 30;
      const noise = (i % 2 === 0 ? 1 : -1) * 0.02;
      const val = 0.5 + noise;
      raw.push(val);
      filtered.push(f.filter(val, t));
    }

    const tailRawDev = Math.max(...raw.slice(20).map((v) => Math.abs(v - 0.5)));
    const tailFiltDev = Math.max(...filtered.slice(20).map((v) => Math.abs(v - 0.5)));
    expect(tailFiltDev).toBeLessThan(tailRawDev * 0.35);
  });

  it('tracks fast ramp movements with low lag', () => {
    const f2d = new OneEuroFilter2D({ minCutoff: 1.0, beta: 0.007 });
    let last = { x: 0, y: 0 };
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      last = f2d.filter(t, t * 0.5, t);
    }
    // Analytical lag for minCutoff=1.0Hz on a 1.0/s ramp is ~1/(2*PI*1.007) ≈ 0.158s -> ~0.842
    expect(last.x).toBeGreaterThan(0.84);
    expect(last.y).toBeGreaterThan(0.41);
  });
});
