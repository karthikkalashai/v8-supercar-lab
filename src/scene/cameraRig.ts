import * as THREE from 'three';
import type { PartSpec } from '../types';

export interface CameraViewTarget {
  azimuth: number;
  polar: number;
  distance: number;
}

export const DEFAULT_CAMERA_PRESET: Readonly<{
  azimuth: number;
  polar: number;
  distance: number;
  target: [number, number, number];
}> = {
  azimuth: -0.68, // 3/4 rear-left hero angle matching reference mockups
  polar: 1.14,
  distance: 5.5,
  target: [0, 0.48, 0.1],
};

const MIN_POLAR = 0.22;
const MAX_POLAR = Math.PI / 2 - 0.04;
const MIN_DISTANCE = 1.15;
const MAX_DISTANCE = 11.5;

/**
 * Compute the shortest angular delta from `from` to `to` in [-PI, PI].
 */
export function shortestAngleDelta(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Compute the optimal unobstructed camera viewpoint (azimuth, polar, distance)
 * for any of the 55 car assemblies based on its mount location and system.
 *
 * Coordinate reminder:
 *   azimuth = 0       -> camera at +Z (directly behind rear of car)
 *   azimuth = -PI/2   -> camera at -X (directly facing left side of car)
 *   azimuth = +PI/2   -> camera at +X (directly facing right side of car)
 *   azimuth = ±PI     -> camera at -Z (directly facing front nose of car)
 */
export function computeOptimalPartView(spec: PartSpec): CameraViewTarget {
  const [x, , z] = spec.mountPos;
  const id = spec.id;

  // Full chassis overview
  if (id === 'spaceframe') {
    return { azimuth: -0.68, polar: 1.12, distance: 5.2 };
  }
  if (id === 'carbon_floor') {
    return { azimuth: -1.15, polar: 1.44, distance: 4.1 };
  }
  if (id === 'oil_sump') {
    return { azimuth: -1.1, polar: 1.46, distance: 2.15 };
  }

  // Wheels, brakes & corner suspension -> face that corner cleanly from outside
  if (
    spec.system === 'wheels' ||
    spec.system === 'brakes' ||
    spec.system === 'suspension'
  ) {
    const isLeft = x < 0;
    const isFront = z < 0;
    const sideBase = isLeft ? -Math.PI / 2 : Math.PI / 2;
    // Slight 3/4 offset toward front (for front corners) or rear (for rear corners)
    const offset = isFront ? (isLeft ? -0.32 : 0.32) : isLeft ? 0.32 : -0.32;
    const distance =
      spec.system === 'wheels' ? 1.85 : spec.system === 'brakes' ? 1.55 : 1.75;
    const polar = spec.system === 'suspension' ? 1.18 : 1.32;
    return {
      azimuth: sideBase + offset,
      polar,
      distance,
    };
  }

  // Front bay components (radiators, crash beam, battery, steering rack)
  if (
    id === 'radiators_lines' ||
    id === 'crash_structures' ||
    id === 'battery' ||
    id === 'steering_rack'
  ) {
    const az = x < -0.1 ? -Math.PI + 0.55 : Math.PI - 0.55;
    const dist = id === 'crash_structures' ? 3.2 : id === 'radiators_lines' ? 2.75 : 2.05;
    return { azimuth: az, polar: 1.08, distance: dist };
  }

  // Steering column & cockpit wheel -> driver-side elevated 3/4 view
  if (id === 'steering_column') {
    return { azimuth: -2.15, polar: 0.96, distance: 1.85 };
  }

  // Mid-chassis fuel tank
  if (id === 'fuel_tank') {
    return { azimuth: -1.35, polar: 1.02, distance: 2.1 };
  }

  // Right-side front engine bay ancillary
  if (id === 'alternator_starter') {
    return { azimuth: 1.25, polar: 1.16, distance: 1.8 };
  }

  // Rear silencer & quad tailpipes -> rear 3/4 hero angle
  if (id === 'silencer_tailpipes') {
    return { azimuth: -0.38, polar: 1.24, distance: 2.15 };
  }

  // Left/right exhaust headers & half-shafts
  if (id.endsWith('_l') || id.endsWith('_rl')) {
    return { azimuth: -1.22, polar: 1.12, distance: 1.85 };
  }
  if (id.endsWith('_r') || id.endsWith('_rr')) {
    return { azimuth: 1.22, polar: 1.12, distance: 1.85 };
  }

  // Drivetrain centerline (transaxle, differential, clutch, flywheel)
  if (spec.system === 'drivetrain') {
    return { azimuth: -0.58, polar: 1.04, distance: 1.95 };
  }

  // Engine centerline internals (pistons, rods, crank, valves, block, intake plenum)
  return { azimuth: -0.82, polar: 0.96, distance: 1.7 };
}

export class CameraRig {
  private readonly camera: THREE.PerspectiveCamera;

  private azimuth = DEFAULT_CAMERA_PRESET.azimuth;
  private polar = DEFAULT_CAMERA_PRESET.polar;
  private distance = DEFAULT_CAMERA_PRESET.distance;
  private readonly target = new THREE.Vector3(...DEFAULT_CAMERA_PRESET.target);

  private targetAzimuth = this.azimuth;
  private targetPolar = this.polar;
  private targetDistance = this.distance;
  private readonly goalTarget = new THREE.Vector3(...DEFAULT_CAMERA_PRESET.target);

  private velAzimuth = 0;
  private velPolar = 0;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
    this.syncCameraTransform();
  }

  applyRotate(deltaAzimuth: number, deltaPolar: number, deltaZoom = 0): void {
    this.targetAzimuth += deltaAzimuth;
    this.targetPolar = THREE.MathUtils.clamp(
      this.targetPolar + deltaPolar,
      MIN_POLAR,
      MAX_POLAR
    );
    if (deltaZoom !== 0) {
      this.targetDistance = THREE.MathUtils.clamp(
        this.targetDistance + deltaZoom,
        MIN_DISTANCE,
        MAX_DISTANCE
      );
    }
    this.velAzimuth = deltaAzimuth * 0.25;
    this.velPolar = deltaPolar * 0.25;
  }

  focusOn(
    point: THREE.Vector3,
    view?: Partial<CameraViewTarget> | number
  ): void {
    this.goalTarget.copy(point);
    const opts: Partial<CameraViewTarget> =
      typeof view === 'number' ? { distance: view } : (view ?? {});

    if (opts.distance !== undefined) {
      this.targetDistance = THREE.MathUtils.clamp(opts.distance, MIN_DISTANCE, MAX_DISTANCE);
    }
    if (opts.azimuth !== undefined) {
      // Smoothly rotate along the shortest angular arc so the camera never spins 350°
      this.targetAzimuth = this.azimuth + shortestAngleDelta(this.azimuth, opts.azimuth);
    }
    if (opts.polar !== undefined) {
      this.targetPolar = THREE.MathUtils.clamp(opts.polar, MIN_POLAR, MAX_POLAR);
    }
    this.velAzimuth = 0;
    this.velPolar = 0;
  }

  focusOnPart(spec: PartSpec, worldPosition?: THREE.Vector3): void {
    const point = worldPosition
      ? worldPosition.clone()
      : new THREE.Vector3(...spec.mountPos);
    const optimal = computeOptimalPartView(spec);
    this.focusOn(point, optimal);
  }

  resetView(): void {
    this.targetAzimuth =
      this.azimuth + shortestAngleDelta(this.azimuth, DEFAULT_CAMERA_PRESET.azimuth);
    this.targetPolar = DEFAULT_CAMERA_PRESET.polar;
    this.targetDistance = DEFAULT_CAMERA_PRESET.distance;
    this.goalTarget.set(...DEFAULT_CAMERA_PRESET.target);
    this.velAzimuth = 0;
    this.velPolar = 0;
  }

  update(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    const damping = 1 - Math.exp(-8.5 * clampedDt);

    // Subtle coasting inertia
    if (Math.abs(this.velAzimuth) > 1e-4 || Math.abs(this.velPolar) > 1e-4) {
      this.targetAzimuth += this.velAzimuth * clampedDt * 8;
      this.targetPolar = THREE.MathUtils.clamp(
        this.targetPolar + this.velPolar * clampedDt * 8,
        MIN_POLAR,
        MAX_POLAR
      );
      const decay = Math.exp(-9 * clampedDt);
      this.velAzimuth *= decay;
      this.velPolar *= decay;
    }

    this.azimuth = THREE.MathUtils.lerp(this.azimuth, this.targetAzimuth, damping);
    this.polar = THREE.MathUtils.lerp(this.polar, this.targetPolar, damping);
    this.distance = THREE.MathUtils.lerp(this.distance, this.targetDistance, damping);
    this.target.lerp(this.goalTarget, damping);

    this.syncCameraTransform();
  }

  private syncCameraTransform(): void {
    const sinPhi = Math.sin(this.polar);
    const x = this.target.x + this.distance * sinPhi * Math.sin(this.azimuth);
    const y = this.target.y + this.distance * Math.cos(this.polar);
    const z = this.target.z + this.distance * sinPhi * Math.cos(this.azimuth);

    this.camera.position.set(x, y, z);
    this.camera.lookAt(this.target);
  }

  getTarget(): THREE.Vector3 {
    return this.target.clone();
  }

  getDistance(): number {
    return this.distance;
  }

  getAzimuth(): number {
    return this.azimuth;
  }

  getPolar(): number {
    return this.polar;
  }
}
