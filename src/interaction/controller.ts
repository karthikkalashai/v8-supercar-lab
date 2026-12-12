import * as THREE from 'three';
import type { CarAssembly } from '../car/carBuilder';
import type { CameraRig } from '../scene/cameraRig';
import type { ExplodeController } from '../scene/explode';
import type { EngineSim } from '../car/engineSim';
import type { EngineAudioSynth } from '../audio/synth';
import type { Intent, ScreenPoint } from '../types';
import { store } from '../state/store';
import { canInstallPart, canRemovePart, getMissionById, isWithinSnapZone } from './rules';

interface FlyBackAnim {
  partId: string;
  target: THREE.Vector3;
}

/**
 * Unified Interaction Controller (AGENT.md Rule 1).
 * The ONLY module allowed to raycast or mutate scene part positions and store state
 * in response to user Intents from pointer, keyboard, or hand gestures.
 */
export class InteractionController {
  private readonly car: CarAssembly;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly cameraRig: CameraRig;
  private readonly explode: ExplodeController;
  private readonly engineSim: EngineSim;
  private readonly synth: EngineAudioSynth;

  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly dragPlane = new THREE.Plane();
  private readonly planeHit = new THREE.Vector3();
  private readonly dragOffset = new THREE.Vector3();

  private readonly snapRing: THREE.Mesh;
  private readonly ghostMount: THREE.Mesh;

  private activeMode: 'none' | 'orbit' | 'drag' = 'none';
  private draggedPartId: string | null = null;
  private flyBacks = new Map<string, FlyBackAnim>();
  private toastTimer: number | null = null;

  constructor(
    scene: THREE.Scene,
    car: CarAssembly,
    camera: THREE.PerspectiveCamera,
    cameraRig: CameraRig,
    explode: ExplodeController,
    engineSim: EngineSim,
    synth: EngineAudioSynth
  ) {
    this.car = car;
    this.camera = camera;
    this.cameraRig = cameraRig;
    this.explode = explode;
    this.engineSim = engineSim;
    this.synth = synth;

    // Magnetic snap ring indicator at the dragged part's mount origin
    const ringGeo = new THREE.RingGeometry(0.16, 0.21, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthTest: false,
    });
    this.snapRing = new THREE.Mesh(ringGeo, ringMat);
    this.snapRing.visible = false;
    this.snapRing.renderOrder = 20;
    scene.add(this.snapRing);

