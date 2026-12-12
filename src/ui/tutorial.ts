import { store } from '../state/store';

export const WELCOME_STORAGE_KEY = 'v8_lab_seen_welcome';

export interface TutorialCallbacks {
  onEnableCameraAndStart: () => void;
}

interface GestureCard {
  icon: string;
  name: string;
  action: string;
  detail: string;
}

interface TourStep {
  badge: string;
  title: string;
  subtitle: string;
  cards: readonly GestureCard[];
  tip: string;
}

const ICON_FIST = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V8a2 2 0 0 0-4 0v2"/><path d="M14 10V7a2 2 0 0 0-4 0v3"/><path d="M10 10V8a2 2 0 0 0-4 0v6a6 6 0 0 0 12 0v-3a2 2 0 0 0-4 0"/><path d="M4 12h2"/><path d="M20 12h-2"/></svg>`;
const ICON_ZOOM = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17V9a1.5 1.5 0 0 1 3 0v4"/><path d="M17 17V9a1.5 1.5 0 0 0-3 0v4"/><path d="M3 12h4m0 0-1.5-1.5M7 12l-1.5 1.5"/><path d="M21 12h-4m0 0 1.5-1.5M17 12l1.5 1.5"/></svg>`;
const ICON_EXPLODE = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="7" cy="12" r="2.2"/><circle cx="17" cy="12" r="2.2"/><path d="M4 12H2m0 0 1.5-1.5M2 12l1.5 1.5"/><path d="M20 12h2m0 0-1.5-1.5M22 12l-1.5 1.5"/><path d="M10 12h4"/></svg>`;
const ICON_HOLD = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="rgba(56,189,248,0.35)"/><path d="M12 2v2"/><path d="M12 20v2"/></svg>`;
const ICON_GRAB = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M6 11l6-6 6 6"/><circle cx="12" cy="19" r="2"/></svg>`;
const ICON_SNAP = `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7" stroke-dasharray="3 2"/><path d="M9.5 12.2l1.8 1.8 3.5-3.8"/></svg>`;

const TOUR_STEPS: readonly TourStep[] = [
  {
    badge: 'Step 1 of 3 · 10 sec',
    title: 'Turn & Zoom the 3D View',
    subtitle: 'Move around the mid-engine V8 supercar effortlessly with one or two hands.',
    cards: [
      {
        icon: ICON_FIST,
        name: 'Turn / Orbit View',
        action: 'Closed fist + sweep (or pinch-drag in Explore)',
        detail: 'Rotate left/right or tilt up/down around the car in any mode without grabbing parts.',
      },
      {
        icon: ICON_ZOOM,
        name: 'Zoom Out & Zoom In',
        action: 'Two open palms together / apart',
        detail: 'Bring both open palms closer together to zoom out, or move them apart to zoom in.',
      },
    ],
    tip: 'Mouse works anytime too: left-drag to orbit, scroll wheel to zoom, R to reset view.',
  },
  {
    badge: 'Step 2 of 3 · 10 sec',
    title: 'Explode Layers & Focus Parts',
    subtitle: 'See inside all 55 assemblies and inspect the live flat-plane V8 engine.',
    cards: [
      {
        icon: ICON_EXPLODE,
        name: '4-Layer Exploded View',
        action: 'Pinch BOTH hands & spread apart',
        detail: 'Pinch thumb + index on both hands and pull apart to blow open all 4 layers (bring together to collapse).',
      },
      {
        icon: ICON_HOLD,
        name: 'Focus Mode & 4-Stroke Live',
        action: 'Pinch & hold still (0.6 s) on a part',
        detail: 'Isolates the assembly, swings to the best viewing angle, and shows specs + clickable Works-with links.',
      },
    ],
    tip: 'Toggle Shell on (6 clearcoat paints), Fresnel X-ray, or Shell off from the top bar.',
  },
  {
    badge: 'Step 3 of 3 · 10 sec',
    title: 'Remove Parts & Snap Back',
    subtitle: 'Tear down the car freely or complete 4 real-order mechanic Guided Missions.',
    cards: [
      {
        icon: ICON_GRAB,
        name: 'Grab & Pull Out',
        action: 'Pinch a part & drag clear (Free / Guided)',
        detail: 'Pinch thumb + index on any assembly, drag it outward, and open your fingers to detach it.',
      },
      {
        icon: ICON_SNAP,
        name: 'Magnetic Snap Refit',
        action: 'Drag back until ring turns green',
        detail: 'Return a removed part near its mount point — when the cyan ring turns green, release to snap it home.',
      },
    ],
    tip: '100% local privacy: MediaPipe runs inside your browser and webcam video never leaves your device.',
  },
];

