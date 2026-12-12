import type { Intent, ScreenPoint } from '../types';

export type IntentSink = (intent: Intent) => void;

/**
 * Mouse, wheel, and keyboard adapter.
 * Strictly follows AGENT.md Rule 1: ONLY emits typed Intent events — never raycasts
 * or mutates the Three.js scene or store directly.
 */
export class PointerAdapter {
  private readonly element: HTMLElement;
  private readonly emit: IntentSink;

  private pointerDown = false;
  private downX = 0;
  private downY = 0;
  private lastX = 0;
  private lastY = 0;
  private movedDistance = 0;
  private activePointerId: number | null = null;

  constructor(element: HTMLElement, emit: IntentSink) {
    this.element = element;
    this.emit = emit;

    this.element.addEventListener('pointerdown', this.onPointerDown);
    this.element.addEventListener('pointermove', this.onPointerMove);
    this.element.addEventListener('pointerup', this.onPointerUp);
    this.element.addEventListener('pointercancel', this.onPointerUp);
    this.element.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeyDown);
  }

  private toNormalized(clientX: number, clientY: number): ScreenPoint {
    const rect = this.element.getBoundingClientRect();
    const w = Math.max(rect.width, 1);
    const h = Math.max(rect.height, 1);
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / w)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / h)),
    };
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.button !== 2) return;
    this.pointerDown = true;
    this.activePointerId = e.pointerId;
    this.downX = e.clientX;
    this.downY = e.clientY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.movedDistance = 0;
    this.element.setPointerCapture(e.pointerId);

    const pt = this.toNormalized(e.clientX, e.clientY);
    this.emit({
      type: 'grab',
      source: 'pointer',
      point: pt,
      grabPoint: pt,
      timestamp: performance.now(),
    });
  };

  private onPointerMove = (e: PointerEvent): void => {
    const pt = this.toNormalized(e.clientX, e.clientY);
    const now = performance.now();

    if (!this.pointerDown) {
      this.emit({
        type: 'hover',
        source: 'pointer',
        point: pt,
        timestamp: now,
      });
      return;
    }

    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.movedDistance += Math.hypot(dx, dy);

    this.emit({
      type: 'move',
      source: 'pointer',
      point: pt,
      deltaX: dx,
      deltaY: dy,
      timestamp: now,
    });
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.pointerDown) return;
    this.pointerDown = false;
    if (this.activePointerId !== null && this.element.hasPointerCapture(this.activePointerId)) {
      this.element.releasePointerCapture(this.activePointerId);
    }
    this.activePointerId = null;

    const pt = this.toNormalized(e.clientX, e.clientY);
    const now = performance.now();
    const wasClick = this.movedDistance < 6 && Math.hypot(e.clientX - this.downX, e.clientY - this.downY) < 6;

    this.emit({
      type: 'release',
      source: 'pointer',
      point: pt,
      timestamp: now,
    });

    if (wasClick) {
      this.emit({
        type: 'focus',
        source: 'pointer',
        point: pt,
        timestamp: now,
      });
    }
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.emit({
      type: 'rotate',
      source: 'pointer',
      deltaAzimuth: 0,
      deltaPolar: 0,
      deltaZoom: e.deltaY * 0.0032,
      timestamp: performance.now(),
    });
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const now = performance.now();
    switch (e.key) {
      case 'r':
      case 'R':
        this.emit({ type: 'reset', source: 'keyboard', scope: 'view', timestamp: now });
        break;
      case 'Escape':
        this.emit({ type: 'focus', source: 'keyboard', partId: null, timestamp: now });
        break;
      case ' ':
        e.preventDefault();
        this.emit({ type: 'pause', source: 'keyboard', timestamp: now });
        break;
      case 'ArrowLeft':
        this.emit({ type: 'rotate', source: 'keyboard', deltaAzimuth: -0.14, deltaPolar: 0, timestamp: now });
        break;
      case 'ArrowRight':
        this.emit({ type: 'rotate', source: 'keyboard', deltaAzimuth: 0.14, deltaPolar: 0, timestamp: now });
        break;
      case 'ArrowUp':
        this.emit({ type: 'rotate', source: 'keyboard', deltaAzimuth: 0, deltaPolar: -0.1, timestamp: now });
        break;
      case 'ArrowDown':
        this.emit({ type: 'rotate', source: 'keyboard', deltaAzimuth: 0, deltaPolar: 0.1, timestamp: now });
        break;
      case '[':
        this.emit({ type: 'explode', source: 'keyboard', delta: -0.12, timestamp: now });
        break;
      case ']':
        this.emit({ type: 'explode', source: 'keyboard', delta: 0.12, timestamp: now });
        break;
    }
  };

  dispose(): void {
    this.element.removeEventListener('pointerdown', this.onPointerDown);
    this.element.removeEventListener('pointermove', this.onPointerMove);
    this.element.removeEventListener('pointerup', this.onPointerUp);
    this.element.removeEventListener('pointercancel', this.onPointerUp);
    this.element.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
  }
}
