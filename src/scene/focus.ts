import * as THREE from 'three';
import type { CarAssembly } from '../car/carBuilder';
import type { SupercarShell } from '../car/shell';
import { store } from '../state/store';

/**
 * Manages Focus Mode isolation ("Show alone"), subtle ghosting of kinematic partners,
 * and hover/selection emissive highlights without mutating shared PBR materials permanently.
 */
export class FocusController {
  private readonly car: CarAssembly;
  private readonly shell: SupercarShell;
  private readonly ghostMat: THREE.MeshStandardMaterial;
  private readonly originalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private isIsolated = false;

  constructor(car: CarAssembly, shell: SupercarShell) {
    this.car = car;
    this.shell = shell;

    this.ghostMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.2,
      roughness: 0.7,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
    });

    // Snapshot original materials once so isolation restores 100% cleanly
    for (const asm of car.parts.values()) {
      asm.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          this.originalMaterials.set(obj, obj.material);
        }
      });
    }
  }

  sync(): void {
    const s = store.getState();
    const shouldIsolate = Boolean(s.focusedPartId && s.showAlone);

    if (!shouldIsolate) {
      if (this.isIsolated) {
        this.restoreAll();
        this.isIsolated = false;
      }
      // Restore shell visibility according to shellMode
      this.shell.setMode(s.shellMode);
      return;
    }

    this.isIsolated = true;
    const focusedId = s.focusedPartId!;
    const focusedAsm = this.car.parts.get(focusedId);
    const partnerIds = new Set(focusedAsm?.spec.worksWith ?? []);

    // Hide exterior shell during Show Alone isolation
    this.shell.group.visible = false;

    for (const [id, asm] of this.car.parts.entries()) {
      const isFocused = id === focusedId;
      const isPartner = partnerIds.has(id);

      if (isFocused) {
        asm.group.visible = true;
        this.restoreGroup(asm.group);
      } else if (isPartner) {
        // Keep immediate mechanical partners as a subtle ghost silhouette (like 5-focus.png!)
        asm.group.visible = true;
        this.applyGhost(asm.group);
      } else {
        asm.group.visible = false;
      }
    }
  }

  private applyGhost(group: THREE.Group): void {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.material = this.ghostMat;
        obj.castShadow = false;
      }
    });
  }

  private restoreGroup(group: THREE.Group): void {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const orig = this.originalMaterials.get(obj);
        if (orig) obj.material = orig;
        obj.castShadow = true;
      }
    });
  }

  private restoreAll(): void {
    for (const asm of this.car.parts.values()) {
      asm.group.visible = true;
      this.restoreGroup(asm.group);
    }
  }

  dispose(): void {
    this.restoreAll();
    this.ghostMat.dispose();
  }
}
