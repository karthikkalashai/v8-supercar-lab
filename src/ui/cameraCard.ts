import type { DetectedHand } from '../input/gestureEngine';
import { store } from '../state/store';

// Standard 21-point MediaPipe hand skeleton bone connections
const HAND_BONES: ReadonlyArray<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export interface CameraCardCallbacks {
  onToggleCamera: () => void;
  onOpenManual: () => void;
}

export class CameraCard {
  private readonly card: HTMLElement;
  private readonly reopenBtn: HTMLButtonElement;
  private readonly videoEl: HTMLVideoElement;
  private readonly canvasEl: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly lightingEl: HTMLElement;
  private readonly leftChipEl: HTMLElement;
  private readonly rightChipEl: HTMLElement;
  private readonly toggleCamBtn: HTMLButtonElement;
  private readonly overlayMsgEl: HTMLElement;
  private readonly unsubscribe: () => void;

  constructor(container: HTMLElement, callbacks: CameraCardCallbacks) {
    this.reopenBtn = document.createElement('button');
    this.reopenBtn.type = 'button';
    this.reopenBtn.className = 'camera-reopen-tab';
    this.reopenBtn.textContent = 'Camera';
    this.reopenBtn.hidden = true;
    this.reopenBtn.addEventListener('click', () => {
      store.setState({ cameraCardCollapsed: false });
    });
    container.appendChild(this.reopenBtn);

    this.card = document.createElement('section');
    this.card.className = 'camera-card';
    this.card.setAttribute('aria-label', 'Hand tracking camera preview');
    this.card.innerHTML = `
      <div class="cam-head">
        <span class="cam-title">Camera</span>
        <div class="cam-head-right">
          <span class="cam-light-chip" id="cam-light-chip" hidden>Good light</span>
          <button type="button" class="panel-collapse-btn" id="cam-collapse-btn" title="Collapse camera card" aria-label="Collapse camera card">–</button>
        </div>
      </div>
      <div class="cam-stage">
        <video class="cam-video" id="cam-video" playsinline muted></video>
        <canvas class="cam-skeleton" id="cam-canvas" width="200" height="126"></canvas>
        <div class="cam-placeholder" id="cam-placeholder">
          <span id="cam-placeholder-text">Mouse &amp; keyboard active</span>
          <button type="button" class="cam-enable-btn" id="cam-toggle-btn">Enable camera</button>
        </div>
      </div>
      <div class="cam-chips">
        <div class="cam-hand-pill" id="cam-chip-left"><span class="status-dot"></span>Left</div>
        <div class="cam-hand-pill" id="cam-chip-right"><span class="status-dot"></span>Right</div>
      </div>
      <div class="cam-footer-row">
        <button type="button" class="cam-footer-btn" id="cam-footer-toggle-btn">Enable camera</button>
        <button type="button" class="cam-manual-btn" id="cam-manual-btn" title="Open Gesture Manual">Manual</button>
      </div>
      <div class="cam-privacy">Runs locally · video never leaves browser</div>
    `;
    container.appendChild(this.card);

    this.videoEl = this.card.querySelector('#cam-video') as HTMLVideoElement;
    this.canvasEl = this.card.querySelector('#cam-canvas') as HTMLCanvasElement;
    this.ctx = this.canvasEl.getContext('2d');
    this.lightingEl = this.card.querySelector('#cam-light-chip')!;
    this.leftChipEl = this.card.querySelector('#cam-chip-left')!;
    this.rightChipEl = this.card.querySelector('#cam-chip-right')!;
    this.toggleCamBtn = this.card.querySelector('#cam-toggle-btn') as HTMLButtonElement;
    this.overlayMsgEl = this.card.querySelector('#cam-placeholder-text')!;

    this.card.querySelector('#cam-collapse-btn')!.addEventListener('click', () => {
      store.setState({ cameraCardCollapsed: true });
    });

    this.toggleCamBtn.addEventListener('click', callbacks.onToggleCamera);
    this.card.querySelector('#cam-footer-toggle-btn')!.addEventListener('click', callbacks.onToggleCamera);
    this.card.querySelector('#cam-manual-btn')!.addEventListener('click', callbacks.onOpenManual);

    this.sync();
    this.unsubscribe = store.subscribe((_s, changed) => {
      if (
        changed.has('cameraState') ||
        changed.has('handsDetected') ||
        changed.has('lightingQuality') ||
        changed.has('cameraCardCollapsed')
      ) {
        this.sync();
      }
    });
  }

