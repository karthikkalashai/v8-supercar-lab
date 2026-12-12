import { PAINT_SWATCHES, type AppMode, type PaintSwatchId, type ShellMode } from '../types';
import { PARTS } from '../car/partsCatalog';
import { store } from '../state/store';

export interface HudCallbacks {
  onResetView: () => void;
  onToggleAudio: () => void;
  onToggleHelp: () => void;
  onToggleCamera: () => void;
  onExplodeChange: (value: number) => void;
  onThrottleChange: (value: number) => void;
  onToggleEngine: () => void;
  onToggleSlowMo: () => void;
}

export class HudController {
  private readonly root: HTMLElement;
  private readonly unsubscribe: () => void;

  private fittedEl!: HTMLElement;
  private rpmValEl!: HTMLElement;
  private rpmBarEl!: HTMLElement;
  private handChipEl!: HTMLElement;
  private handDotEl!: HTMLElement;
  private handLabelEl!: HTMLElement;
  private audioBtn!: HTMLButtonElement;
  private explodeSlider!: HTMLInputElement;
  private explodePctEl!: HTMLElement;
  private throttleSlider!: HTMLInputElement;
  private engineBtn!: HTMLButtonElement;
  private slowmoBtn!: HTMLButtonElement;
  private paintRowEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private perfEl!: HTMLElement;

  private modeButtons = new Map<AppMode, HTMLButtonElement>();
  private shellButtons = new Map<ShellMode, HTMLButtonElement>();
  private swatchButtons = new Map<PaintSwatchId, HTMLButtonElement>();

  constructor(container: HTMLElement, callbacks: HudCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'hud-layer';
    this.root.innerHTML = this.buildMarkup();
    container.appendChild(this.root);

    this.bindElements(callbacks);
    this.sync();
    this.unsubscribe = store.subscribe(() => this.sync());
  }

  private buildMarkup(): string {
    const swatchesHtml = PAINT_SWATCHES.map(
      (sw) => `
        <button
          class="paint-swatch"
          type="button"
          data-swatch="${sw.id}"
          title="${sw.label}"
          aria-label="Paint: ${sw.label}"
          style="--swatch-color: ${sw.hex}"
        ></button>
      `
    ).join('');

    return `
      <header class="top-bar" role="banner">
        <div class="top-left">
          <div class="brand-group">
            <div class="brand-badge">V8</div>
            <div>
              <div class="brand-title">Supercar Lab</div>
              <div class="brand-sub">Mid-engine V8</div>
            </div>
          </div>

          <div class="segmented" role="group" aria-label="Interaction mode">
            <button type="button" class="seg-btn" data-mode="explore">Explore</button>
            <button type="button" class="seg-btn" data-mode="free">Free removal</button>
            <button type="button" class="seg-btn" data-mode="guided">Guided</button>
          </div>
        </div>

        <div class="top-center">
          <div class="metric-block">
            <span class="metric-label">Assemblies</span>
            <strong class="metric-val" id="hud-fitted">${PARTS.length} of ${PARTS.length} fitted</strong>
          </div>

          <div class="rpm-block">
            <span class="metric-label">Engine</span>
            <div class="rpm-track"><div class="rpm-fill" id="hud-rpm-fill"></div></div>
            <strong class="rpm-readout" id="hud-rpm">1,100</strong>
            <span class="metric-unit">rpm</span>
          </div>
        </div>

        <div class="top-right">
          <div class="segmented" role="group" aria-label="Exterior shell mode">
            <button type="button" class="seg-btn" data-shell="on">Shell on</button>
            <button type="button" class="seg-btn" data-shell="xray">X-ray</button>
            <button type="button" class="seg-btn" data-shell="off">Shell off</button>
          </div>

          <button type="button" class="hand-chip" id="hud-hand-chip" title="Toggle webcam hand tracking">
            <span class="status-dot" id="hud-hand-dot"></span>
            <span id="hud-hand-label">Mouse</span>
          </button>

          <button type="button" class="icon-btn" id="hud-reset-btn" title="Reset view (R)" aria-label="Reset view">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
          </button>

          <button type="button" class="icon-btn" id="hud-audio-btn" title="Toggle engine sound" aria-label="Toggle sound">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>
          </button>

          <button type="button" class="icon-btn" id="hud-help-btn" title="Controls & help" aria-label="Help">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          </button>
        </div>
      </header>

      <div class="toast-banner" id="hud-toast" role="status" aria-live="polite" hidden></div>

      <footer class="bottom-dock-wrap">
        <div class="paint-swatches-bar" id="hud-paint-row" hidden>
          <span class="paint-label">Paint</span>
          ${swatchesHtml}
        </div>

        <div class="bottom-dock">
          <label class="dock-control">
            <span>Exploded view</span>
            <input id="hud-explode-slider" type="range" min="0" max="100" value="0" />
            <span class="dock-pct" id="hud-explode-pct">0%</span>
          </label>

          <div class="dock-divider"></div>

          <label class="dock-control">
            <span>Throttle</span>
            <input id="hud-throttle-slider" type="range" min="0" max="100" value="0" />
          </label>

          <div class="dock-divider"></div>

          <button type="button" class="dock-btn active" id="hud-engine-btn">Engine running</button>
          <button type="button" class="dock-btn" id="hud-slowmo-btn">Slow motion</button>
        </div>
      </footer>

      <div class="corner-telemetry" id="hud-perf">Original unbranded design · 60 fps</div>
    `;
  }

