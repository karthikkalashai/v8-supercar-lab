/**
 * Exact 90° Flat-Plane V8 Kinematics & 720° Four-Stroke Cycle Simulation.
 *
 * Geometry convention (engine local space, centered at crank centerline):
 *   - Crankshaft axis runs along Z.
 *   - Cylinder banks lean at -45° (Left bank, -X/+Y) and +45° (Right bank, +X/+Y).
 *   - 4 crankpins spaced along Z with flat-plane throws: 0°, 180°, 180°, 0°.
 *   - Firing order: 1-5-3-7-4-8-2-6 (even 90° firing intervals across 720°).
 */

export type StrokePhase = 'intake' | 'compression' | 'power' | 'exhaust';

export interface CylinderSpec {
  /** 1-based cylinder number (1-4 left bank, 5-8 right bank) */
  index: number;
  bank: 'left' | 'right';
  /** Bank lean angle in radians (-PI/4 for left, +PI/4 for right) */
  bankAngle: number;
  /** Which crankpin (0..3) this cylinder shares */
  journalIndex: number;
  /** Flat-plane throw offset in radians (0 or PI) */
  throwAngle: number;
  /** Axial Z offset along crankshaft in meters */
  zOffset: number;
  /** Crank angle (deg in [0, 720)) at which this cylinder reaches TDC firing (Power start) */
  firingOffsetDeg: number;
}

export interface CylinderKinematics {
  index: number;
  bank: 'left' | 'right';
  bankAngle: number;
  zOffset: number;
  /** Crankpin position in XY plane perpendicular to Z */
  pinX: number;
  pinY: number;
  /** Piston wrist-pin position in XY plane */
  pistonX: number;
  pistonY: number;
  /** Distance from crank center along cylinder bore axis */
  pistonAxisDist: number;
  /** Connecting rod angle in XY plane (from crankpin to piston pin) */
  rodAngle: number;
  /** 720° cycle phase in degrees [0, 720): 0=TDC firing */
  cycleDeg: number;
  stroke: StrokePhase;
  /** Normalized intake valve lift [0, 1] */
  intakeValveLift: number;
  /** Normalized exhaust valve lift [0, 1] */
  exhaustValveLift: number;
  /** Emissive combustion flash intensity [0, 1] */
  combustionGlow: number;
}

export interface EngineSnapshot {
  crankAngleRad: number;
  crankAngleDeg: number;
  camAngleRad: number;
  rpm: number;
  cylinders: CylinderKinematics[];
}

export const V8_BORE_M = 0.094;
export const V8_STROKE_M = 0.081;
export const V8_CRANK_RADIUS_M = V8_STROKE_M / 2; // 0.0405 m
export const V8_ROD_LENGTH_M = 0.142; // 142 mm titanium H-beam rod
export const V8_MAX_VALVE_LIFT_M = 0.0124; // 12.4 mm

export const V8_IDLE_RPM = 1100;
export const V8_REDLINE_RPM = 8500;
export const V8_SLOW_MO_RPM = 60;

/** Flat-plane crank throw offsets in radians: 0°, 180°, 180°, 0° */
export const FLAT_PLANE_THROWS: readonly [number, number, number, number] = [
  0,
  Math.PI,
  Math.PI,
  0,
];

/**
 * 8 cylinders (1-4 left bank at -45°, 5-8 right bank at +45°).
 * Firing order 1-5-3-7-4-8-2-6 spaced evenly every 90° across 720°:
 *   Cyl 1: 0°   (throw 0°,   left  -45° -> TDC at -45° -> phase aligned)
 *   Cyl 5: 90°  (throw 0°,   right +45° -> 90° after Cyl 1)
 *   Cyl 3: 180° (throw 180°, left  -45°)
 *   Cyl 7: 270° (throw 180°, right +45°)
 *   Cyl 4: 360° (throw 0°,   left  -45°)
 *   Cyl 8: 450° (throw 0°,   right +45°)
 *   Cyl 2: 540° (throw 180°, left  -45°)
 *   Cyl 6: 630° (throw 180°, right +45°)
 */
