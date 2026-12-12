import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { HandSide, LightingQuality, ScreenPoint } from '../types';
import type { DetectedHand, HandFrame, Landmark3D } from './gestureEngine';

export interface VirtualHandInput {
  side: HandSide;
  /** Normalized cursor position in [0, 1] */
  x: number;
  y: number;
  /** Desired palm-normalized pinch ratio (e.g., 0.15 = pinched, 0.65 = open) */
  pinchRatio: number;
}

/**
 * Synthesize an anatomically consistent 21-landmark MediaPipe hand whose
 * wrist-to-middle-MCP palm scale is `palmSize` and thumb-to-index tip distance
 * equals `pinchRatio * palmSize`, centered at `(x, y)`.
 */
export function makeSyntheticHand(input: VirtualHandInput, palmSize = 0.14): DetectedHand {
  const { side, x, y, pinchRatio } = input;
  const halfGap = pinchRatio * palmSize * 0.5;

  const landmarks: Landmark3D[] = Array.from({ length: 21 }, () => ({ x, y, z: 0 }));

  // Landmark 0: Wrist (below cursor)
  landmarks[0] = { x, y: y + palmSize, z: 0 };
  // Landmark 9: Middle MCP (directly above wrist by palmSize -> exact scale = palmSize)
  landmarks[9] = { x, y, z: 0 };
  // Landmark 4: Thumb tip & Landmark 8: Index tip centered on (x, y)
  landmarks[4] = { x: x - halfGap, y, z: 0 };
  landmarks[8] = { x: x + halfGap, y, z: 0 };

  const fingerOffsets = [-0.04, -0.015, 0.015, 0.04];
  const bases = [5, 9, 13, 17];
  for (let f = 0; f < 4; f++) {
    const bx = x + fingerOffsets[f];
    const bIdx = bases[f];
    landmarks[bIdx] = { x: bx, y: y + palmSize * 0.1, z: 0 };
    landmarks[bIdx + 1] = { x: bx, y: y - palmSize * 0.15, z: 0 };
    landmarks[bIdx + 2] = { x: bx, y: y - palmSize * 0.3, z: 0 };
    if (bIdx + 3 !== 8) {
      landmarks[bIdx + 3] = { x: bx, y: y - palmSize * 0.42, z: 0 };
    }
  }
  landmarks[1] = { x: x - 0.03, y: y + palmSize * 0.72, z: 0 };
  landmarks[2] = { x: x - 0.05, y: y + palmSize * 0.45, z: 0 };
  landmarks[3] = { x: x - halfGap - 0.015, y: y + palmSize * 0.2, z: 0 };

  return {
    landmarks,
    handednessHint: side,
  };
}

export interface SimHandApi {
  /** Inject a single synthetic hand frame directly into GestureEngine */
  pushFrame: (hands: VirtualHandInput[], timestampMs?: number) => void;
  /** Advance a virtual hand smoothly from A to B while pinched or open */
  dragHand: (
    side: HandSide,
    from: ScreenPoint,
    to: ScreenPoint,
    steps?: number,
    releaseAtEnd?: boolean
  ) => Promise<void>;
  /** Perform a two-hand pinch-spread gesture to explode or collapse the car */
  twoHandSpread: (startSpan: number, endSpan: number, steps?: number) => Promise<void>;
  /** Simulate 150ms+ tracking loss */
  dropTracking: (durationMs?: number) => Promise<void>;
  /** Project a 3D car part's current world position into normalized screen coordinates */
  getPartScreenPos: (partId: string) => ScreenPoint | null;
  /** Project a 3D car part's mount origin into normalized screen coordinates (for magnetic snap return) */
  getMountScreenPos: (partId: string) => ScreenPoint | null;
}

export function isSimModeEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('sim') === '1';
}

export class SimHandSource {
  private readonly onFrame: (frame: HandFrame) => void;
  private simTimeMs = 1000;

  constructor(onFrame: (frame: HandFrame) => void) {
    this.onFrame = onFrame;
  }