export class TutorialModal {
  private readonly backdrop: HTMLElement;
  private readonly callbacks: TutorialCallbacks;
  private readonly unsubscribe: () => void;
  /** 'welcome' | 'manual' | 0..2 (30-sec tour steps) */
  private view: 'welcome' | 'manual' | number = 'welcome';

  constructor(container: HTMLElement, callbacks: TutorialCallbacks) {
    this.callbacks = callbacks;

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'tutorial-backdrop';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-label', 'V8 Supercar Lab gesture manual and guide');
    this.backdrop.hidden = true;
    container.appendChild(this.backdrop);

    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) this.dismiss();
    });

    this.unsubscribe = store.subscribe((_s, changed) => {
      if (changed.has('tutorialOpen')) {
        if (store.getState().tutorialOpen) {
          this.render();
          this.backdrop.hidden = false;
        } else {
          this.backdrop.hidden = true;
        }
      }
    });

    if (store.getState().tutorialOpen) {
      this.view = 'welcome';
      this.render();
      this.backdrop.hidden = false;
    }
  }

  openManual(): void {
    this.view = 'manual';
    store.setState({ tutorialOpen: true });
    this.render();
    this.backdrop.hidden = false;
  }

  openTour(): void {
    this.view = 0;
    store.setState({ tutorialOpen: true });
    this.render();
    this.backdrop.hidden = false;
  }

  private markSeen(): void {
    try {
      window.localStorage.setItem(WELCOME_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors in restricted contexts
    }
  }

  private dismiss(): void {
    this.markSeen();
    store.setState({ tutorialOpen: false });
  }

  private render(): void {
    if (this.view === 'welcome') {
      this.renderWelcome();
      return;
    }
    if (this.view === 'manual') {
      this.renderManual();
      return;
    }

    const stepIndex = this.view;
    const step = TOUR_STEPS[stepIndex];
    const isLast = stepIndex === TOUR_STEPS.length - 1;
    const dotsHtml = TOUR_STEPS.map(
      (_, i) => `<span class="tut-dot${i === stepIndex ? ' active' : ''}"></span>`
    ).join('');

    const cardsHtml = step.cards
      .map(
        (c) => `
          <div class="tut-gesture-card">
            <div class="tut-gesture-icon">${c.icon}</div>
            <div class="tut-gesture-copy">
              <div class="tut-gesture-name">${c.name}</div>
              <div class="tut-gesture-action">${c.action}</div>
              <div class="tut-gesture-detail">${c.detail}</div>
            </div>
          </div>
        `
      )
      .join('');

    const actionsHtml = isLast
      ? `
          <button type="button" class="dock-btn" id="tut-back-btn">Back</button>
          <button type="button" class="dock-btn" id="tut-mouse-btn">Start with Mouse</button>
          <button type="button" class="dock-btn active" id="tut-camera-btn">Enable Camera &amp; Start</button>
        `
      : `
          <button type="button" class="dock-btn" id="tut-skip-btn">Skip</button>
          <button type="button" class="dock-btn" id="tut-back-btn">Back</button>
          <button type="button" class="dock-btn active" id="tut-next-btn">Next →</button>
        `;

    this.backdrop.innerHTML = `
      <div class="tutorial-modal tutorial-wide">
        <div class="tut-top-bar">
          <div class="tut-badge">${step.badge}</div>
          <div class="tut-mode-tabs">
            <button type="button" class="tut-tab active" data-tut-tab="tour">30-sec Tour</button>
            <button type="button" class="tut-tab" data-tut-tab="manual">Gesture Manual</button>
          </div>
        </div>
        <h2 class="tut-title">${step.title}</h2>
        <p class="tut-body">${step.subtitle}</p>
        <div class="tut-gesture-grid">${cardsHtml}</div>
        <div class="tut-tip">${step.tip}</div>
        <div class="tut-footer">
          <div class="tut-dots">${dotsHtml}</div>
          <div class="tut-actions">${actionsHtml}</div>
        </div>
      </div>
    `;

    this.bindTabs();
    this.backdrop.querySelector('#tut-skip-btn')?.addEventListener('click', () => this.dismiss());
    this.backdrop.querySelector('#tut-mouse-btn')?.addEventListener('click', () => this.dismiss());
    this.backdrop.querySelector('#tut-camera-btn')?.addEventListener('click', () => {
      this.dismiss();
      this.callbacks.onEnableCameraAndStart();
    });
    this.backdrop.querySelector('#tut-back-btn')?.addEventListener('click', () => {
      this.view = stepIndex === 0 ? 'welcome' : stepIndex - 1;
      this.render();
    });
    this.backdrop.querySelector('#tut-next-btn')?.addEventListener('click', () => {
      this.view = Math.min(TOUR_STEPS.length - 1, stepIndex + 1);
      this.render();
    });
  }

  private renderManual(): void {
    const allCards = TOUR_STEPS.flatMap((s) => s.cards);
    const cardsHtml = allCards
      .map(
        (c) => `
          <div class="tut-gesture-card manual-card">
            <div class="tut-gesture-icon">${c.icon}</div>
            <div class="tut-gesture-copy">
              <div class="tut-gesture-name">${c.name}</div>
              <div class="tut-gesture-action">${c.action}</div>
              <div class="tut-gesture-detail">${c.detail}</div>
            </div>
          </div>
        `
      )
      .join('');

    this.backdrop.innerHTML = `
      <div class="tutorial-modal manual-modal">
        <div class="tut-top-bar">
          <div>
            <div class="tut-badge">Quick Reference</div>
            <h2 class="tut-title">Gesture &amp; Controls Manual</h2>
          </div>
          <div class="tut-mode-tabs">
            <button type="button" class="tut-tab" data-tut-tab="tour">30-sec Tour</button>
            <button type="button" class="tut-tab active" data-tut-tab="manual">Gesture Manual</button>
            <button type="button" class="panel-collapse-btn" id="tut-close-x" aria-label="Close manual">×</button>
          </div>
        </div>
        <div class="manual-grid">${cardsHtml}</div>
        <div class="manual-kbd-bar">
          <span><strong>Mouse:</strong> Left-drag orbit/grab · Click to Focus · Scroll zoom</span>
          <span><strong>Keys:</strong> <kbd>R</kbd> Reset · <kbd>Space</kbd> Pause V8 · <kbd>[</kbd> <kbd>]</kbd> Explode · <kbd>Esc</kbd> Exit Focus</span>
        </div>
        <div class="tut-footer">
          <span class="manual-note">Tip: Reopen anytime from the <strong>Manual</strong> button or <strong>?</strong> icon.</span>
          <div class="tut-actions">
            <button type="button" class="dock-btn active" id="tut-done-btn">Got it</button>
          </div>
        </div>
      </div>
    `;

    this.bindTabs();
    this.backdrop.querySelector('#tut-close-x')?.addEventListener('click', () => this.dismiss());
    this.backdrop.querySelector('#tut-done-btn')?.addEventListener('click', () => this.dismiss());
  }

  private bindTabs(): void {
    this.backdrop.querySelectorAll<HTMLButtonElement>('[data-tut-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tutTab;
        if (target === 'manual') {
          this.view = 'manual';
        } else {
          this.view = 0;
        }
        this.render();
      });
    });
  }

  private renderWelcome(): void {
    this.backdrop.innerHTML = `
      <div class="tutorial-modal welcome-modal">
        <div class="welcome-brand">
          <div class="brand-badge welcome-v8">V8</div>
          <div>
            <div class="tut-badge">Interactive 3D Engineering Lab</div>
            <h2 class="tut-title">Welcome to V8 Supercar Lab</h2>
          </div>
        </div>
        <p class="tut-body">
          Inspect a sculpted mid-engine GT supercar, run its flat-plane V8 engine in real time or slow motion,
          blow open all 55 mechanical assemblies, and complete 4 authentic mechanic teardown missions — controlled by
          <strong>webcam hand gestures</strong> or <strong>mouse &amp; keyboard</strong>.
        </p>
        <div class="welcome-highlights">
          <div class="welcome-pill">55 Interactive Assemblies</div>
          <div class="welcome-pill">Live Flat-Plane V8</div>
          <div class="welcome-pill">Webcam Hand Gestures</div>
          <div class="welcome-pill">4 Guided Missions</div>
        </div>
        <div class="welcome-privacy">
          Runs 100% locally in your browser · webcam video is never uploaded or recorded.
        </div>
        <div class="welcome-actions">
          <button type="button" class="dock-btn active welcome-primary" id="tut-start-tour-btn">
            30-sec Gesture Tour →
          </button>
          <button type="button" class="dock-btn" id="tut-open-manual-btn">
            Gesture Manual
          </button>
          <button type="button" class="dock-btn" id="tut-skip-btn">
            Skip
          </button>
        </div>
      </div>
    `;

    this.backdrop.querySelector('#tut-start-tour-btn')?.addEventListener('click', () => {
      this.view = 0;
      this.render();
    });
    this.backdrop.querySelector('#tut-open-manual-btn')?.addEventListener('click', () => {
      this.view = 'manual';
      this.render();
    });
    this.backdrop.querySelector('#tut-skip-btn')?.addEventListener('click', () => this.dismiss());
  }

  dispose(): void {
    this.unsubscribe();
    this.backdrop.remove();
  }
}

export function shouldShowWelcomeOnBoot(isSimMode: boolean): boolean {
  if (isSimMode || typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(WELCOME_STORAGE_KEY) !== '1';
  } catch {
    return false;
  }
}
