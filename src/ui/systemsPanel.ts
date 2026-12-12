import { SYSTEMS, type SystemId } from '../types';
import { PARTS, PARTS_BY_SYSTEM } from '../car/partsCatalog';
import { store } from '../state/store';

export interface SystemsPanelCallbacks {
  onSelectPart: (partId: string) => void;
}

export class SystemsPanel {
  private readonly panel: HTMLElement;
  private readonly toggleTab: HTMLButtonElement;
  private readonly listContainer: HTMLElement;
  private readonly callbacks: SystemsPanelCallbacks;
  private readonly unsubscribe: () => void;

  constructor(container: HTMLElement, callbacks: SystemsPanelCallbacks) {
    this.callbacks = callbacks;

    this.toggleTab = document.createElement('button');
    this.toggleTab.type = 'button';
    this.toggleTab.className = 'panel-reopen-tab';
    this.toggleTab.textContent = 'Systems';
    this.toggleTab.title = 'Open Systems panel';
    this.toggleTab.addEventListener('click', () => {
      store.setState({ rightPanelCollapsed: false });
    });
    container.appendChild(this.toggleTab);

    this.panel = document.createElement('aside');
    this.panel.className = 'right-panel';
    this.panel.setAttribute('aria-label', 'Car systems and assemblies');
    this.panel.innerHTML = `
      <div class="panel-header">
        <div class="panel-title">Systems</div>
        <div class="panel-header-right">
          <span class="panel-count">${PARTS.length} assemblies</span>
          <button type="button" class="panel-collapse-btn" title="Collapse panel" aria-label="Collapse systems panel">×</button>
        </div>
      </div>
      <div class="systems-list" id="systems-tree"></div>
    `;
    container.appendChild(this.panel);

    this.listContainer = this.panel.querySelector('#systems-tree')!;
    this.panel.querySelector('.panel-collapse-btn')!.addEventListener('click', () => {
      store.setState({ rightPanelCollapsed: true });
    });

    this.render();
    this.unsubscribe = store.subscribe((_state, changed) => {
      if (
        changed.has('activeSystem') ||
        changed.has('selectedPartId') ||
        changed.has('removedPartIds') ||
        changed.has('rightPanelCollapsed') ||
        changed.has('focusedPartId') ||
        changed.has('mode')
      ) {
        this.render();
      }
    });
  }

  private render(): void {
    const s = store.getState();
    const hiddenByOtherPanel = Boolean(s.focusedPartId) || s.mode === 'guided';
    const collapsed = s.rightPanelCollapsed || hiddenByOtherPanel;
    this.panel.classList.toggle('collapsed', collapsed);
    this.toggleTab.hidden = !s.rightPanelCollapsed || hiddenByOtherPanel;

    if (collapsed) return;

    const removedSet = new Set(s.removedPartIds);
    const fragment = document.createDocumentFragment();

    for (const sys of SYSTEMS) {
      const sysParts = PARTS_BY_SYSTEM.get(sys.id) ?? [];
      const isExpanded = s.activeSystem === sys.id;
      const fittedCount = sysParts.filter((p) => !removedSet.has(p.id)).length;

      const groupEl = document.createElement('div');
      groupEl.className = `system-group${isExpanded ? ' expanded' : ''}`;

      const rowBtn = document.createElement('button');
      rowBtn.type = 'button';
      rowBtn.className = 'system-row';
      rowBtn.innerHTML = `
        <span class="system-row-left">
          <span class="system-swatch" style="background: ${sys.color}"></span>
          <span class="system-name">${sys.label}</span>
        </span>
        <span class="system-count">${fittedCount}</span>
      `;
      rowBtn.addEventListener('click', () => {
        const nextSys: SystemId | null = isExpanded ? null : sys.id;
        store.setState({ activeSystem: nextSys });
      });
      groupEl.appendChild(rowBtn);

      if (isExpanded) {
        const partsList = document.createElement('div');
        partsList.className = 'system-parts';
        for (const part of sysParts) {
          const isRemoved = removedSet.has(part.id);
          const isSelected = s.selectedPartId === part.id || s.focusedPartId === part.id;
          const partBtn = document.createElement('button');
          partBtn.type = 'button';
          partBtn.className = `part-row${isSelected ? ' selected' : ''}${isRemoved ? ' removed' : ''}`;
          partBtn.textContent = part.name;
          partBtn.addEventListener('click', () => {
            this.callbacks.onSelectPart(part.id);
          });
          partsList.appendChild(partBtn);
        }
        groupEl.appendChild(partsList);
      }

      fragment.appendChild(groupEl);
    }

    this.listContainer.replaceChildren(fragment);
  }

  dispose(): void {
    this.unsubscribe();
    this.panel.remove();
    this.toggleTab.remove();
  }
}