  getVideoElement(): HTMLVideoElement {
    return this.videoEl;
  }

  drawSkeletons(hands: readonly DetectedHand[]): void {
    if (!this.ctx) return;
    const w = this.canvasEl.width;
    const h = this.canvasEl.height;
    this.ctx.clearRect(0, 0, w, h);
    if (hands.length === 0) return;

    this.ctx.strokeStyle = '#38bdf8';
    this.ctx.lineWidth = 1.6;
    this.ctx.fillStyle = '#e0f2fe';

    for (const hand of hands) {
      const lm = hand.landmarks;
      if (lm.length < 21) continue;

      this.ctx.beginPath();
      for (const [a, b] of HAND_BONES) {
        this.ctx.moveTo(lm[a].x * w, lm[a].y * h);
        this.ctx.lineTo(lm[b].x * w, lm[b].y * h);
      }
      this.ctx.stroke();

      for (const pt of lm) {
        this.ctx.beginPath();
        this.ctx.arc(pt.x * w, pt.y * h, 1.9, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }
  }

  private sync(): void {
    const s = store.getState();
    this.card.classList.toggle('collapsed', s.cameraCardCollapsed);
    this.reopenBtn.hidden = !s.cameraCardCollapsed;

    const placeholder = this.card.querySelector('#cam-placeholder') as HTMLElement;
    const isLive = s.cameraState === 'tracking';
    const isSim = s.cameraState === 'sim';

    this.videoEl.style.opacity = isLive ? '1' : '0';
    placeholder.hidden = isLive || isSim;

    if (s.cameraState === 'initializing') {
      this.overlayMsgEl.textContent = 'Loading MediaPipe…';
      this.toggleCamBtn.textContent = 'Cancel';
    } else if (s.cameraState === 'denied') {
      this.overlayMsgEl.textContent = 'Camera blocked · mouse active';
      this.toggleCamBtn.textContent = 'Retry camera';
    } else if (s.cameraState === 'error') {
      this.overlayMsgEl.textContent = 'Camera unavailable · mouse active';
      this.toggleCamBtn.textContent = 'Retry camera';
    } else {
      this.overlayMsgEl.textContent = 'Mouse & keyboard active';
      this.toggleCamBtn.textContent = 'Enable camera';
    }

    // Lighting quality badge
    if (isLive && s.lightingQuality !== 'unknown') {
      this.lightingEl.hidden = false;
      this.lightingEl.dataset.quality = s.lightingQuality;
      this.lightingEl.textContent =
        s.lightingQuality === 'good'
          ? 'Good light'
          : s.lightingQuality === 'fair'
            ? 'Fair light'
            : 'Low light';
    } else if (isSim) {
      this.lightingEl.hidden = false;
      this.lightingEl.dataset.quality = 'good';
      this.lightingEl.textContent = 'Sim hands';
    } else {
      this.lightingEl.hidden = true;
    }

    const footerBtn = this.card.querySelector('#cam-footer-toggle-btn') as HTMLButtonElement | null;
    if (footerBtn) {
      footerBtn.textContent = isLive
        ? 'Stop camera (use mouse)'
        : s.cameraState === 'initializing'
          ? 'Starting camera…'
          : isSim
            ? 'Sim mode active'
            : 'Enable camera';
      footerBtn.classList.toggle('active', isLive);
    }

    // Left / Right active hand chips
    this.leftChipEl.classList.toggle('active', s.handsDetected.left);
    this.rightChipEl.classList.toggle('active', s.handsDetected.right);
  }

  dispose(): void {
    this.unsubscribe();
    this.card.remove();
    this.reopenBtn.remove();
  }
}
