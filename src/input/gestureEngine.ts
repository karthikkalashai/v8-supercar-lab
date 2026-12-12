import type { HandSide, InputSource, Intent, ScreenPoint } from '../types';
import { OneEuroFilter2D } from './oneEuro';

export interface Landmark3D {
  x: number;
  y: number;
  z: number;
}

export interface DetectedHand {
  /** 21 MediaPipe hand landmarks (0=wrist, 4=thumb tip, 8=index tip, 9=middle MCP) */
  landmarks: readonly Landmark3D[];
  /** Optional hint from detector; wrist-proximity tracking overrides flip jitter */
  handednessHint?: HandSide;
}

export interface HandFrame {
  timestampMs: number;
  source: InputSource;
  hands: readonly DetectedHand[];
}

export interface HandCursorSnapshot {
  side: HandSide;
  visible: boolean;
  pinched: boolean;
  x: number;
  y: number;
  pinchRatio: number;
}

export interface GestureConfig {
  pinchCloseThreshold?: number; // default 0.25
  pinchCloseFrames?: number; // default 2
  pinchOpenThreshold?: number; // default 0.40
  prePinchLookbackMs?: number; // default 80
  focusHoldMs?: number; // default 600
  focusMaxMove?: number; // default 0.028 normalized viewport
  trackingLossFreezeMs?: number; // default 150
  twoHandSpreadGain?: number; // default 2.2
  twoHandZoomGain?: number; // default 9.0
  viewportWidth?: number;
  viewportHeight?: number;
}

interface HistorySample {
  timestampMs: number;
  x: number;
  y: number;
}

interface TrackedSlot {
  side: HandSide;
  active: boolean;
  lastSeenMs: number;
  wristX: number;
  wristY: number;
  filter: OneEuroFilter2D;
  cursorX: number;
  cursorY: number;
  renderX: number;
  renderY: number;
  pinchRatio: number;
  pinched: boolean;
  closeFrameCount: number;
  requiresFreshPinch: boolean;
  pinchStartMs: number;
  grabPoint: ScreenPoint;
  focusFiredForPinch: boolean;
  history: HistorySample[];
}

/**
 * Pure Hand Gesture Engine (AGENT.md Rule 1).
 * Consumes 21-landmark HandFrames and ONLY emits typed Intent events.
 * Features:
 * - Wrist-proximity hand identity tracking (eliminates L/R label swaps)
 * - Palm-normalized (wrist 0 to middle MCP 9) pinch hysteresis (< 0.25 for 2 frames, > 0.40 open)
 * - One Euro smoothing (minCutoff: 1.0, beta: 0.007)
 * - 80 ms pre-pinch grab position buffer (eliminates pinch-down cursor drift)
 * - 600 ms stationary pinch-hold -> focus intent
 * - Two-hand simultaneous pinch-spread -> explode intent
 * - 150 ms tracking-loss freeze -> release(trackingLost: true) + requires fresh pinch to resume
 */
export class GestureEngine {
  private readonly emit: (intent: Intent) => void;
  private readonly cfg: Required<GestureConfig>;

  private readonly slots: Record<HandSide, TrackedSlot>;
  private twoHandActive = false;
  private lastTwoHandDist = 0;
  private twoHandZoomActive = false;
  private lastTwoHandPalmDist = 0;

  constructor(emit: (intent: Intent) => void, config: GestureConfig = {}) {
    this.emit = emit;
    this.cfg = {
      pinchCloseThreshold: config.pinchCloseThreshold ?? 0.25,
      pinchCloseFrames: config.pinchCloseFrames ?? 2,
      pinchOpenThreshold: config.pinchOpenThreshold ?? 0.40,
      prePinchLookbackMs: config.prePinchLookbackMs ?? 80,
      focusHoldMs: config.focusHoldMs ?? 600,
      focusMaxMove: config.focusMaxMove ?? 0.028,
      trackingLossFreezeMs: config.trackingLossFreezeMs ?? 150,
      twoHandSpreadGain: config.twoHandSpreadGain ?? 2.2,
      twoHandZoomGain: config.twoHandZoomGain ?? 9.0,
      viewportWidth: config.viewportWidth ?? 1366,
      viewportHeight: config.viewportHeight ?? 820,
    };

    this.slots = {
      left: this.createSlot('left'),
      right: this.createSlot('right'),
    };
  }