  private bindElements(callbacks: HudCallbacks): void {
    this.fittedEl = this.root.querySelector('#hud-fitted')!;
    this.rpmValEl = this.root.querySelector('#hud-rpm')!;
    this.rpmBarEl = this.root.querySelector('#hud-rpm-fill')!;
    this.handChipEl = this.root.querySelector('#hud-hand-chip')!;
    this.handDotEl = this.root.querySelector('#hud-hand-dot')!;
    this.handLabelEl = this.root.querySelector('#hud-hand-label')!;
    this.audioBtn = this.root.querySelector('#hud-audio-btn')!;
    this.explodeSlider = this.root.querySelector('#hud-explode-slider')!;
    this.explodePctEl = this.root.querySelector('#hud-explode-pct')!;
    this.throttleSlider = this.root.querySelector('#hud-throttle-slider')!;
    this.engineBtn = this.root.querySelector('#hud-engine-btn')!;
    this.slowmoBtn = this.root.querySelector('#hud-slowmo-btn')!;
    this.paintRowEl = this.root.querySelector('#hud-paint-row')!;
    this.toastEl = this.root.querySelector('#hud-toast')!;
    this.perfEl = this.root.querySelector('#hud-perf')!;

    this.root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
      const mode = btn.dataset.mode as AppMode;
      this.modeButtons.set(mode, btn);
      btn.addEventListener('click', () => store.setState({ mode }));
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-shell]').forEach((btn) => {
      const shellMode = btn.dataset.shell as ShellMode;
      this.shellButtons.set(shellMode, btn);
      btn.addEventListener('click', () => store.setState({ shellMode }));
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-swatch]').forEach((btn) => {
      const swatch = btn.dataset.swatch as PaintSwatchId;
      this.swatchButtons.set(swatch, btn);
      btn.addEventListener('click', () => store.setState({ paintSwatch: swatch }));
    });

    this.handChipEl.addEventListener('click', callbacks.onToggleCamera);
    this.root.querySelector('#hud-reset-btn')!.addEventListener('click', callbacks.onResetView);
    this.audioBtn.addEventListener('click', callbacks.onToggleAudio);
    this.root.querySelector('#hud-help-btn')!.addEventListener('click', callbacks.onToggleHelp);

    this.explodeSlider.addEventListener('input', () => {
      callbacks.onExplodeChange(Number(this.explodeSlider.value) / 100);
    });

    this.throttleSlider.addEventListener('input', () => {
      callbacks.onThrottleChange(Number(this.throttleSlider.value) / 100);
    });

    this.engineBtn.addEventListener('click', callbacks.onToggleEngine);
    this.slowmoBtn.addEventListener('click', callbacks.onToggleSlowMo);
  }

  private sync(): void {
    const s = store.getState();

    // Mode buttons
    for (const [mode, btn] of this.modeButtons.entries()) {
      btn.classList.toggle('active', s.mode === mode);
    }

    // Shell buttons
    for (const [shell, btn] of this.shellButtons.entries()) {
      btn.classList.toggle('active', s.shellMode === shell);
    }

    // Paint swatches visible only when Shell on is active
    this.paintRowEl.hidden = s.shellMode !== 'on';
    for (const [id, btn] of this.swatchButtons.entries()) {
      btn.classList.toggle('active', s.paintSwatch === id);
    }

    // Fitted count
    const fitted = PARTS.length - s.removedPartIds.length;
    this.fittedEl.textContent = `${fitted} of ${PARTS.length} fitted`;

    // RPM readout & bar
    this.rpmValEl.textContent = s.rpm.toLocaleString();
    const rpmNorm = Math.max(0, Math.min(1, s.rpm / 8500));
    this.rpmBarEl.style.width = `${Math.max(4, Math.round(rpmNorm * 100))}%`;

    // Hand tracking chip
    const handCount = (s.handsDetected.left ? 1 : 0) + (s.handsDetected.right ? 1 : 0);
    if (s.cameraState === 'tracking' || s.cameraState === 'sim') {
      this.handDotEl.className = 'status-dot active';
      this.handLabelEl.textContent =
        handCount === 2 ? '2 hands' : handCount === 1 ? '1 hand' : 'Camera on';
    } else if (s.cameraState === 'initializing') {
      this.handDotEl.className = 'status-dot warn';
      this.handLabelEl.textContent = 'Starting…';
    } else {
      this.handDotEl.className = 'status-dot';
      this.handLabelEl.textContent = 'Enable camera';
    }

    // Audio icon
    this.audioBtn.classList.toggle('active', s.audioEnabled);

    // Explode & throttle sliders
    const expPct = Math.round(s.explodeTarget * 100);
    if (document.activeElement !== this.explodeSlider) {
      this.explodeSlider.value = String(expPct);
    }
    this.explodePctEl.textContent = `${expPct}%`;

    const thrPct = Math.round(s.throttle * 100);
    if (document.activeElement !== this.throttleSlider) {
      this.throttleSlider.value = String(thrPct);
    }

    // Engine / Slow-mo toggles
    this.engineBtn.classList.toggle('active', s.engineRunning);
    this.engineBtn.textContent = s.engineRunning ? 'Engine running' : 'Engine paused';

    this.slowmoBtn.classList.toggle('active', s.slowMotion);
    this.slowmoBtn.textContent = s.slowMotion ? '60 rpm · slowed' : 'Slow motion';

    // Toast
    if (s.toast) {
      this.toastEl.hidden = false;
      this.toastEl.textContent = s.toast.text;
      this.toastEl.dataset.tone = s.toast.tone;
    } else {
      this.toastEl.hidden = true;
    }

    // Subtle bottom-right telemetry
    this.perfEl.textContent = `Original unbranded design · ${s.fps} fps · ${s.drawCalls} calls · ${s.triangles.toLocaleString()} tris`;
  }

  dispose(): void {
    this.unsubscribe();
    this.root.remove();
  }
}