    // Subtle ghost silhouette sphere at the mount point while a part is being dragged
    const ghostGeo = new THREE.SphereGeometry(0.11, 18, 14);
    const ghostMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.ghostMount = new THREE.Mesh(ghostGeo, ghostMat);
    this.ghostMount.visible = false;
    scene.add(this.ghostMount);
  }

  getDraggedPartId(): string | null {
    return this.draggedPartId;
  }

  handleIntent(intent: Intent): void {
    switch (intent.type) {
      case 'hover':
        this.onHover(intent.point);
        break;
      case 'grab':
        this.onGrab(intent.grabPoint);
        break;
      case 'move':
        this.onMove(intent.point, intent.deltaX, intent.deltaY);
        break;
      case 'release':
        this.onRelease(Boolean(intent.trackingLost));
        break;
      case 'rotate':
        this.cameraRig.applyRotate(intent.deltaAzimuth, intent.deltaPolar, intent.deltaZoom ?? 0);
        break;
      case 'explode': {
        const cur = store.getState().explodeTarget;
        const next =
          intent.value !== undefined
            ? Math.max(0, Math.min(1, intent.value))
            : Math.max(0, Math.min(1, cur + (intent.delta ?? 0)));
        store.setState({ explodeTarget: next });
        break;
      }
      case 'focus':
        if (intent.partId !== undefined) {
          if (intent.partId === null) {
            this.exitFocus();
          } else {
            this.enterFocus(intent.partId);
          }
        } else if (intent.point) {
          const hitId = this.raycastPart(intent.point);
          if (hitId) {
            this.enterFocus(hitId);
          }
        }
        break;
      case 'reset':
        if (intent.scope === 'car' || intent.scope === 'all') {
          this.resetCarAndView();
        } else {
          this.cameraRig.resetView();
          store.setState({ focusedPartId: null, selectedPartId: null, showAlone: false });
        }
        break;
      case 'pause': {
        const next =
          intent.paused !== undefined ? !intent.paused : !store.getState().engineRunning;
        this.engineSim.setRunning(next);
        store.setState({ engineRunning: next });
        break;
      }
    }
  }

  private raycastPart(point: ScreenPoint): string | null {
    this.ndc.set(point.x * 2 - 1, -(point.y * 2 - 1));
    this.raycaster.setFromCamera(this.ndc, this.camera);

    const targets: THREE.Object3D[] = [];
    for (const asm of this.car.parts.values()) {
      if (asm.group.visible) targets.push(asm.group);
    }

    const hits = this.raycaster.intersectObjects(targets, true);
    for (const hit of hits) {
      let cur: THREE.Object3D | null = hit.object;
      while (cur) {
        if (typeof cur.userData.partId === 'string') {
          return cur.userData.partId;
        }
        cur = cur.parent;
      }
    }
    return null;
  }

  private onHover(point: ScreenPoint): void {
    const hitId = this.raycastPart(point);
    if (hitId !== store.getState().hoveredPartId) {
      store.setState({ hoveredPartId: hitId });
    }
  }

  private onGrab(point: ScreenPoint): void {
    const s = store.getState();
    const hitId = this.raycastPart(point);

    // In Explore mode, dragging always orbits the camera smoothly
    if (s.mode === 'explore' || !hitId) {
      this.activeMode = 'orbit';
      this.draggedPartId = null;
      return;
    }

    // In Free removal or Guided mode, attempt to grab the hit assembly
    const asm = this.car.parts.get(hitId);
    if (!asm) {
      this.activeMode = 'orbit';
      return;
    }

    const isRemoved = store.isRemoved(hitId);
    if (s.mode === 'guided' && !isRemoved) {
      const check = canRemovePart(hitId, s.removedPartIds);
      if (!check.allowed) {
        this.synth.playBlocked();
        this.notify(
          `Locked: remove ${check.blockingNames.join(' & ')} first`,
          'warning',
          2800
        );
        this.recordMissionMistake();
        this.activeMode = 'none';
        return;
      }
    }

    // Begin dragging the part on a camera-facing plane through its current position
    this.activeMode = 'drag';
    this.draggedPartId = hitId;
    this.flyBacks.delete(hitId);
    store.setState({ selectedPartId: hitId });
    this.synth.playClick();

    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    this.dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), asm.group.position);

    this.ndc.set(point.x * 2 - 1, -(point.y * 2 - 1));
    this.raycaster.setFromCamera(this.ndc, this.camera);
    if (this.raycaster.ray.intersectPlane(this.dragPlane, this.planeHit)) {
      this.dragOffset.subVectors(asm.group.position, this.planeHit);
    } else {
      this.dragOffset.set(0, 0, 0);
    }

    this.showSnapVisuals(asm.mountPosition, asm.spec.snapRadius, false);
  }

  private onMove(point: ScreenPoint, deltaX: number, deltaY: number): void {
    if (this.activeMode === 'orbit') {
      this.cameraRig.applyRotate(-deltaX * 0.006, -deltaY * 0.005);
      return;
    }

    if (this.activeMode === 'drag' && this.draggedPartId) {
      const asm = this.car.parts.get(this.draggedPartId);
      if (!asm) return;

      this.ndc.set(point.x * 2 - 1, -(point.y * 2 - 1));
      this.raycaster.setFromCamera(this.ndc, this.camera);
      if (this.raycaster.ray.intersectPlane(this.dragPlane, this.planeHit)) {
        asm.group.position.copy(this.planeHit).add(this.dragOffset);
        // Keep above studio floor
        if (asm.group.position.y < 0.14) asm.group.position.y = 0.14;

        const restPos = this.explode.getRestPosition(this.draggedPartId);
        const dist = asm.group.position.distanceTo(restPos);
        const inSnap = isWithinSnapZone(dist, asm.spec.snapRadius);
        this.showSnapVisuals(restPos, asm.spec.snapRadius, inSnap);
      }
    }
  }

  private onRelease(trackingLost: boolean): void {
    if (this.activeMode === 'drag' && this.draggedPartId) {
      const partId = this.draggedPartId;
      const asm = this.car.parts.get(partId);
      this.hideSnapVisuals();

      if (asm) {
        const restPos = this.explode.getRestPosition(partId);
        const dist = asm.group.position.distanceTo(restPos);
        const inSnap = isWithinSnapZone(dist, asm.spec.snapRadius);

        if (trackingLost) {
          // Tracking-loss freeze: leave parked cleanly or fly back if fitted
          if (!store.isRemoved(partId)) {
            this.flyBacks.set(partId, { partId, target: restPos.clone() });
          }
        } else if (inSnap) {
          // Magnetic snap back into fitted position!
          this.installPartById(partId);
        } else {
          // Pulled clear of snap zone -> removed!
          this.finalizeDragRemoval(partId);
        }
      }
    }

    this.activeMode = 'none';
    this.draggedPartId = null;
  }

  private finalizeDragRemoval(partId: string): void {
    const s = store.getState();
    const asm = this.car.parts.get(partId);
    if (!asm) return;

    if (s.mode === 'guided') {
      const check = canRemovePart(partId, s.removedPartIds);
      if (!check.allowed) {
        this.synth.playBlocked();
        this.notify(`Remove ${check.blockingNames.join(' & ')} first`, 'warning', 2800);
        this.flyBacks.set(partId, { partId, target: this.explode.getRestPosition(partId) });
        return;
      }
    }

    if (!store.isRemoved(partId)) {
      store.markRemoved(partId);
      this.synth.playClick();
      this.notify(`Removed ${asm.spec.name}`, 'info', 2000);
      this.checkMissionProgress(partId, 'remove');
    }
  }

  removePartById(partId: string): boolean {
    const s = store.getState();
    const asm = this.car.parts.get(partId);
    if (!asm || store.isRemoved(partId)) return false;

    if (s.mode === 'guided') {
      const check = canRemovePart(partId, s.removedPartIds);
      if (!check.allowed) {
        this.synth.playBlocked();
        this.notify(`Locked: remove ${check.blockingNames.join(' & ')} first`, 'warning', 2800);
        this.recordMissionMistake();
        return false;
      }
    }

    // Float the removed part cleanly outward along its explode vector
    const dir = asm.explodeVector.lengthSq() > 1e-4
      ? asm.explodeVector.clone().normalize()
      : new THREE.Vector3(0, 1, 0);
    const parked = asm.mountPosition.clone().addScaledVector(dir, Math.max(0.85, asm.spec.snapRadius * 3.4));
    parked.y = Math.max(0.28, parked.y);
    this.flyBacks.set(partId, { partId, target: parked });

    store.markRemoved(partId);
    this.synth.playClick();
    this.notify(`Removed ${asm.spec.name}`, 'info', 2000);
    this.checkMissionProgress(partId, 'remove');
    return true;
  }

  installPartById(partId: string): boolean {
    const s = store.getState();
    const asm = this.car.parts.get(partId);
    if (!asm) return false;

    if (s.mode === 'guided' && store.isRemoved(partId)) {
      const check = canInstallPart(partId, s.removedPartIds);
      if (!check.allowed) {
        this.synth.playBlocked();
        this.notify(`Wait: refit inner parts before ${asm.spec.name}`, 'warning', 2600);
        this.recordMissionMistake();
        return false;
      }
    }

    const wasRemoved = store.isRemoved(partId);
    const restPos = this.explode.getRestPosition(partId);
    this.flyBacks.set(partId, { partId, target: restPos });

    if (wasRemoved) {
      store.markFitted(partId);
      this.synth.playSnap();
      this.notify(`Fitted ${asm.spec.name}`, 'success', 2000);
      this.checkMissionProgress(partId, 'install');
    } else {
      this.synth.playSnap();
    }
    return true;
  }

  enterFocus(partId: string): void {
    const asm = this.car.parts.get(partId);
    if (!asm) return;

    const s = store.getState();
    store.setState({
      selectedPartId: partId,
      focusedPartId: partId,
      activeSystem: asm.spec.system,
      rightPanelCollapsed: false,
    });

    // Switch opaque Shell On -> X-ray when inspecting internal assemblies
    if (s.shellMode === 'on' && asm.spec.system !== 'wheels') {
      store.setState({ shellMode: 'xray' });
      this.notify(`Switched to X-ray to inspect ${asm.spec.name}`, 'info', 2200);
    }

    // Auto-explode slightly if selecting a buried internal part while closed
    if (asm.spec.buried && s.explodeTarget < 0.2 && !s.showAlone) {
      store.setState({ explodeTarget: 0.3 });
    }

    this.cameraRig.focusOnPart(asm.spec, asm.group.position);
    this.synth.playClick();
  }

  exitFocus(): void {
    store.setState({ focusedPartId: null, showAlone: false });
  }

  startMission(missionId: string): void {
    const mission = getMissionById(missionId);
    if (!mission) return;

    this.resetCarAndView();
    store.setState({
      mode: 'guided',
      shellMode: 'off',
      rightPanelCollapsed: false,
      activeMission: {
        missionId,
        currentStepIndex: 0,
        startedAtMs: Date.now(),
        completedAtMs: null,
        mistakes: 0,
      },
    });

    const firstStep = mission.steps[0];
    if (firstStep) {
      const asm = this.car.parts.get(firstStep.partId);
      if (asm) this.cameraRig.focusOnPart(asm.spec, asm.group.position);
    }
    this.notify(`Mission started: ${mission.title}`, 'info', 2600);
  }

  private checkMissionProgress(partId: string, action: 'remove' | 'install'): void {
    const s = store.getState();
    if (s.mode !== 'guided' || !s.activeMission || s.activeMission.completedAtMs !== null) return;

    const mission = getMissionById(s.activeMission.missionId);
    if (!mission) return;

    const step = mission.steps[s.activeMission.currentStepIndex];
    if (!step) return;

    if (step.partId === partId && step.action === action) {
      const nextIndex = s.activeMission.currentStepIndex + 1;
      const done = nextIndex >= mission.steps.length;

      store.setState({
        activeMission: {
          ...s.activeMission,
          currentStepIndex: nextIndex,
          completedAtMs: done ? Date.now() : null,
        },
      });

      if (done) {
        this.synth.playSnap();
        this.notify(`Mission complete: ${mission.title}!`, 'success', 4000);
      } else {
        const nextStep = mission.steps[nextIndex];
        const nextAsm = this.car.parts.get(nextStep.partId);
        if (nextAsm) {
          this.cameraRig.focusOnPart(nextAsm.spec, nextAsm.group.position);
        }
      }
    }
  }

  private recordMissionMistake(): void {
    const s = store.getState();
    if (s.mode !== 'guided' || !s.activeMission || s.activeMission.completedAtMs !== null) return;
    store.setState({
      activeMission: {
        ...s.activeMission,
        mistakes: s.activeMission.mistakes + 1,
      },
    });
  }

  resetCarAndView(): void {
    this.flyBacks.clear();
    store.resetCar();
    for (const asm of this.car.parts.values()) {
      asm.group.position.copy(asm.mountPosition);
    }
    this.cameraRig.resetView();
  }

  update(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    const alpha = 1 - Math.exp(-14 * clampedDt);

    for (const [id, anim] of this.flyBacks.entries()) {
      const asm = this.car.parts.get(id);
      if (!asm) {
        this.flyBacks.delete(id);
        continue;
      }
      asm.group.position.lerp(anim.target, alpha);
      if (asm.group.position.distanceTo(anim.target) < 0.004) {
        asm.group.position.copy(anim.target);
        this.flyBacks.delete(id);
      }
    }

    if (this.snapRing.visible) {
      this.snapRing.lookAt(this.camera.position);
    }
  }

  private showSnapVisuals(pos: THREE.Vector3, snapRadius: number, engaged: boolean): void {
    this.snapRing.visible = true;
    this.snapRing.position.copy(pos);
    const s = snapRadius * 3.8;
    this.snapRing.scale.setScalar(engaged ? s * 1.08 : s);
    (this.snapRing.material as THREE.MeshBasicMaterial).color.set(engaged ? 0x22c55e : 0x38bdf8);

    this.ghostMount.visible = true;
    this.ghostMount.position.copy(pos);
    this.ghostMount.scale.setScalar(snapRadius * 3.2);
  }

  private hideSnapVisuals(): void {
    this.snapRing.visible = false;
    this.ghostMount.visible = false;
  }

  private notify(text: string, tone: 'info' | 'warning' | 'success', ms: number): void {
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    const id = store.showToast(text, tone);
    this.toastTimer = window.setTimeout(() => {
      store.clearToast(id);
      this.toastTimer = null;
    }, ms);
  }

  dispose(): void {
    this.snapRing.geometry.dispose();
    (this.snapRing.material as THREE.Material).dispose();
    this.snapRing.removeFromParent();
    this.ghostMount.geometry.dispose();
    (this.ghostMount.material as THREE.Material).dispose();
    this.ghostMount.removeFromParent();
  }
}