  setViewportSize(width: number, height: number): void {
    this.cfg.viewportWidth = Math.max(1, width);
    this.cfg.viewportHeight = Math.max(1, height);
  }

  private createSlot(side: HandSide): TrackedSlot {
    return {
      side,
      active: false,
      lastSeenMs: -Infinity,
      wristX: side === 'left' ? 0.3 : 0.7,
      wristY: 0.6,
      filter: new OneEuroFilter2D({ minCutoff: 1.0, beta: 0.007, dCutoff: 1.0 }),
      cursorX: 0.5,
      cursorY: 0.5,
      renderX: 0.5,
      renderY: 0.5,
      pinchRatio: 1,
      pinched: false,
      closeFrameCount: 0,
      requiresFreshPinch: false,
      pinchStartMs: 0,
      grabPoint: { x: 0.5, y: 0.5 },
      focusFiredForPinch: false,
      history: [],
    };
  }

  /**
   * Compute palm-normalized pinch ratio: dist(thumbTip 4, indexTip 8) / dist(wrist 0, middleMCP 9).
   */
  static computePinchRatio(landmarks: readonly Landmark3D[]): number {
    const wrist = landmarks[0];
    const thumb = landmarks[4];
    const index = landmarks[8];
    const midMcp = landmarks[9];
    if (!wrist || !thumb || !index || !midMcp) return 1;

    const palmScale = Math.max(Math.hypot(midMcp.x - wrist.x, midMcp.y - wrist.y), 1e-4);
    const pinchDist = Math.hypot(thumb.x - index.x, thumb.y - index.y);
    return pinchDist / palmScale;
  }

  /**
   * Detect a closed fist (index/middle/ring/pinky fingertips curled tightly toward the wrist)
   * so the user can sweep a fist to turn/orbit the view in ANY mode without grabbing parts.
   */
  static isClosedFist(landmarks: readonly Landmark3D[]): boolean {
    const wrist = landmarks[0];
    const midMcp = landmarks[9];
    if (!wrist || !midMcp || landmarks.length < 21) return false;
    const palmScale = Math.max(Math.hypot(midMcp.x - wrist.x, midMcp.y - wrist.y), 1e-4);
    const tipIndices = [8, 12, 16, 20];
    let avgTipDist = 0;
    for (const idx of tipIndices) {
      const tip = landmarks[idx];
      avgTipDist += Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
    }
    avgTipDist /= tipIndices.length;
    return avgTipDist / palmScale < 1.12;
  }

