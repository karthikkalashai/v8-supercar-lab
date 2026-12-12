import { getPartSpec } from '../car/partsCatalog';
import { SYSTEM_BY_ID } from '../types';
import type { StrokePhase } from '../car/engineSim';
import { store } from '../state/store';

export interface FocusCardCallbacks {
  onClose: () => void;
  onSelectWorksWith: (partId: string) => void;
  onToggleShowAlone: () => void;
  onToggleSlowMo: () => void;
  onRemoveOrRefit: (partId: string, currentlyRemoved: boolean) => void;
}

const STROKE_STEPS: ReadonlyArray<{ key: StrokePhase; num: number; label: string }> = [
  { key: 'intake', num: 1, label: 'Intake' },
  { key: 'compression', num: 2, label: 'Squeeze' },
  { key: 'power', num: 3, label: 'Power' },
  { key: 'exhaust', num: 4, label: 'Exhaust' },
];

export class FocusCard {
  private readonly panel: HTMLElement;
  private readonly callbacks: FocusCardCallbacks;
  private readonly unsubscribe: () => void;
  private strokeEls = new Map<StrokePhase, HTMLElement>();
  private lastStroke: StrokePhase | null = null;
  private renderedPartId: string | null = null;

  constructor(container: HTMLElement, callbacks: FocusCardCallbacks) {
    this.callbacks = callbacks;

    this.panel = document.createElement('aside');
    this.panel.className = 'right-panel focus-card';
    this.panel.setAttribute('aria-label', 'Selected assembly details');
    this.panel.hidden = true;
    container.appendChild(this.panel);

    this.render();
    this.unsubscribe = store.subscribe((_s, changed) => {
      if (
        changed.has('focusedPartId') ||
        changed.has('showAlone') ||
        changed.has('slowMotion') ||
        changed.has('removedPartIds') ||
        changed.has('mode')
      ) {
        this.render();
      }
    });
  }

  updateStroke(stroke: StrokePhase): void {
    if (this.panel.hidden || !this.renderedPartId || this.lastStroke === stroke) return;
    this.lastStroke = stroke;
    for (const [key, el] of this.strokeEls.entries()) {
      el.classList.toggle('active', key === stroke);
    }
  }

  private render(): void {
    const s = store.getState();
    if (!s.focusedPartId || s.mode === 'guided') {
      this.panel.hidden = true;
      this.renderedPartId = null;
      return;
    }

    const spec = getPartSpec(s.focusedPartId);
    const sys = SYSTEM_BY_ID[spec.system];
    const isRemoved = s.removedPartIds.includes(spec.id);
    this.panel.hidden = false;
    this.renderedPartId = spec.id;
    this.lastStroke = null;
    this.strokeEls.clear();

    const strokeHtml = spec.enginePart
      ? `
        <div class="focus-section">
          <div class="focus-section-label">Four-stroke cycle · cylinder 1</div>
          <div class="stroke-grid">
            ${STROKE_STEPS.map(
              (st) => `
                <div class="stroke-cell" data-stroke="${st.key}">
                  <span class="stroke-num">${st.num}</span>
                  <span class="stroke-lbl">${st.label}</span>
                </div>
              `
            ).join('')}
          </div>
        </div>
      `
      : '';

    const worksWithHtml = spec.worksWith
      .map((peerId) => {
        const peer = getPartSpec(peerId);
        return `<button type="button" class="works-pill" data-peer="${peerId}">${peer.name}</button>`;
      })
      .join('');

    const specsHtml = spec.specs
      .map(
        (st) => `
          <div class="spec-tile">
            <div class="spec-val">${st.value}</div>
            <div class="spec-lbl">${st.label}</div>
          </div>
        `
      )
      .join('');

    this.panel.innerHTML = `
      <div class="focus-head">
        <span class="focus-eyebrow">${sys.label} · selected</span>
        <button type="button" class="panel-collapse-btn" id="focus-close-btn" title="Close Focus Mode (Esc)" aria-label="Close Focus Mode">×</button>
      </div>
      <div class="focus-body">
        <h2 class="focus-title">${spec.name}</h2>
        <p class="focus-summary">${spec.summary}</p>

        ${strokeHtml}

        <div class="focus-section">
          <div class="focus-section-label">Works with</div>
          <div class="works-pills">${worksWithHtml}</div>
        </div>

        <div class="focus-section">
          <div class="focus-section-label">Typical figures for this class</div>
          <div class="spec-grid">${specsHtml}</div>
        </div>

        <div class="focus-actions">
          <button type="button" class="focus-btn${s.showAlone ? ' active' : ''}" id="focus-alone-btn">
            ${s.showAlone ? 'Show full car' : 'Show alone'}
          </button>
          <button type="button" class="focus-btn${s.slowMotion ? ' active' : ''}" id="focus-slowmo-btn">
            ${s.slowMotion ? '60 rpm · slowed' : 'Slow motion'}
          </button>
          <button type="button" class="focus-btn${isRemoved ? ' active' : ''}" id="focus-remove-btn">
            ${isRemoved ? 'Refit' : 'Remove'}
          </button>
        </div>
      </div>
    `;

    this.panel.querySelectorAll<HTMLElement>('[data-stroke]').forEach((el) => {
      this.strokeEls.set(el.dataset.stroke as StrokePhase, el);
    });

    this.panel.querySelector('#focus-close-btn')?.addEventListener('click', this.callbacks.onClose);
    this.panel.querySelector('#focus-alone-btn')?.addEventListener('click', this.callbacks.onToggleShowAlone);
    this.panel.querySelector('#focus-slowmo-btn')?.addEventListener('click', this.callbacks.onToggleSlowMo);
    this.panel.querySelector('#focus-remove-btn')?.addEventListener('click', () => {
      this.callbacks.onRemoveOrRefit(spec.id, isRemoved);
    });

    this.panel.querySelectorAll<HTMLButtonElement>('[data-peer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const peerId = btn.dataset.peer;
        if (peerId) this.callbacks.onSelectWorksWith(peerId);
      });
    });
  }

  dispose(): void {
    this.unsubscribe();
    this.panel.remove();
  }
}
