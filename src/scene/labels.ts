import * as THREE from 'three';
import type { CarAssembly } from '../car/carBuilder';
import { SYSTEM_BY_ID } from '../types';
import { store } from '../state/store';

interface LabelNode {
  partId: string;
  systemLabel: string;
  name: string;
  anchorX: number;
  anchorY: number;
  boxX: number;
  boxY: number;
  width: number;
  height: number;
  dist: number;
}

const MAX_LABELS = 6;
const BOX_W = 166;
const BOX_H = 44;

export interface LabelCallbacks {
  onSelectLabel: (partId: string) => void;
}

/**
 * 3D -> 2D projected callout labels with crisp SVG leader lines and a
 * force-directed anti-overlap solver (capped to active system or top 6 nearest parts).
 */
export class LabelsOverlay {
  private readonly layer: HTMLDivElement;
  private readonly svg: SVGSVGElement;
  private readonly pillsRoot: HTMLDivElement;
  private readonly car: CarAssembly;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly callbacks: LabelCallbacks;

  private readonly pillEls = new Map<string, HTMLButtonElement>();
  private readonly scratchVec = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    car: CarAssembly,
    camera: THREE.PerspectiveCamera,
    callbacks: LabelCallbacks
  ) {
    this.car = car;
    this.camera = camera;
    this.callbacks = callbacks;

    this.layer = document.createElement('div');
    this.layer.className = 'labels-overlay';

    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'labels-svg');
    this.layer.appendChild(this.svg);

    this.pillsRoot = document.createElement('div');
    this.pillsRoot.className = 'labels-pills';
    this.layer.appendChild(this.pillsRoot);

    container.appendChild(this.layer);
  }

  update(viewportW: number, viewportH: number): void {
    const s = store.getState();

    // Hide callout clutter when inspecting a part in Show Alone mode or opaque Shell On at 0% explode
    if ((s.focusedPartId && s.showAlone) || (s.shellMode === 'on' && s.explodeTarget < 0.05)) {
      this.layer.style.display = 'none';
      return;
    }
    this.layer.style.display = '';

    const removedSet = new Set(s.removedPartIds);
    const candidates: LabelNode[] = [];

    for (const [id, asm] of this.car.parts.entries()) {
      if (removedSet.has(id) || !asm.group.visible) continue;

      // Filter to active system when collapsed/browsing unless Exploded View is open
      if (s.explodeTarget < 0.15 && s.activeSystem && asm.spec.system !== s.activeSystem) {
        if (id !== s.hoveredPartId && id !== s.selectedPartId && id !== s.focusedPartId) {
          continue;
        }
      }

      asm.group.getWorldPosition(this.scratchVec);
      const dist = this.camera.position.distanceTo(this.scratchVec);
      this.scratchVec.project(this.camera);

      // Behind camera or off-screen
      if (
        this.scratchVec.z > 1 ||
        this.scratchVec.x < -0.92 ||
        this.scratchVec.x > 0.92 ||
        this.scratchVec.y < -0.82 ||
        this.scratchVec.y > 0.82
      ) {
        continue;
      }

      const ax = (this.scratchVec.x * 0.5 + 0.5) * viewportW;
      const ay = (-this.scratchVec.y * 0.5 + 0.5) * viewportH;

      // Avoid right panel area if open
      const maxX = s.rightPanelCollapsed ? viewportW - 24 : viewportW - 300;
      if (ax > maxX || ay < 76 || ay > viewportH - 96) continue;

      candidates.push({
        partId: id,
        systemLabel: SYSTEM_BY_ID[asm.spec.system].label,
        name: asm.spec.name,
        anchorX: ax,
        anchorY: ay,
        boxX: ax - BOX_W / 2,
        boxY: ay - 62,
        width: BOX_W,
        height: BOX_H,
        dist,
      });
    }

    // Prioritize hovered/selected/focused, then nearest parts up to MAX_LABELS
    candidates.sort((a, b) => {
      const aPri = a.partId === s.hoveredPartId || a.partId === s.selectedPartId ? -100 : a.dist;
      const bPri = b.partId === s.hoveredPartId || b.partId === s.selectedPartId ? -100 : b.dist;
      return aPri - bPri;
    });

    const visible = candidates.slice(0, MAX_LABELS);

    // Iterative 2D force-directed anti-overlap solver
    const pad = 10;
    const minX = 16;
    const maxX = (s.rightPanelCollapsed ? viewportW - 18 : viewportW - 296) - BOX_W;
    const minY = 74;
    const maxY = viewportH - 122 - BOX_H;

    for (let iter = 0; iter < 8; iter++) {
      for (let i = 0; i < visible.length; i++) {
        for (let j = i + 1; j < visible.length; j++) {
          const a = visible[i];
          const b = visible[j];
          const overlapX = (a.width + b.width) * 0.5 + pad - Math.abs(a.boxX - b.boxX);
          const overlapY = (a.height + b.height) * 0.5 + pad - Math.abs(a.boxY - b.boxY);
          if (overlapX > 0 && overlapY > 0) {
            if (overlapY < overlapX) {
              const push = overlapY * 0.52;
              if (a.boxY <= b.boxY) {
                a.boxY -= push;
                b.boxY += push;
              } else {
                a.boxY += push;
                b.boxY -= push;
              }
            } else {
              const push = overlapX * 0.52;
              if (a.boxX <= b.boxX) {
                a.boxX -= push;
                b.boxX += push;
              } else {
                a.boxX += push;
                b.boxX -= push;
              }
            }
          }
        }
      }
      for (const n of visible) {
        n.boxX = Math.max(minX, Math.min(maxX, n.boxX));
        n.boxY = Math.max(minY, Math.min(maxY, n.boxY));
      }
    }

    // Sync DOM pills & SVG leader lines
    const activeIds = new Set(visible.map((v) => v.partId));
    for (const [id, el] of this.pillEls.entries()) {
      if (!activeIds.has(id)) {
        el.remove();
        this.pillEls.delete(id);
      }
    }

    const svgLines: string[] = [];
    for (const n of visible) {
      let pill = this.pillEls.get(n.partId);
      if (!pill) {
        pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'scene-label-pill';
        pill.innerHTML = `<span class="lbl-sys">${n.systemLabel}</span><span class="lbl-name">${n.name}</span>`;
        pill.addEventListener('click', (e) => {
          e.stopPropagation();
          this.callbacks.onSelectLabel(n.partId);
        });
        this.pillsRoot.appendChild(pill);
        this.pillEls.set(n.partId, pill);
      }
      pill.classList.toggle('active', n.partId === s.hoveredPartId || n.partId === s.selectedPartId);
      pill.style.transform = `translate3d(${Math.round(n.boxX)}px, ${Math.round(n.boxY)}px, 0)`;

      const cx = Math.round(n.boxX + n.width * 0.5);
      const cy = Math.round(n.boxY + n.height);
      const ax = Math.round(n.anchorX);
      const ay = Math.round(n.anchorY);
      svgLines.push(
        `<line x1="${cx}" y1="${cy}" x2="${ax}" y2="${ay}" class="lbl-line" />` +
          `<circle cx="${ax}" cy="${ay}" r="3.2" class="lbl-dot" />`
      );
    }

    this.svg.setAttribute('viewBox', `0 0 ${viewportW} ${viewportH}`);
    this.svg.innerHTML = svgLines.join('');
  }

  dispose(): void {
    this.layer.remove();
  }
}