  /**
   * Assign up to 2 detected hands to 'left' / 'right' slots using wrist-proximity matching
   * so MediaPipe handedness flip glitches never swap active drags.
   */
  private assignHands(hands: readonly DetectedHand[]): Partial<Record<HandSide, DetectedHand>> {
    const assigned: Partial<Record<HandSide, DetectedHand>> = {};
    if (hands.length === 0) return assigned;

    const leftSlot = this.slots.left;
    const rightSlot = this.slots.right;

    if (hands.length === 1) {
      const h = hands[0];
      const wx = h.landmarks[0]?.x ?? 0.5;
      const wy = h.landmarks[0]?.y ?? 0.5;

      if (leftSlot.active && !rightSlot.active) {
        assigned.left = h;
      } else if (rightSlot.active && !leftSlot.active) {
        assigned.right = h;
      } else if (leftSlot.active && rightSlot.active) {
        const dL = Math.hypot(wx - leftSlot.wristX, wy - leftSlot.wristY);
        const dR = Math.hypot(wx - rightSlot.wristX, wy - rightSlot.wristY);
        if (dL <= dR) assigned.left = h;
        else assigned.right = h;
      } else if (h.handednessHint) {
        assigned[h.handednessHint] = h;
      } else {
        assigned[wx < 0.5 ? 'left' : 'right'] = h;
      }
      return assigned;
    }

    // 2 hands present: compare both pairings by total wrist distance if previously tracked
    const h0 = hands[0];
    const h1 = hands[1];
    const w0x = h0.landmarks[0]?.x ?? 0.3;
    const w0y = h0.landmarks[0]?.y ?? 0.5;
    const w1x = h1.landmarks[0]?.x ?? 0.7;
    const w1y = h1.landmarks[0]?.y ?? 0.5;

    if (leftSlot.active || rightSlot.active) {
      const costDirect =
        Math.hypot(w0x - leftSlot.wristX, w0y - leftSlot.wristY) +
        Math.hypot(w1x - rightSlot.wristX, w1y - rightSlot.wristY);
      const costSwapped =
        Math.hypot(w1x - leftSlot.wristX, w1y - leftSlot.wristY) +
        Math.hypot(w0x - rightSlot.wristX, w0y - rightSlot.wristY);
      if (costDirect <= costSwapped) {
        assigned.left = h0;
        assigned.right = h1;
      } else {
        assigned.left = h1;
        assigned.right = h0;
      }
    } else if (w0x <= w1x) {
      assigned.left = h0;
      assigned.right = h1;
    } else {
      assigned.left = h1;
      assigned.right = h0;
    }
    return assigned;
  }

  private lookupPrePinchPoint(slot: TrackedSlot, nowMs: number): ScreenPoint {
    const targetMs = nowMs - this.cfg.prePinchLookbackMs;
    let best: HistorySample | null = null;
    let bestDiff = Infinity;

    for (const sample of slot.history) {
      const diff = Math.abs(sample.timestampMs - targetMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = sample;
      }
    }
    return best ? { x: best.x, y: best.y } : { x: slot.cursorX, y: slot.cursorY };
  }