  pushHands(hands: VirtualHandInput[], timestampMs?: number): void {
    const ts = timestampMs ?? (this.simTimeMs += 34); // ~30 Hz step
    this.simTimeMs = Math.max(this.simTimeMs, ts);
    this.onFrame({
      timestampMs: ts,
      source: 'sim',
      hands: hands.map((h) => makeSyntheticHand(h)),
    });
  }

  async dragHand(
    side: HandSide,
    from: ScreenPoint,
    to: ScreenPoint,
    steps = 10,
    releaseAtEnd = true
  ): Promise<void> {
    // 24 open hover frames (~0.8s at 30 Hz) at `from` so One Euro filter and 80ms pre-pinch buffer converge to <1px on target
    for (let i = 0; i < 24; i++) {
      this.pushHands([{ side, x: from.x, y: from.y, pinchRatio: 0.65 }]);
    }
    // 2 closed frames to trigger pinch hysteresis (< 0.25 for 2 frames)
    for (let i = 0; i < 2; i++) {
      this.pushHands([{ side, x: from.x, y: from.y, pinchRatio: 0.14 }]);
    }
    // Interpolate drag path while pinched
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t;
      this.pushHands([{ side, x, y, pinchRatio: 0.14 }]);
      await new Promise((r) => requestAnimationFrame(r));
    }
    // Hold briefly at destination while pinched so One Euro filter settles cleanly at `to`
    for (let i = 0; i < 8; i++) {
      this.pushHands([{ side, x: to.x, y: to.y, pinchRatio: 0.14 }]);
      await new Promise((r) => requestAnimationFrame(r));
    }
    if (releaseAtEnd) {
      // Open fingers (> 0.40) to release cleanly
      this.pushHands([{ side, x: to.x, y: to.y, pinchRatio: 0.68 }]);
      await new Promise((r) => requestAnimationFrame(r));
    }
  }

  async twoHandSpread(startSpan: number, endSpan: number, steps = 10): Promise<void> {
    const cy = 0.5;
    const half0 = startSpan * 0.5;
    for (let i = 0; i < 2; i++) {
      this.pushHands([
        { side: 'left', x: 0.5 - half0, y: cy, pinchRatio: 0.65 },
        { side: 'right', x: 0.5 + half0, y: cy, pinchRatio: 0.65 },
      ]);
    }
    for (let i = 0; i < 2; i++) {
      this.pushHands([
        { side: 'left', x: 0.5 - half0, y: cy, pinchRatio: 0.14 },
        { side: 'right', x: 0.5 + half0, y: cy, pinchRatio: 0.14 },
      ]);
    }
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const half = (startSpan + (endSpan - startSpan) * t) * 0.5;
      this.pushHands([
        { side: 'left', x: 0.5 - half, y: cy, pinchRatio: 0.14 },
        { side: 'right', x: 0.5 + half, y: cy, pinchRatio: 0.14 },
      ]);
      await new Promise((r) => requestAnimationFrame(r));
    }
    const halfEnd = endSpan * 0.5;
    this.pushHands([
      { side: 'left', x: 0.5 - halfEnd, y: cy, pinchRatio: 0.68 },
      { side: 'right', x: 0.5 + halfEnd, y: cy, pinchRatio: 0.68 },
    ]);
  }

  async dropTracking(durationMs = 220): Promise<void> {
    this.pushHands([], this.simTimeMs + durationMs);
    await new Promise((r) => requestAnimationFrame(r));
  }
}

export interface LiveCameraCallbacks {
  onFrame: (frame: HandFrame) => void;
  onLighting: (quality: LightingQuality) => void;
  onStateChange: (state: 'off' | 'initializing' | 'tracking' | 'denied' | 'error') => void;
}

/**
 * Live self-hosted MediaPipe Hand Landmarker webcam source.
 * - Loads WASM & hand_landmarker.task exclusively from /mediapipe/ (zero runtime CDN).
 * - GPU delegate with automatic CPU fallback.
 * - 640x480 webcam feed throttled to <= 30 Hz, auto-pausing when document is hidden.
 * - Computes live lighting quality from downsampled luma.
 */
export class LiveWebcamHandSource {
  private readonly video: HTMLVideoElement;
  private readonly callbacks: LiveCameraCallbacks;

