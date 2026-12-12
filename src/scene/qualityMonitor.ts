/**
 * Adaptive Quality Monitor (PRD Section 1.4).
 * Watches frame times; if frame time exceeds 20 ms for 2 consecutive seconds,
 * steps down gracefully:
 *   Tier 0 (High):   Shadows ON,  DPR cap 1.75
 *   Tier 1 (Medium): Shadows OFF, DPR cap 1.40
 *   Tier 2 (Low):    Shadows OFF, DPR cap 1.00
 */

export type QualityTier = 0 | 1 | 2;

export interface QualityCallbacks {
  setShadowsEnabled: (enabled: boolean) => void;
  setPixelRatioCap: (cap: number) => void;
  onTierChange?: (tier: QualityTier) => void;
}

export class AdaptiveQualityMonitor {
  private readonly callbacks: QualityCallbacks;
  private tier: QualityTier = 0;
  private slowAccumSec = 0;

  constructor(callbacks: QualityCallbacks) {
    this.callbacks = callbacks;
  }

  getTier(): QualityTier {
    return this.tier;
  }

  recordFrame(dtSec: number, pageHidden = false): void {
    if (pageHidden || this.tier >= 2) {
      this.slowAccumSec = 0;
      return;
    }
    // Ignore tab-switch / debugger stalls > 0.25s
    if (dtSec > 0.25) return;

    if (dtSec > 0.02) {
      this.slowAccumSec += dtSec;
      if (this.slowAccumSec >= 2.0) {
        this.stepDown();
        this.slowAccumSec = 0;
      }
    } else {
      this.slowAccumSec = Math.max(0, this.slowAccumSec - dtSec * 0.5);
    }
  }

  private stepDown(): void {
    if (this.tier === 0) {
      this.tier = 1;
      this.callbacks.setShadowsEnabled(false);
      this.callbacks.setPixelRatioCap(1.4);
      this.callbacks.onTierChange?.(1);
    } else if (this.tier === 1) {
      this.tier = 2;
      this.callbacks.setShadowsEnabled(false);
      this.callbacks.setPixelRatioCap(1.0);
      this.callbacks.onTierChange?.(2);
    }
  }
}
