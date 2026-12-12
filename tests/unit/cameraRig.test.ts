import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  CameraRig,
  computeOptimalPartView,
  shortestAngleDelta,
} from '../../src/scene/cameraRig';
import { getPartSpec, PARTS } from '../../src/car/partsCatalog';

describe('cameraRig — optimal per-part reorientation', () => {
  it('computes shortest angular wrap across ±PI boundary', () => {
    const delta = shortestAngleDelta(Math.PI - 0.1, -Math.PI + 0.1);
    expect(delta).toBeCloseTo(0.2, 5);
  });

  it('reorients camera to opposite sides for left vs right brakes and front vs rear parts', () => {
    const flBrake = computeOptimalPartView(getPartSpec('brake_disc_fl'));
    const frBrake = computeOptimalPartView(getPartSpec('brake_disc_fr'));
    const rlBrake = computeOptimalPartView(getPartSpec('brake_disc_rl'));
    const rearSilencer = computeOptimalPartView(getPartSpec('silencer_tailpipes'));

    // Left brake faces from -X side (azimuth < 0), right brake faces from +X side (azimuth > 0)
    expect(flBrake.azimuth).toBeLessThan(-1.2);
    expect(frBrake.azimuth).toBeGreaterThan(1.2);
    expect(rlBrake.azimuth).toBeLessThan(-0.9);
    // Rear silencer faces from rear (+Z, azimuth near 0)
    expect(Math.abs(rearSilencer.azimuth)).toBeLessThan(0.6);
  });

  it('produces valid finite viewpoints for all 55 assemblies and smoothly converges', () => {
    const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 80);
    const rig = new CameraRig(camera);

    for (const part of PARTS) {
      const view = computeOptimalPartView(part);
      expect(Number.isFinite(view.azimuth)).toBe(true);
      expect(view.polar).toBeGreaterThan(0.2);
      expect(view.polar).toBeLessThan(Math.PI / 2);
      expect(view.distance).toBeGreaterThanOrEqual(1.15);
    }

    const frSpec = getPartSpec('brake_disc_fr');
    rig.focusOnPart(frSpec);
    for (let i = 0; i < 60; i++) {
      rig.update(0.016);
    }
    const targetView = computeOptimalPartView(frSpec);
    expect(rig.getAzimuth()).toBeCloseTo(targetView.azimuth, 1);
    expect(rig.getDistance()).toBeCloseTo(targetView.distance, 1);
  });
});