  private landmarker: HandLandmarker | null = null;
  private stream: MediaStream | null = null;
  private running = false;
  private lastInferMs = 0;
  private lastLumaMs = 0;
  private lumaCanvas: HTMLCanvasElement | null = null;
  private lumaCtx: CanvasRenderingContext2D | null = null;

  constructor(video: HTMLVideoElement, callbacks: LiveCameraCallbacks) {
    this.video = video;
    this.callbacks = callbacks;
  }

  isRunning(): boolean {
    return this.running;
  }

  async start(): Promise<void> {
    if (this.running) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.callbacks.onStateChange('error');
      return;
    }

    this.callbacks.onStateChange('initializing');

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: false,
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      this.callbacks.onStateChange(
        name === 'NotAllowedError' || name === 'PermissionDeniedError' ? 'denied' : 'error'
      );
      return;
    }

    this.video.srcObject = this.stream;
    this.video.muted = true;
    this.video.playsInline = true;
    await this.video.play();

    try {
      await this.ensureLandmarker();
    } catch {
      this.stop();
      this.callbacks.onStateChange('error');
      return;
    }

    this.running = true;
    this.callbacks.onStateChange('tracking');
  }

  private async ensureLandmarker(): Promise<void> {
    if (this.landmarker) return;
    const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');

    const baseOpts = {
      modelAssetPath: '/mediapipe/hand_landmarker.task',
    };

    try {
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { ...baseOpts, delegate: 'GPU' },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.5,
      });
    } catch {
      // Automatic CPU fallback when WebGL/GPU delegate is unavailable
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { ...baseOpts, delegate: 'CPU' },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.5,
      });
    }
  }

  /**
   * Call once per animation frame; internally throttled to <= 30 Hz and pauses when tab is hidden.
   */
  tick(nowMs: number): void {
    if (!this.running || !this.landmarker || document.hidden) return;
    if (this.video.readyState < 2) return;
    if (nowMs - this.lastInferMs < 33.3) return; // <= 30 Hz ceiling

    this.lastInferMs = nowMs;

    const result = this.landmarker.detectForVideo(this.video, nowMs);
    const hands: DetectedHand[] = [];

    if (result.landmarks) {
      for (let i = 0; i < result.landmarks.length; i++) {
        const raw = result.landmarks[i];
        // Mirror X so mirrored selfie preview matches screen-space hand movement
        const mirrored: Landmark3D[] = raw.map((pt) => ({
          x: 1 - pt.x,
          y: pt.y,
          z: pt.z,
        }));
        const label = result.handedness?.[i]?.[0]?.categoryName?.toLowerCase();
        // Because the feed is mirrored, MediaPipe's 'Left' corresponds to user's right hand on screen
        const hint: HandSide | undefined =
          label === 'left' ? 'right' : label === 'right' ? 'left' : undefined;
        hands.push({ landmarks: mirrored, handednessHint: hint });
      }
    }

    this.callbacks.onFrame({
      timestampMs: nowMs,
      source: 'hand',
      hands,
    });

    if (nowMs - this.lastLumaMs >= 1000) {
      this.lastLumaMs = nowMs;
      this.sampleLighting();
    }
  }

  private sampleLighting(): void {
    if (!this.lumaCanvas) {
      this.lumaCanvas = document.createElement('canvas');
      this.lumaCanvas.width = 32;
      this.lumaCanvas.height = 24;
      this.lumaCtx = this.lumaCanvas.getContext('2d', { willReadFrequently: true });
    }
    if (!this.lumaCtx) return;

    this.lumaCtx.drawImage(this.video, 0, 0, 32, 24);
    const data = this.lumaCtx.getImageData(0, 0, 32, 24).data;
    let sum = 0;
    const count = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    const mean = sum / Math.max(1, count);

    const quality: LightingQuality =
      mean < 45 || mean > 235 ? 'poor' : mean < 78 ? 'fair' : 'good';
    this.callbacks.onLighting(quality);
  }

  stop(): void {
    this.running = false;
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    this.video.srcObject = null;
    this.callbacks.onLighting('unknown');
    this.callbacks.onStateChange('off');
  }

  dispose(): void {
    this.stop();
    this.landmarker?.close();
    this.landmarker = null;
  }
}
