import { describe, it, expect, vi } from 'vitest';
import { AdaptiveQualityMonitor } from '../../src/scene/qualityMonitor';

describe('AdaptiveQualityMonitor', () => {
  it('stays at Tier 0 when frames are under 20 ms', () => {
    const setShadows = vi.fn();
    const setDpr = vi.fn();
    const mon = new AdaptiveQualityMonitor({
      setShadowsEnabled: setShadows,
      setPixelRatioCap: setDpr,
    });

    for (let i = 0; i < 180; i++) {
      mon.recordFrame(0.016, false);
    }
    expect(mon.getTier()).toBe(0);
    expect(setShadows).not.toHaveBeenCalled();
  });

  it('steps down shadows then DPR after 2 consecutive seconds > 20 ms', () => {
    const setShadows = vi.fn();
    const setDpr = vi.fn();
    const mon = new AdaptiveQualityMonitor({
      setShadowsEnabled: setShadows,
      setPixelRatioCap: setDpr,
    });

    // 2.1 seconds of 25ms frames -> Tier 1 (shadows off, DPR 1.4)
    for (let i = 0; i < 84; i++) {
      mon.recordFrame(0.025, false);
    }
    expect(mon.getTier()).toBe(1);
    expect(setShadows).toHaveBeenCalledWith(false);
    expect(setDpr).toHaveBeenCalledWith(1.4);

    // Another 2.1 seconds of 25ms frames -> Tier 2 (DPR 1.0)
    for (let i = 0; i < 84; i++) {
      mon.recordFrame(0.025, false);
    }
    expect(mon.getTier()).toBe(2);
    expect(setDpr).toHaveBeenLastCalledWith(1.0);
  });
});