const JOURNAL_Z = [-0.18, -0.06, 0.06, 0.18] as const;

export const CYLINDER_SPECS: readonly CylinderSpec[] = [
  // Left bank (-45°, slightly forward stagger -0.014m)
  { index: 1, bank: 'left', bankAngle: -Math.PI / 4, journalIndex: 0, throwAngle: FLAT_PLANE_THROWS[0], zOffset: JOURNAL_Z[0] - 0.014, firingOffsetDeg: 0 },
  { index: 2, bank: 'left', bankAngle: -Math.PI / 4, journalIndex: 1, throwAngle: FLAT_PLANE_THROWS[1], zOffset: JOURNAL_Z[1] - 0.014, firingOffsetDeg: 540 },
  { index: 3, bank: 'left', bankAngle: -Math.PI / 4, journalIndex: 2, throwAngle: FLAT_PLANE_THROWS[2], zOffset: JOURNAL_Z[2] - 0.014, firingOffsetDeg: 180 },
  { index: 4, bank: 'left', bankAngle: -Math.PI / 4, journalIndex: 3, throwAngle: FLAT_PLANE_THROWS[3], zOffset: JOURNAL_Z[3] - 0.014, firingOffsetDeg: 360 },
  // Right bank (+45°, slightly rearward stagger +0.014m)
  { index: 5, bank: 'right', bankAngle: Math.PI / 4, journalIndex: 0, throwAngle: FLAT_PLANE_THROWS[0], zOffset: JOURNAL_Z[0] + 0.014, firingOffsetDeg: 90 },
  { index: 6, bank: 'right', bankAngle: Math.PI / 4, journalIndex: 1, throwAngle: FLAT_PLANE_THROWS[1], zOffset: JOURNAL_Z[1] + 0.014, firingOffsetDeg: 630 },
  { index: 7, bank: 'right', bankAngle: Math.PI / 4, journalIndex: 2, throwAngle: FLAT_PLANE_THROWS[2], zOffset: JOURNAL_Z[2] + 0.014, firingOffsetDeg: 270 },
  { index: 8, bank: 'right', bankAngle: Math.PI / 4, journalIndex: 3, throwAngle: FLAT_PLANE_THROWS[3], zOffset: JOURNAL_Z[3] + 0.014, firingOffsetDeg: 450 },
] as const;

export function throttleToRpm(throttle: number, slowMotion: boolean): number {
  if (slowMotion) return V8_SLOW_MO_RPM;
  const t = Math.max(0, Math.min(1, throttle));
  return Math.round(V8_IDLE_RPM + t * (V8_REDLINE_RPM - V8_IDLE_RPM));
}

function normalizeDeg720(deg: number): number {
  return ((deg % 720) + 720) % 720;
}

function smoothValveLobe(cycleDeg: number, openDeg: number, closeDeg: number): number {
  if (cycleDeg <= openDeg || cycleDeg >= closeDeg) return 0;
  const u = (cycleDeg - openDeg) / (closeDeg - openDeg);
  const s = Math.sin(u * Math.PI);
  return s * s;
}

