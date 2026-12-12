import { GUIDED_MISSIONS, getMissionById } from '../interaction/rules';
import { getPartSpec } from '../car/partsCatalog';
import { store } from '../state/store';

export interface MissionPanelCallbacks {
  onStartMission: (missionId: string) => void;
  onExecuteStepPart: (partId: string, action: 'remove' | 'install') => void;
  onInspectPart: (partId: string) => void;
}

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export class MissionPanel {
  private readonly panel: HTMLElement;
  private readonly callbacks: MissionPanelCallbacks;
  private readonly unsubscribe: () => void;
  private timerEl: HTMLElement | null = null;

  constructor(container: HTMLElement, callbacks: MissionPanelCallbacks) {
    this.callbacks = callbacks;

    this.panel = document.createElement('aside');
    this.panel.className = 'right-panel mission-panel';
    this.panel.setAttribute('aria-label', 'Guided mechanic missions');
    this.panel.hidden = true;
    container.appendChild(this.panel);

    this.render();
    this.unsubscribe = store.subscribe((_s, changed) => {
      if (
        changed.has('mode') ||
        changed.has('activeMission') ||
        changed.has('removedPartIds')
      ) {
        this.render();
      }
    });
  }

  updateTimer(): void {
    const s = store.getState();
    if (!this.timerEl || !s.activeMission || s.activeMission.completedAtMs !== null) return;
    this.timerEl.textContent = formatElapsed(Date.now() - s.activeMission.startedAtMs);
  }

  private render(): void {
    const s = store.getState();
    if (s.mode !== 'guided') {
      this.panel.hidden = true;
      this.timerEl = null;
      return;
    }

    this.panel.hidden = false;

    if (!s.activeMission) {
      this.timerEl = null;
      this.renderMissionSelector();
      return;
    }

    const mission = getMissionById(s.activeMission.missionId);
    if (!mission) {
      this.renderMissionSelector();
      return;
    }

    const prog = s.activeMission;
    const isComplete = prog.completedAtMs !== null;
    const elapsed = formatElapsed((prog.completedAtMs ?? Date.now()) - prog.startedAtMs);
    const currentStep = mission.steps[prog.currentStepIndex];

    const stepsHtml = mission.steps
      .map((step, idx) => {
        const part = getPartSpec(step.partId);
        const done = idx < prog.currentStepIndex;
        const active = idx === prog.currentStepIndex && !isComplete;
        const verb = step.action === 'remove' ? 'Remove' : 'Refit';
        return `
          <div class="mission-step${done ? ' done' : ''}${active ? ' active' : ''}" data-step-index="${idx}">
            <span class="step-badge">${done ? '✓' : idx + 1}</span>
            <span class="step-text">${verb} ${part.name}</span>
          </div>
        `;
      })
      .join('');

    const activeActionHtml =
      !isComplete && currentStep
        ? `
          <div class="mission-active-box">
            <div class="mission-hint">${currentStep.hint}</div>
            <div class="mission-active-btns">
              <button
                type="button"
                class="focus-btn active"
                id="mission-do-step-btn"
                data-part-id="${currentStep.partId}"
                data-action="${currentStep.action}"
              >
                ${currentStep.action === 'remove' ? 'Remove' : 'Refit'} ${getPartSpec(currentStep.partId).name}
              </button>
            </div>
          </div>
        `
        : `
          <div class="mission-complete-box">
            <div class="mission-complete-title">Mission Complete!</div>
            <div class="mission-complete-meta">Time ${elapsed} · ${prog.mistakes} lock warnings</div>
            <button type="button" class="focus-btn active" id="mission-choose-another-btn">Choose another mission</button>
          </div>
        `;

    this.panel.innerHTML = `
      <div class="panel-header">
        <div class="panel-title">${mission.title}</div>
        <button type="button" class="panel-collapse-btn" id="mission-back-btn" title="All missions">↩</button>
      </div>
      <div class="mission-meta-bar">
        <span>Step ${Math.min(prog.currentStepIndex + 1, mission.steps.length)} of ${mission.steps.length}</span>
        <span id="mission-timer">${elapsed}</span>
      </div>
      ${activeActionHtml}
      <div class="mission-steps-list">${stepsHtml}</div>
    `;

    this.timerEl = this.panel.querySelector('#mission-timer');
    this.panel.querySelector('#mission-back-btn')?.addEventListener('click', () => {
      store.setState({ activeMission: null });
    });
    this.panel.querySelector('#mission-choose-another-btn')?.addEventListener('click', () => {
      store.setState({ activeMission: null });
    });
    this.panel.querySelector('#mission-do-step-btn')?.addEventListener('click', () => {
      if (currentStep) {
        this.callbacks.onExecuteStepPart(currentStep.partId, currentStep.action);
      }
    });
  }

  private renderMissionSelector(): void {
    const cardsHtml = GUIDED_MISSIONS.map(
      (m) => `
        <button type="button" class="mission-card" data-mission-id="${m.id}">
          <div class="mission-card-top">
            <span class="mission-card-title">${m.title}</span>
            <span class="mission-diff">${m.difficulty}</span>
          </div>
          <div class="mission-card-sub">${m.subtitle}</div>
          <div class="mission-card-steps">${m.steps.length} steps</div>
        </button>
      `
    ).join('');

    this.panel.innerHTML = `
      <div class="panel-header">
        <div class="panel-title">Guided Missions</div>
        <span class="panel-count">${GUIDED_MISSIONS.length} jobs</span>
      </div>
      <div class="mission-selector-list">${cardsHtml}</div>
    `;

    this.panel.querySelectorAll<HTMLButtonElement>('[data-mission-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.missionId;
        if (id) this.callbacks.onStartMission(id);
      });
    });
  }

  dispose(): void {
    this.unsubscribe();
    this.panel.remove();
  }
}
