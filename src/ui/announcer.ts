import { getPartSpec } from '../car/partsCatalog';
import { getMissionById } from '../interaction/rules';
import { store } from '../state/store';

/**
 * Screen-reader ARIA live region announcing key state transitions
 * (mode changes, focused assembly, camera status, mission progress).
 */
export class AriaAnnouncer {
  private readonly liveEl: HTMLElement;
  private readonly unsubscribe: () => void;

  constructor(container: HTMLElement) {
    this.liveEl = document.createElement('div');
    this.liveEl.className = 'sr-only';
    this.liveEl.setAttribute('role', 'status');
    this.liveEl.setAttribute('aria-live', 'polite');
    this.liveEl.setAttribute('aria-atomic', 'true');
    container.appendChild(this.liveEl);

    this.unsubscribe = store.subscribe((state, changed) => {
      if (changed.has('mode')) {
        this.announce(`Mode switched to ${state.mode}`);
      } else if (changed.has('focusedPartId') && state.focusedPartId) {
        const spec = getPartSpec(state.focusedPartId);
        this.announce(`Inspecting ${spec.name}`);
      } else if (changed.has('activeMission') && state.activeMission?.completedAtMs) {
        const m = getMissionById(state.activeMission.missionId);
        if (m) this.announce(`Mission complete: ${m.title}`);
      } else if (changed.has('cameraState')) {
        if (state.cameraState === 'tracking') {
          this.announce('Webcam hand tracking active');
        } else if (state.cameraState === 'denied') {
          this.announce('Camera permission denied. Mouse and keyboard controls active.');
        }
      }
    });
  }

  announce(message: string): void {
    this.liveEl.textContent = '';
    requestAnimationFrame(() => {
      this.liveEl.textContent = message;
    });
  }

  dispose(): void {
    this.unsubscribe();
    this.liveEl.remove();
  }
}