export function computeCylinderKinematics(
  spec: CylinderSpec,
  crankAngleRad: number
): CylinderKinematics {
  // Align crankpin so that cylinder 1 (left bank -45°, throw 0°) is at TDC when crankAngleRad = 0
  // For bankAngle = -PI/4, TDC occurs when thetaPin = bankAngle.
  // So thetaPin = crankAngleRad - PI/4 + throwAngle.
  const thetaPin = crankAngleRad - Math.PI / 4 + spec.throwAngle;
  const pinX = V8_CRANK_RADIUS_M * Math.sin(thetaPin);
  const pinY = V8_CRANK_RADIUS_M * Math.cos(thetaPin);

  // Cylinder bore axis unit vector u = (sin(beta), cos(beta))
  const ux = Math.sin(spec.bankAngle);
  const uy = Math.cos(spec.bankAngle);

  // Projection of crankpin onto cylinder axis and perpendicular
  const proj = pinX * ux + pinY * uy;
  const perp = pinX * uy - pinY * ux;

  // Exact slider-crank piston axis distance from crank center
  const rodProj = Math.sqrt(Math.max(0, V8_ROD_LENGTH_M * V8_ROD_LENGTH_M - perp * perp));
  const pistonAxisDist = proj + rodProj;

  const pistonX = pistonAxisDist * ux;
  const pistonY = pistonAxisDist * uy;

  // Rod angle in XY plane relative to +Y axis (so 0 = pointing straight up)
  const rodAngle = Math.atan2(pistonX - pinX, pistonY - pinY);

  // 720° four-stroke phase (0° = TDC firing start of Power stroke)
  const crankDeg = (crankAngleRad * 180) / Math.PI;
  const cycleDeg = normalizeDeg720(crankDeg - spec.firingOffsetDeg);

  let stroke: StrokePhase;
  if (cycleDeg < 180) {
    stroke = 'power';
  } else if (cycleDeg < 360) {
    stroke = 'exhaust';
  } else if (cycleDeg < 540) {
    stroke = 'intake';
  } else {
    stroke = 'compression';
  }

  // Valve lift profiles strictly inside their respective strokes
  const exhaustValveLift = smoothValveLobe(cycleDeg, 185, 355);
  const intakeValveLift = smoothValveLobe(cycleDeg, 365, 535);

  // Bright combustion flash right after TDC firing (0°..70° of Power stroke)
  let combustionGlow = 0;
  if (cycleDeg >= 0 && cycleDeg < 75) {
    const u = cycleDeg / 75;
    combustionGlow = Math.pow(1 - u, 2.2);
  }

  return {
    index: spec.index,
    bank: spec.bank,
    bankAngle: spec.bankAngle,
    zOffset: spec.zOffset,
    pinX,
    pinY,
    pistonX,
    pistonY,
    pistonAxisDist,
    rodAngle,
    cycleDeg,
    stroke,
    intakeValveLift,
    exhaustValveLift,
    combustionGlow,
  };
}

export class EngineSim {
  private crankAngleRad = 0;
  private currentRpm = V8_IDLE_RPM;
  private targetRpm = V8_IDLE_RPM;
  private running = true;
  private slowMotion = false;
  private throttle = 0;

  setRunning(running: boolean): void {
    this.running = running;
  }

  setSlowMotion(slowMotion: boolean): void {
    this.slowMotion = slowMotion;
    this.targetRpm = throttleToRpm(this.throttle, this.slowMotion);
    if (slowMotion) {
      this.currentRpm = V8_SLOW_MO_RPM;
    }
  }

  setThrottle(throttle: number): void {
    this.throttle = Math.max(0, Math.min(1, throttle));
    this.targetRpm = throttleToRpm(this.throttle, this.slowMotion);
  }

  setCrankAngleRad(angleRad: number): void {
    this.crankAngleRad = angleRad;
  }

  step(dt: number): EngineSnapshot {
    const clampedDt = Math.max(0, Math.min(dt, 0.05));

    if (this.running) {
      this.targetRpm = throttleToRpm(this.throttle, this.slowMotion);
      const response = this.slowMotion ? 16 : 6.5;
      const alpha = 1 - Math.exp(-response * clampedDt);
      this.currentRpm += (this.targetRpm - this.currentRpm) * alpha;

      // Angular velocity: rad/s = RPM * 2*PI / 60
      const omega = (this.currentRpm * Math.PI * 2) / 60;
      this.crankAngleRad += omega * clampedDt;
    }

    return this.getSnapshot();
  }

  getSnapshot(): EngineSnapshot {
    const crankAngleDeg = normalizeDeg720((this.crankAngleRad * 180) / Math.PI);
    const cylinders = CYLINDER_SPECS.map((spec) =>
      computeCylinderKinematics(spec, this.crankAngleRad)
    );

    return {
      crankAngleRad: this.crankAngleRad,
      crankAngleDeg,
      camAngleRad: this.crankAngleRad * 0.5,
      rpm: this.running ? Math.round(this.currentRpm) : 0,
      cylinders,
    };
  }
}
