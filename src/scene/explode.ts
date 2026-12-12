import * as THREE from 'three';
import type { CarAssembly } from '../car/carBuilder';
import { store } from '../state/store';

const LAYER_WINDOWS: Record<1 | 2 | 3 | 4, [number, number]> = {
  1: [0.0, 0.38],
  2: [0.2, 0.62],
  3: [0.45, 0.86],
  4: [0.65, 1.0],
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function computeLayerFactor(layer: 1 | 2 | 3 | 4, explodeProgress: number): number {
  const [start, end] = LAYER_WINDOWS[layer];
  return smoothstep(start, end, explodeProgress);
}

export class ExplodeController {
  private readonly car: CarAssembly;
  private readonly tetherLines: THREE.LineSegments;
  private readonly tetherPositions: Float32Array;
  private current = 0;
  private velocity = 0;

  constructor(car: CarAssembly, scene: THREE.Scene) {
    this.car = car;

    // Pre-allocate 1 LineSegments (1 draw call) for all 55 mount tether lines
    this.tetherPositions = new Float32Array(car.parts.size * 2 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.tetherPositions, 3));

    const mat = new THREE.LineDashedMaterial({
      color: 0x64748b,
      dashSize: 0.045,
      gapSize: 0.035,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });

    this.tetherLines = new THREE.LineSegments(geo, mat);
    this.tetherLines.name = 'ExplodeMountTethers';
    this.tetherLines.frustumCulled = false;
    this.tetherLines.visible = false;
    scene.add(this.tetherLines);
  }

  getCurrent(): number {
    return this.current;
  }

  /**
   * Compute a part's target rest position for the current explode factor.
   */
  getRestPosition(partId: string, out = new THREE.Vector3()): THREE.Vector3 {
    const asm = this.car.parts.get(partId);
    if (!asm) return out.set(0, 0, 0);
    const layerT = computeLayerFactor(asm.spec.explode.layer, this.current);
    return out.copy(asm.mountPosition).addScaledVector(asm.explodeVector, layerT);
  }

  update(dt: number, activeDraggedId: string | null, removedSet: ReadonlySet<string>): void {
    const clampedDt = Math.min(dt, 0.05);
    const target = store.getState().explodeTarget;

    // Critically damped spring toward explodeTarget
    const stiffness = 110;
    const damping = 18;
    const force = (target - this.current) * stiffness - this.velocity * damping;
    this.velocity += force * clampedDt;
    this.current = Math.max(0, Math.min(1, this.current + this.velocity * clampedDt));

    if (Math.abs(target - this.current) < 0.0005 && Math.abs(this.velocity) < 0.0005) {
      this.current = target;
      this.velocity = 0;
    }

    let lineIdx = 0;
    let anyDisplaced = false;

    for (const [id, asm] of this.car.parts.entries()) {
      const isRemoved = removedSet.has(id);
      const isDragged = id === activeDraggedId;
      const layerT = computeLayerFactor(asm.spec.explode.layer, this.current);

      if (!isRemoved && !isDragged) {
        asm.group.position
          .copy(asm.mountPosition)
          .addScaledVector(asm.explodeVector, layerT);
      }

      const showTether =
        !isRemoved && !isDragged && layerT > 0.01 && asm.explodeVector.lengthSq() > 1e-4;
      if (showTether) {
        anyDisplaced = true;
        const base = lineIdx * 6;
        this.tetherPositions[base] = asm.mountPosition.x;
        this.tetherPositions[base + 1] = asm.mountPosition.y;
        this.tetherPositions[base + 2] = asm.mountPosition.z;
        this.tetherPositions[base + 3] = asm.group.position.x;
        this.tetherPositions[base + 4] = asm.group.position.y;
        this.tetherPositions[base + 5] = asm.group.position.z;
        lineIdx++;
      }
    }

    this.tetherLines.visible = anyDisplaced;
    if (anyDisplaced) {
      this.tetherLines.geometry.setDrawRange(0, lineIdx * 2);
      const posAttr = this.tetherLines.geometry.attributes.position as THREE.BufferAttribute;
      posAttr.needsUpdate = true;
      this.tetherLines.computeLineDistances();
    }
  }

  dispose(): void {
    this.tetherLines.geometry.dispose();
    (this.tetherLines.material as THREE.Material).dispose();
    this.tetherLines.removeFromParent();
  }
}
