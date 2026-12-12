import { describe, it, expect } from 'vitest';
import {
  GUIDED_MISSIONS,
  canInstallPart,
  canRemovePart,
  isWithinSnapZone,
} from '../../src/interaction/rules';
import { computeLayerFactor } from '../../src/scene/explode';

describe('rules.ts — removeFirst/blocks enforcement, magnetic snap & 4 Guided Missions', () => {
  it('enforces real-order removal for rear left brake disc', () => {
    // Initially blocked by wheel_rl and brake_caliper_rl
    let check = canRemovePart('brake_disc_rl', []);
    expect(check.allowed).toBe(false);
    expect(check.blockingIds).toEqual(['wheel_rl', 'brake_caliper_rl']);

    // Still blocked after wheel_rl is removed
    check = canRemovePart('brake_disc_rl', ['wheel_rl']);
    expect(check.allowed).toBe(false);
    expect(check.blockingIds).toEqual(['brake_caliper_rl']);

    // Allowed once both wheel_rl and brake_caliper_rl are removed
    check = canRemovePart('brake_disc_rl', ['wheel_rl', 'brake_caliper_rl']);
    expect(check.allowed).toBe(true);
    expect(check.blockingIds).toEqual([]);
  });

  it('enforces reverse order on reinstall and checks 2.5x magnetic snap radius', () => {
    // Cannot install brake_disc_rl if wheel_rl is already fitted
    expect(canInstallPart('brake_disc_rl', ['brake_caliper_rl', 'brake_disc_rl']).allowed).toBe(false);
    // Can install brake_disc_rl when wheel_rl and brake_caliper_rl are still removed
    expect(canInstallPart('brake_disc_rl', ['wheel_rl', 'brake_caliper_rl', 'brake_disc_rl']).allowed).toBe(true);
    // Can install wheel_rl once caliper & disc are refitted
    expect(canInstallPart('wheel_rl', ['wheel_rl']).allowed).toBe(true);

    expect(isWithinSnapZone(0.49, 0.2)).toBe(true);
    expect(isWithinSnapZone(0.51, 0.2)).toBe(false);
  });

  it('staggers all 4 explode layers smoothly from 0 to 1', () => {
    expect(computeLayerFactor(1, 0)).toBe(0);
    expect(computeLayerFactor(1, 0.38)).toBe(1);
    expect(computeLayerFactor(4, 0.5)).toBe(0);
    expect(computeLayerFactor(4, 1)).toBe(1);
    // At 50% explode, outer layer 1 is farther along than inner layer 3
    expect(computeLayerFactor(1, 0.5)).toBeGreaterThan(computeLayerFactor(3, 0.5));
  });

  it('validates all 4 Guided Missions have zero deadlocks under removeFirst rules', () => {
    expect(GUIDED_MISSIONS).toHaveLength(4);

    for (const mission of GUIDED_MISSIONS) {
      const removed = new Set<string>();
      for (const step of mission.steps) {
        if (step.action === 'remove') {
          const check = canRemovePart(step.partId, [...removed]);
          expect(
            check.allowed,
            `Mission "${mission.id}" step remove ${step.partId} blocked by: ${check.blockingIds.join(', ')}`
          ).toBe(true);
          removed.add(step.partId);
        } else {
          expect(
            removed.has(step.partId),
            `Mission "${mission.id}" tried to install ${step.partId} when it was not removed`
          ).toBe(true);
          removed.delete(step.partId);
        }
      }
    }
  });
});
