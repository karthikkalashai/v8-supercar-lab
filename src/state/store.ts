import type { AppState, ToastMessage } from '../types';

export type StateListener<K extends keyof AppState = keyof AppState> = (
  state: Readonly<AppState>,
  changedKeys: ReadonlySet<K>
) => void;

export const INITIAL_STATE: AppState = {
  mode: 'explore',
  shellMode: 'xray',
  paintSwatch: 'crimson',
  explodeTarget: 0,
  explodeCurrent: 0,
  engineRunning: true,
  slowMotion: false,
  throttle: 0,
  rpm: 1100,
  hoveredPartId: null,
  selectedPartId: null,
  focusedPartId: null,
  showAlone: false,
  activeSystem: 'engine',
  removedPartIds: [],
  rightPanelCollapsed: false,
  cameraCardCollapsed: false,
  cameraState: 'off',
  handsDetected: { left: false, right: false },
  lightingQuality: 'unknown',
  audioEnabled: false,
  tutorialOpen: false,
  activeMission: null,
  toast: null,
  fps: 60,
  drawCalls: 0,
  triangles: 0,
};

export class Store {
  private state: AppState;
  private listeners = new Set<StateListener>();
  private toastCounter = 0;

  constructor(initial: Partial<AppState> = {}) {
    this.state = {
      ...INITIAL_STATE,
      ...initial,
      removedPartIds: [...(initial.removedPartIds ?? INITIAL_STATE.removedPartIds)],
      handsDetected: { ...(initial.handsDetected ?? INITIAL_STATE.handsDetected) },
    };
  }

  getState(): Readonly<AppState> {
    return this.state;
  }

  setState(patch: Partial<AppState>): void {
    const changed = new Set<keyof AppState>();
    const next = { ...this.state };

    for (const key of Object.keys(patch) as Array<keyof AppState>) {
      const value = patch[key];
      if (!Object.is(this.state[key], value)) {
        (next as Record<keyof AppState, unknown>)[key] = value;
        changed.add(key);
      }
    }

    if (changed.size === 0) return;
    this.state = next;
    for (const listener of this.listeners) {
      listener(this.state, changed);
    }
  }

  subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  showToast(text: string, tone: ToastMessage['tone'] = 'info'): number {
    const id = ++this.toastCounter;
    this.setState({ toast: { id, text, tone } });
    return id;
  }

  clearToast(id?: number): void {
    if (id !== undefined && this.state.toast?.id !== id) return;
    this.setState({ toast: null });
  }

  isRemoved(partId: string): boolean {
    return this.state.removedPartIds.includes(partId);
  }

  markRemoved(partId: string): void {
    if (this.isRemoved(partId)) return;
    this.setState({ removedPartIds: [...this.state.removedPartIds, partId] });
  }

  markFitted(partId: string): void {
    if (!this.isRemoved(partId)) return;
    this.setState({
      removedPartIds: this.state.removedPartIds.filter((id) => id !== partId),
    });
  }

  resetCar(): void {
    this.setState({
      removedPartIds: [],
      explodeTarget: 0,
      focusedPartId: null,
      selectedPartId: null,
      showAlone: false,
    });
  }
}

export const store = new Store();
