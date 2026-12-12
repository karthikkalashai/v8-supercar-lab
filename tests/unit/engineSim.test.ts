import { describe, it, expect } from 'vitest';
import {
  CYLINDER_SPECS,
  EngineSim,
  FLAT_PLANE_THROWS,
  V8_CRANK_RADIUS_M,
  V8_IDLE_RPM,
  V8_REDLINE_RPM,
  V8_ROD_LENGTH_M,
  V8_SLOW_MO_RPM,
  computeCylinderKinematics,
  throttleToRpm,
} from '../../src/car/engineSim';
import { buildCarAssembly } from '../../src/car/carBuilder';
import { PARTS } from '../../src/car/partsCatalog';

describe('engineSim — Flat-Plane 90° V8 kinematics & 720° 4-stroke cycle', () => {
  it('uses flat-plane 0°, 180°, 180°, 0° crank throws and even 90° firing intervals', () => {
    expect(FLAT_PLANE_THROWS).toEqual([0, Math.PI, Math.PI, 0]);
    expect(CYLINDER_SPECS).toHaveLength(8);

    const firingAngles = CYLINDER_SPECS.map((c) => c.firingOffsetDeg).sort((a, b) => a - b);
    expect(firingAngles).toEqual([0, 90, 180, 270, 360, 450, 540, 630]);
  });

  it('keeps piston stroke strictly within [L - r, L + r] and preserves exact connecting rod length across 720°', () => {
    const minDist = V8_ROD_LENGTH_M - V8_CRANK_RADIUS_M;
    const maxDist = V8_ROD_LENGTH_M + V8_CRANK_RADIUS_M;

    for (let deg = 0; deg < 720; deg += 5) {
      const rad = (deg * Math.PI) / 180;
      for (const spec of CYLINDER_SPECS) {
        const k = computeCylinderKinematics(spec, rad);

        expect(k.pistonAxisDist).toBeGreaterThanOrEqual(minDist - 1e-6);
        expect(k.pistonAxisDist).toBeLessThanOrEqual(maxDist + 1e-6);

        const rodLen = Math.hypot(k.pistonX - k.pinX, k.pistonY - k.pinY);
        expect(rodLen).toBeCloseTo(V8_ROD_LENGTH_M, 6);
      }
    }
  });

  it('drives camshafts at exactly 0.5x crankshaft angle', () => {
    const sim = new EngineSim();
    sim.setCrankAngleRad(4.2);
    const snap = sim.getSnapshot();
    expect(snap.camAngleRad).toBeCloseTo(2.1, 6);
  });

  it('times intake valves, exhaust valves, and combustion glow accurately across the 720° 4-stroke cycle', () => {
    const cyl1 = CYLINDER_SPECS[0];

    // Power stroke (10° after TDC firing): combustion flash active, both valves closed
    const power = computeCylinderKinematics(cyl1, (10 * Math.PI) / 180);
    expect(power.stroke).toBe('power');
    expect(power.combustionGlow).toBeGreaterThan(0.5);
    expect(power.intakeValveLift).toBe(0);
    expect(power.exhaustValveLift).toBe(0);

    // Exhaust stroke (270°): exhaust valve open, intake closed, no combustion flash
    const exhaust = computeCylinderKinematics(cyl1, (270 * Math.PI) / 180);
    expect(exhaust.stroke).toBe('exhaust');
    expect(exhaust.exhaustValveLift).toBeGreaterThan(0.95);
    expect(exhaust.intakeValveLift).toBe(0);
    expect(exhaust.combustionGlow).toBe(0);

    // Intake stroke (450°): intake valve open, exhaust closed
    const intake = computeCylinderKinematics(cyl1, (450 * Math.PI) / 180);
    expect(intake.stroke).toBe('intake');
    expect(intake.intakeValveLift).toBeGreaterThan(0.95);
    expect(intake.exhaustValveLift).toBe(0);
    expect(intake.combustionGlow).toBe(0);

    // Compression stroke (630°): both valves closed, no combustion flash
    const compression = computeCylinderKinematics(cyl1, (630 * Math.PI) / 180);
    expect(compression.stroke).toBe('compression');
    expect(compression.intakeValveLift).toBe(0);
    expect(compression.exhaustValveLift).toBe(0);
    expect(compression.combustionGlow).toBe(0);
  });

  it('maps throttle to 1,100..8,500 rpm and overrides to 60 rpm in slow motion', () => {
    expect(throttleToRpm(0, false)).toBe(V8_IDLE_RPM);
    expect(throttleToRpm(1, false)).toBe(V8_REDLINE_RPM);
    expect(throttleToRpm(0.5, false)).toBe(Math.round((V8_IDLE_RPM + V8_REDLINE_RPM) / 2));
    expect(throttleToRpm(0.9, true)).toBe(V8_SLOW_MO_RPM);

    const sim = new EngineSim();
    sim.setSlowMotion(true);
    const snap = sim.step(0.016);
    expect(snap.rpm).toBe(V8_SLOW_MO_RPM);
  });
});

describe('carBuilder — 55-assembly procedural build', () => {
  it('constructs all 55 named assemblies cleanly', () => {
    const car = buildCarAssembly();
    expect(car.parts.size).toBe(PARTS.length);
    for (const spec of PARTS) {
      const asm = car.parts.get(spec.id);
      expect(asm, `Missing built assembly ${spec.id}`).toBeDefined();
      expect(asm!.group.userData.partId).toBe(spec.id);
    }
    car.dispose();
  });
});