  processFrame(frame: HandFrame): void {
    const { timestampMs, source, hands } = frame;
    const assigned = this.assignHands(hands);

    const sides: HandSide[] = ['left', 'right'];
    for (const side of sides) {
      const slot = this.slots[side];
      const detected = assigned[side];

      if (!detected) {
        // Check 150 ms tracking-loss freeze
        if (slot.active && timestampMs - slot.lastSeenMs >= this.cfg.trackingLossFreezeMs) {
          if (slot.pinched) {
            slot.pinched = false;
            slot.closeFrameCount = 0;
            slot.requiresFreshPinch = true;
            this.emit({
              type: 'release',
              source,
              hand: side,
              point: { x: slot.cursorX, y: slot.cursorY },
              trackingLost: true,
              timestamp: timestampMs,
            });
          }
          slot.active = false;
          slot.history = [];
          slot.filter.reset();
        }
        continue;
      }

      const lm = detected.landmarks;
      const wrist = lm[0];
      const thumb = lm[4];
      const index = lm[8];
      if (!wrist || !thumb || !index) continue;

      const wasActive = slot.active;
      slot.active = true;
      slot.lastSeenMs = timestampMs;
      slot.wristX = wrist.x;
      slot.wristY = wrist.y;

      // Cursor tracks midpoint of thumb & index tips, smoothed by One Euro filter
      const rawX = (thumb.x + index.x) * 0.5;
      const rawY = (thumb.y + index.y) * 0.5;
      const smoothed = slot.filter.filter(rawX, rawY, timestampMs / 1000);

      const prevX = wasActive ? slot.cursorX : smoothed.x;
      const prevY = wasActive ? slot.cursorY : smoothed.y;
      slot.cursorX = smoothed.x;
      slot.cursorY = smoothed.y;
      if (!wasActive) {
        slot.renderX = smoothed.x;
        slot.renderY = smoothed.y;
      }

      // Push into rolling 220 ms history buffer for 80 ms pre-pinch drift elimination
      slot.history.push({ timestampMs, x: smoothed.x, y: smoothed.y });
      const cutoffMs = timestampMs - 220;
      while (slot.history.length > 1 && slot.history[0].timestampMs < cutoffMs) {
        slot.history.shift();
      }

      const ratio = GestureEngine.computePinchRatio(lm);
      slot.pinchRatio = ratio;

      // Closed-fist turn-view gesture (works in any mode without grabbing parts)
      const isFist =
        hands.length === 1 &&
        !slot.pinched &&
        ratio > this.cfg.pinchCloseThreshold &&
        GestureEngine.isClosedFist(lm);
      if (isFist) {
        const dxPx = (slot.cursorX - prevX) * this.cfg.viewportWidth;
        const dyPx = (slot.cursorY - prevY) * this.cfg.viewportHeight;
        if (Math.abs(dxPx) > 0.35 || Math.abs(dyPx) > 0.35) {
          this.emit({
            type: 'rotate',
            source,
            deltaAzimuth: -dxPx * 0.0085,
            deltaPolar: -dyPx * 0.0065,
            timestamp: timestampMs,
          });
        }
        continue;
      }

      // Tracking-loss recovery: require fingers to open (> 0.40) before allowing a fresh pinch
      if (slot.requiresFreshPinch) {
        if (ratio > this.cfg.pinchOpenThreshold) {
          slot.requiresFreshPinch = false;
        } else {
          this.emit({
            type: 'hover',
            source,
            hand: side,
            point: { x: slot.cursorX, y: slot.cursorY },
            timestamp: timestampMs,
          });
          continue;
        }
      }

      // Pinch hysteresis state machine
      if (!slot.pinched) {
        if (ratio < this.cfg.pinchCloseThreshold) {
          slot.closeFrameCount += 1;
        } else {
          slot.closeFrameCount = 0;
        }

        if (slot.closeFrameCount >= this.cfg.pinchCloseFrames) {
          slot.pinched = true;
          slot.pinchStartMs = timestampMs;
          slot.focusFiredForPinch = false;
          slot.grabPoint = this.lookupPrePinchPoint(slot, timestampMs);

          // If the other hand is NOT pinched, emit grab immediately
          const otherSide: HandSide = side === 'left' ? 'right' : 'left';
          if (!this.slots[otherSide].pinched) {
            this.emit({
              type: 'grab',
              source,
              hand: side,
              point: { x: slot.cursorX, y: slot.cursorY },
              grabPoint: slot.grabPoint,
              timestamp: timestampMs,
            });
          }
        } else {
          this.emit({
            type: 'hover',
            source,
            hand: side,
            point: { x: slot.cursorX, y: slot.cursorY },
            timestamp: timestampMs,
          });
        }
      } else {
        // Currently pinched: check for open (> 0.40)
        if (ratio > this.cfg.pinchOpenThreshold) {
          slot.pinched = false;
          slot.closeFrameCount = 0;
          if (!this.twoHandActive) {
            this.emit({
              type: 'release',
              source,
              hand: side,
              point: { x: slot.cursorX, y: slot.cursorY },
              timestamp: timestampMs,
            });
          }
        } else if (!this.twoHandActive) {
          // Single-hand pinch move + 600 ms stationary hold -> focus
          const dxPx = (slot.cursorX - prevX) * this.cfg.viewportWidth;
          const dyPx = (slot.cursorY - prevY) * this.cfg.viewportHeight;

          if (Math.abs(dxPx) > 0.05 || Math.abs(dyPx) > 0.05) {
            this.emit({
              type: 'move',
              source,
              hand: side,
              point: { x: slot.cursorX, y: slot.cursorY },
              deltaX: dxPx,
              deltaY: dyPx,
              timestamp: timestampMs,
            });
          }

          if (!slot.focusFiredForPinch && timestampMs - slot.pinchStartMs >= this.cfg.focusHoldMs) {
            const drift = Math.hypot(
              slot.cursorX - slot.grabPoint.x,
              slot.cursorY - slot.grabPoint.y
            );
            if (drift <= this.cfg.focusMaxMove) {
              slot.focusFiredForPinch = true;
              this.emit({
                type: 'focus',
                source,
                point: slot.grabPoint,
                timestamp: timestampMs,
              });
            }
          }
        }
      }
    }

    // Two-hand simultaneous pinch-spread -> explode intent
    const bothPinched = this.slots.left.pinched && this.slots.right.pinched;
    if (bothPinched) {
      this.twoHandZoomActive = false;
      const dist = Math.hypot(
        this.slots.right.cursorX - this.slots.left.cursorX,
        this.slots.right.cursorY - this.slots.left.cursorY
      );
      if (!this.twoHandActive) {
        this.twoHandActive = true;
        this.lastTwoHandDist = dist;
        // Release any active single-hand drag cleanly before entering 2-hand explode
        this.emit({
          type: 'release',
          source,
          point: { x: this.slots.left.cursorX, y: this.slots.left.cursorY },
          trackingLost: true,
          timestamp: timestampMs,
        });
      } else {
        const deltaSpread = dist - this.lastTwoHandDist;
        this.lastTwoHandDist = dist;
        if (Math.abs(deltaSpread) > 1e-4) {
          this.emit({
            type: 'explode',
            source,
            delta: deltaSpread * this.cfg.twoHandSpreadGain,
            timestamp: timestampMs,
          });
        }
      }
    } else if (this.twoHandActive) {
      this.twoHandActive = false;
    }

    // Two-hand OPEN palms (both hands visible, neither pinched):
    // Closing palms together -> Zoom Out (+deltaZoom), Spreading palms apart -> Zoom In (-deltaZoom)
    const bothOpenPalms =
      Boolean(assigned.left && assigned.right) &&
      !this.slots.left.pinched &&
      !this.slots.right.pinched &&
      this.slots.left.pinchRatio > this.cfg.pinchOpenThreshold &&
      this.slots.right.pinchRatio > this.cfg.pinchOpenThreshold;

    if (bothOpenPalms) {
      const palmDist = Math.hypot(
        this.slots.right.wristX - this.slots.left.wristX,
        this.slots.right.wristY - this.slots.left.wristY
      );
      if (!this.twoHandZoomActive) {
        this.twoHandZoomActive = true;
        this.lastTwoHandPalmDist = palmDist;
      } else {
        const deltaPalm = palmDist - this.lastTwoHandPalmDist;
        if (Math.abs(deltaPalm) > 0.004) {
          this.lastTwoHandPalmDist = palmDist;
          this.emit({
            type: 'rotate',
            source,
            deltaAzimuth: 0,
            deltaPolar: 0,
            // Closing palms together (deltaPalm < 0) -> positive deltaZoom (zoom out)
            // Opening palms apart (deltaPalm > 0) -> negative deltaZoom (zoom in)
            deltaZoom: -deltaPalm * this.cfg.twoHandZoomGain,
            timestamp: timestampMs,
          });
        }
      }
    } else {
      this.twoHandZoomActive = false;
    }
  }

  /**
   * 60 Hz smooth cursor interpolation between ≤ 30 Hz MediaPipe frames.
   */
  interpolateCursors(dt: number): [HandCursorSnapshot, HandCursorSnapshot] {
    const alpha = 1 - Math.exp(-24 * Math.min(dt, 0.05));
    const out: HandCursorSnapshot[] = [];

    for (const side of ['left', 'right'] as const) {
      const slot = this.slots[side];
      slot.renderX += (slot.cursorX - slot.renderX) * alpha;
      slot.renderY += (slot.cursorY - slot.renderY) * alpha;
      out.push({
        side,
        visible: slot.active,
        pinched: slot.pinched,
        x: slot.renderX,
        y: slot.renderY,
        pinchRatio: slot.pinchRatio,
      });
    }

    return out as [HandCursorSnapshot, HandCursorSnapshot];
  }
}
