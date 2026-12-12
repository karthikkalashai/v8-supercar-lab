import { describe, it, expect } from 'vitest';
import { GestureEngine } from '../../src/input/gestureEngine';
import { makeSyntheticHand } from '../../src/input/handSource';
import type { Intent } from '../../src/types';

describe('GestureEngine — pinch hysteresis, 80ms drift fix, 2-hand spread & tracking-loss freeze', () => {
  it('enforces palm-normalized pinch hysteresis (< 0.25 for 2 frames to close, > 0.40 to open)', () => {
    const intents: Intent[] = [];
    const engine = new GestureEngine((i) => intents.push(i));

    // Frame 1: open (ratio 0.6) -> hover
    engine.processFrame({
      timestampMs: 100,
      source: 'sim',
      hands: [makeSyntheticHand({ side: 'right', x: 0.5, y: 0.5, pinchRatio: 0.6 })],
    });
    expect(intents.at(-1)?.type).toBe('hover');

    // Frame 2: 1st closed frame (< 0.25) -> NOT grabbed yet (requires 2 consecutive frames)
    engine.processFrame({
      timestampMs: 133,
      source: 'sim',
      hands: [makeSyntheticHand({ side: 'right', x: 0.5, y: 0.5, pinchRatio: 0.18 })],
    });
    expect(intents.some((i) => i.type === 'grab')).toBe(false);

    // Frame 3: 2nd closed frame (< 0.25) -> emits grab!
    engine.processFrame({
      timestampMs: 166,
      source: 'sim',
      hands: [makeSyntheticHand({ side: 'right', x: 0.5, y: 0.5, pinchRatio: 0.18 })],
    });
    expect(intents.some((i) => i.type === 'grab')).toBe(true);

    // Frame 4: ratio 0.34 (inside hysteresis deadband 0.25..0.40) -> stays pinched (no release)
    engine.processFrame({
      timestampMs: 200,
      source: 'sim',
      hands: [makeSyntheticHand({ side: 'right', x: 0.51, y: 0.5, pinchRatio: 0.34 })],
    });
    expect(intents.some((i) => i.type === 'release')).toBe(false);

    // Frame 5: ratio 0.48 (> 0.40) -> releases cleanly
    engine.processFrame({
      timestampMs: 233,
      source: 'sim',
      hands: [makeSyntheticHand({ side: 'right', x: 0.51, y: 0.5, pinchRatio: 0.48 })],
    });
    expect(intents.at(-1)?.type).toBe('release');
  });

  it('uses the 80 ms pre-pinch buffered position to eliminate pinch-down drift', () => {
    const intents: Intent[] = [];
    const engine = new GestureEngine((i) => intents.push(i));

    // Steady open cursor at x=0.40 for 100ms
    for (let t = 0; t <= 100; t += 20) {
      engine.processFrame({
        timestampMs: t,
        source: 'sim',
        hands: [makeSyntheticHand({ side: 'right', x: 0.40, y: 0.50, pinchRatio: 0.65 })],
      });
    }

    // As fingers snap shut at t=120 & t=140, cursor drifts sharply to x=0.52
    engine.processFrame({
      timestampMs: 120,
      source: 'sim',
      hands: [makeSyntheticHand({ side: 'right', x: 0.48, y: 0.50, pinchRatio: 0.15 })],
    });
    engine.processFrame({
      timestampMs: 140,
      source: 'sim',
      hands: [makeSyntheticHand({ side: 'right', x: 0.52, y: 0.50, pinchRatio: 0.15 })],
    });

    const grab = intents.find((i) => i.type === 'grab');
    expect(grab).toBeDefined();
    if (grab && grab.type === 'grab') {
      // grabPoint comes from ~80ms prior (t=60 -> x=0.40), NOT the drifted 0.52!
      expect(grab.grabPoint.x).toBeCloseTo(0.40, 2);
    }
  });

  it('emits explode intents on two-hand simultaneous pinch-spread', () => {
    const intents: Intent[] = [];
    const engine = new GestureEngine((i) => intents.push(i));

    // Two frames pinched at span 0.20
    for (let i = 0; i < 2; i++) {
      engine.processFrame({
        timestampMs: 100 + i * 33,
        source: 'sim',
        hands: [
          makeSyntheticHand({ side: 'left', x: 0.40, y: 0.5, pinchRatio: 0.14 }),
          makeSyntheticHand({ side: 'right', x: 0.60, y: 0.5, pinchRatio: 0.14 }),
        ],
      });
    }

    // Spread hands apart to span 0.50
    engine.processFrame({
      timestampMs: 200,
      source: 'sim',
      hands: [
        makeSyntheticHand({ side: 'left', x: 0.25, y: 0.5, pinchRatio: 0.14 }),
        makeSyntheticHand({ side: 'right', x: 0.75, y: 0.5, pinchRatio: 0.14 }),
      ],
    });

    const explodeIntent = intents.find((i) => i.type === 'explode');
    expect(explodeIntent).toBeDefined();
    if (explodeIntent && explodeIntent.type === 'explode') {
      expect(explodeIntent.delta).toBeGreaterThan(0);
    }
  });

  it('freezes after 150 ms tracking loss and requires a fresh pinch (>0.40 open first) to resume', () => {
    const intents: Intent[] = [];
    const engine = new GestureEngine((i) => intents.push(i));

    // Pinch closed
    for (let i = 0; i < 2; i++) {
      engine.processFrame({
        timestampMs: 100 + i * 33,
        source: 'sim',
        hands: [makeSyntheticHand({ side: 'right', x: 0.5, y: 0.5, pinchRatio: 0.14 })],
      });
    }
    expect(intents.filter((i) => i.type === 'grab')).toHaveLength(1);

    // Tracking lost for 180ms (> 150ms)
    engine.processFrame({ timestampMs: 320, source: 'sim', hands: [] });
    const lostRelease = intents.find((i) => i.type === 'release' && i.trackingLost);
    expect(lostRelease).toBeDefined();

    // Hand reappears STILL pinched -> MUST NOT emit grab until opened first
    for (let i = 0; i < 3; i++) {
      engine.processFrame({
        timestampMs: 360 + i * 33,
        source: 'sim',
        hands: [makeSyntheticHand({ side: 'right', x: 0.5, y: 0.5, pinchRatio: 0.14 })],
      });
    }
    expect(intents.filter((i) => i.type === 'grab')).toHaveLength(1);

    // Open fingers (> 0.40) then fresh 2-frame pinch -> emits 2nd grab!
    engine.processFrame({
      timestampMs: 500,
      source: 'sim',
      hands: [makeSyntheticHand({ side: 'right', x: 0.5, y: 0.5, pinchRatio: 0.62 })],
    });
    engine.processFrame({
      timestampMs: 533,
      source: 'sim',
      hands: [makeSyntheticHand({ side: 'right', x: 0.5, y: 0.5, pinchRatio: 0.14 })],
    });
    engine.processFrame({
      timestampMs: 566,
      source: 'sim',
      hands: [makeSyntheticHand({ side: 'right', x: 0.5, y: 0.5, pinchRatio: 0.14 })],
    });
    expect(intents.filter((i) => i.type === 'grab')).toHaveLength(2);
  });

  it('emits focus intent after 600 ms stationary pinch-hold', () => {
    const intents: Intent[] = [];
    const engine = new GestureEngine((i) => intents.push(i));

    // Close pinch at t=100, 133 -> grab at t=133
    engine.processFrame({
      timestampMs: 100,
      source: 'sim',
      hands: [makeSyntheticHand({ side: 'right', x: 0.5, y: 0.5, pinchRatio: 0.14 })],
    });
    engine.processFrame({
      timestampMs: 133,
      source: 'sim',
      hands: [makeSyntheticHand({ side: 'right', x: 0.5, y: 0.5, pinchRatio: 0.14 })],
    });

    // Hold stationary past 600 ms (t=750)
    engine.processFrame({
      timestampMs: 750,
      source: 'sim',
      hands: [makeSyntheticHand({ side: 'right', x: 0.5, y: 0.5, pinchRatio: 0.14 })],
    });

    expect(intents.some((i) => i.type === 'focus')).toBe(true);
  });

  it('zooms out when closing two open palms together and zooms in when spreading open palms apart', () => {
    const intents: Intent[] = [];
    const engine = new GestureEngine((i) => intents.push(i));

    // Initial two open palms at span 0.50
    engine.processFrame({
      timestampMs: 100,
      source: 'sim',
      hands: [
        makeSyntheticHand({ side: 'left', x: 0.25, y: 0.5, pinchRatio: 0.65 }),
        makeSyntheticHand({ side: 'right', x: 0.75, y: 0.5, pinchRatio: 0.65 }),
      ],
    });

    // Bring open palms closer together (span 0.50 -> 0.24) -> Zoom Out (positive deltaZoom)
    engine.processFrame({
      timestampMs: 140,
      source: 'sim',
      hands: [
        makeSyntheticHand({ side: 'left', x: 0.38, y: 0.5, pinchRatio: 0.65 }),
        makeSyntheticHand({ side: 'right', x: 0.62, y: 0.5, pinchRatio: 0.65 }),
      ],
    });

    const zoomOut = intents.find((i) => i.type === 'rotate' && (i.deltaZoom ?? 0) > 0);
    expect(zoomOut).toBeDefined();

    intents.length = 0;

    // Move open palms further apart (span 0.24 -> 0.66) -> Zoom In (negative deltaZoom)
    engine.processFrame({
      timestampMs: 180,
      source: 'sim',
      hands: [
        makeSyntheticHand({ side: 'left', x: 0.17, y: 0.5, pinchRatio: 0.65 }),
        makeSyntheticHand({ side: 'right', x: 0.83, y: 0.5, pinchRatio: 0.65 }),
      ],
    });

    const zoomIn = intents.find((i) => i.type === 'rotate' && (i.deltaZoom ?? 0) < 0);
    expect(zoomIn).toBeDefined();
  });

  it('turns the camera view smoothly when sweeping a closed fist', () => {
    const intents: Intent[] = [];
    const engine = new GestureEngine((i) => intents.push(i));

    const makeFist = (cx: number, cy: number) => {
      const hand = makeSyntheticHand({ side: 'right', x: cx, y: cy, pinchRatio: 0.35 });
      const wrist = hand.landmarks[0];
      // Curl all 4 fingertips tight to the wrist/palm
      const lms = hand.landmarks.map((pt, idx) =>
        [8, 12, 16, 20].includes(idx) ? { x: wrist.x + 0.02, y: wrist.y - 0.04, z: 0 } : pt
      );
      return { landmarks: lms, handednessHint: 'right' as const };
    };

    engine.processFrame({ timestampMs: 100, source: 'sim', hands: [makeFist(0.45, 0.5)] });
    engine.processFrame({ timestampMs: 140, source: 'sim', hands: [makeFist(0.60, 0.48)] });

    const turn = intents.find((i) => i.type === 'rotate' && Math.abs(i.deltaAzimuth) > 0.01);
    expect(turn).toBeDefined();
  });
});
