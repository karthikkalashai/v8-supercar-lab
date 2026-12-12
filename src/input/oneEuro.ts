/**
 * One Euro Filter (Casiez, Roussel, Vogel — CHI 2012)
 * Adaptive low-pass filter that eliminates hand-tracking jitter at rest
 * while preserving snappy responsiveness during fast gestures.
 */

export interface OneEuroOptions {
  /** Minimum cutoff frequency in Hz (default 1.0) */
  minCutoff?: number;
  /** Speed coefficient controlling lag reduction at high velocity (default 0.007) */
  beta?: number;
  /** Derivative cutoff frequency in Hz (default 1.0) */
  dCutoff?: number;
}

function alpha(cutoff: number, dt: number): number {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

export class OneEuroFilter {
  private readonly minCutoff: number;
  private readonly beta: number;
  private readonly dCutoff: number;

  private xPrev: number | null = null;
  private dxPrev = 0;
  private tPrev: number | null = null;

  constructor(options: OneEuroOptions = {}) {
    this.minCutoff = options.minCutoff ?? 1.0;
    this.beta = options.beta ?? 0.007;
    this.dCutoff = options.dCutoff ?? 1.0;
  }

  reset(): void {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  /**
   * Filter a scalar value at timestamp `tSec` (in seconds).
   */
  filter(value: number, tSec: number): number {
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = value;
      this.dxPrev = 0;
      this.tPrev = tSec;
      return value;
    }

    const dt = Math.max(tSec - this.tPrev, 1e-4);
    this.tPrev = tSec;

    // Smoothed derivative
    const dVal = (value - this.xPrev) / dt;
    const aD = alpha(this.dCutoff, dt);
    const dxHat = aD * dVal + (1 - aD) * this.dxPrev;
    this.dxPrev = dxHat;

    // Adaptive cutoff based on velocity magnitude
    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const aX = alpha(cutoff, dt);
    const xHat = aX * value + (1 - aX) * this.xPrev;
    this.xPrev = xHat;

    return xHat;
  }
}

export class OneEuroFilter2D {
  private readonly fx: OneEuroFilter;
  private readonly fy: OneEuroFilter;

  constructor(options: OneEuroOptions = {}) {
    this.fx = new OneEuroFilter(options);
    this.fy = new OneEuroFilter(options);
  }

  reset(): void {
    this.fx.reset();
    this.fy.reset();
  }

  filter(x: number, y: number, tSec: number): { x: number; y: number } {
    return {
      x: this.fx.filter(x, tSec),
      y: this.fy.filter(y, tSec),
    };
  }
}
