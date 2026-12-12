import { store } from '../state/store';

interface TutorialStep {
  title: string;
  badge: string;
  body: string;
  tip: string;
}

const STEPS: readonly TutorialStep[] = [
  {
    badge: 'Step 1 of 3 · Explore & Camera',
    title: 'Turn, zoom & inspect the live V8',
    body: 'Turn the view by dragging, pinch-moving (in Explore), or sweeping a closed fist in any mode. Hold both open palms up and bring them together to zoom out, or move them apart to zoom in.',
    tip: 'Toggle Shell on (6 clearcoat paint swatches), Fresnel X-ray, or bare Shell off — and rev from 1,100 to 8,500 rpm or 60 rpm Slow motion.',
  },
  {
    badge: 'Step 2 of 3 · Explode & Focus',
    title: 'Blow apart 4 layers & isolate any part',
    body: 'Pinch both hands and spread apart — or drag the Exploded view slider — to open all 55 assemblies across 4 spring-damped layers with mount tether lines.',
    tip: 'Click any part (or hold a pinch for 600 ms) to enter Focus Mode with live 4-stroke tracking and clickable Works-with links.',
  },
  {
    badge: 'Step 3 of 3 · Teardown & Missions',
    title: 'Free removal & 4 real-order Guided Missions',
    body: 'Switch to Free removal to pull any assembly out and return it within the cyan magnetic snap ring, or pick Guided mode to complete 4 authentic mechanic jobs enforced by real service order.',
    tip: 'Keyboard shortcuts: R resets view · Space pauses engine · [ / ] explodes · Esc exits Focus Mode.',
  },
];

export class TutorialModal {
  private readonly backdrop: HTMLElement;
  private readonly unsubscribe: () => void;
  private stepIndex = 0;

  constructor(container: HTMLElement) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'tutorial-backdrop';
    this.backdrop.setAttribute('role', 'dialog');
    this.backdrop.setAttribute('aria-modal', 'true');
    this.backdrop.setAttribute('aria-label', 'V8 Supercar Lab quick guide');
    this.backdrop.hidden = true;
    container.appendChild(this.backdrop);

    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) this.close();
    });

    this.unsubscribe = store.subscribe((_s, changed) => {
      if (changed.has('tutorialOpen')) {
        if (store.getState().tutorialOpen) {
          this.stepIndex = 0;
          this.render();
          this.backdrop.hidden = false;
        } else {
          this.backdrop.hidden = true;
        }
      }
    });
  }

  private close(): void {
    store.setState({ tutorialOpen: false });
  }

  private render(): void {
    const step = STEPS[this.stepIndex];
    const isLast = this.stepIndex === STEPS.length - 1;
    const dotsHtml = STEPS.map(
      (_, i) => `<span class="tut-dot${i === this.stepIndex ? ' active' : ''}"></span>`
    ).join('');

    this.backdrop.innerHTML = `
      <div class="tutorial-modal">
        <div class="tut-badge">${step.badge}</div>
        <h2 class="tut-title">${step.title}</h2>
        <p class="tut-body">${step.body}</p>
        <div class="tut-tip">${step.tip}</div>
        <div class="tut-footer">
          <div class="tut-dots">${dotsHtml}</div>
          <div class="tut-actions">
            <button type="button" class="dock-btn" id="tut-skip-btn">Skip</button>
            ${this.stepIndex > 0 ? '<button type="button" class="dock-btn" id="tut-back-btn">Back</button>' : ''}
            <button type="button" class="dock-btn active" id="tut-next-btn">${isLast ? 'Start exploring' : 'Next'}</button>
          </div>
        </div>
      </div>
    `;

    this.backdrop.querySelector('#tut-skip-btn')?.addEventListener('click', () => this.close());
    this.backdrop.querySelector('#tut-back-btn')?.addEventListener('click', () => {
      this.stepIndex = Math.max(0, this.stepIndex - 1);
      this.render();
    });
    this.backdrop.querySelector('#tut-next-btn')?.addEventListener('click', () => {
      if (isLast) {
        this.close();
      } else {
        this.stepIndex += 1;
        this.render();
      }
    });
  }

  dispose(): void {
    this.unsubscribe();
    this.backdrop.remove();
  }
}
