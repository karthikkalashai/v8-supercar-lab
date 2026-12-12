import { getPartSpec, PART_BY_ID } from '../car/partsCatalog';
import type { MissionSpec } from '../types';

export interface RemovalCheck {
  allowed: boolean;
  blockingIds: string[];
  blockingNames: string[];
}

/**
 * Check if `partId` can be removed given the currently removed assembly IDs.
 * Enforces `removeFirst` dependencies strictly.
 */
export function canRemovePart(
  partId: string,
  removedPartIds: readonly string[]
): RemovalCheck {
  const spec = PART_BY_ID.get(partId);
  if (!spec) {
    return { allowed: false, blockingIds: [], blockingNames: [] };
  }
  const removedSet = new Set(removedPartIds);
  const blockingIds = spec.removeFirst.filter((reqId) => !removedSet.has(reqId));
  const blockingNames = blockingIds.map((id) => getPartSpec(id).name);

  return {
    allowed: blockingIds.length === 0,
    blockingIds,
    blockingNames,
  };
}

/**
 * Check if a removed `partId` can be reinstalled: none of the outer parts
 * in `removeFirst` that physically block access to `partId` may already be fitted.
 */
export function canInstallPart(
  partId: string,
  removedPartIds: readonly string[]
): RemovalCheck {
  return canRemovePart(partId, removedPartIds);
}

/**
 * Check if a dragged part is within magnetic snap distance (2.5 × snapRadius).
 */
export function isWithinSnapZone(distanceMeters: number, snapRadius: number): boolean {
  return distanceMeters <= 2.5 * snapRadius;
}

export const GUIDED_MISSIONS: readonly MissionSpec[] = [
  {
    id: 'rear_left_brake_disc',
    title: 'Replace rear left brake disc',
    subtitle: 'Pull the wheel and caliper in real service order, swap the rotor, and reassemble.',
    difficulty: 'Beginner',
    steps: [
      {
        partId: 'wheel_rl',
        action: 'remove',
        hint: 'Drag the rear left wheel outward off the center-lock hub.',
      },
      {
        partId: 'brake_caliper_rl',
        action: 'remove',
        hint: 'Unbolt and pull the anodized rear left brake caliper clear of the disc.',
      },
      {
        partId: 'brake_disc_rl',
        action: 'remove',
        hint: 'Slide the worn carbon-ceramic rear left brake disc off the hub.',
      },
      {
        partId: 'brake_disc_rl',
        action: 'install',
        hint: 'Seat the fresh rear left brake disc back onto the upright hub.',
      },
      {
        partId: 'brake_caliper_rl',
        action: 'install',
        hint: 'Refit the rear left brake caliper over the new rotor.',
      },
      {
        partId: 'wheel_rl',
        action: 'install',
        hint: 'Mount the rear left wheel back onto the hub to finish the service.',
      },
    ],
  },
  {
    id: 'change_clutch',
    title: 'Change the clutch',
    subtitle: 'Drop the rear exhaust, half-shafts, and 7-speed transaxle to reach the twin-plate clutch.',
    difficulty: 'Intermediate',
    steps: [
      {
        partId: 'silencer_tailpipes',
        action: 'remove',
        hint: 'Remove the rear titanium silencer and quad tailpipes.',
      },
      {
        partId: 'wheel_rl',
        action: 'remove',
        hint: 'Remove the rear left wheel to free the left half-shaft.',
      },
      {
        partId: 'half_shaft_rl',
        action: 'remove',
        hint: 'Disconnect and pull the rear left half-shaft.',
      },
      {
        partId: 'wheel_rr',
        action: 'remove',
        hint: 'Remove the rear right wheel to free the right half-shaft.',
      },
      {
        partId: 'half_shaft_rr',
        action: 'remove',
        hint: 'Disconnect and pull the rear right half-shaft.',
      },
      {
        partId: 'transaxle',
        action: 'remove',
        hint: 'Slide the 7-speed transaxle rearward away from the V8 bellhousing.',
      },
      {
        partId: 'clutch',
        action: 'remove',
        hint: 'Pull the worn twin-plate clutch pack off the flywheel.',
      },
      {
        partId: 'clutch',
        action: 'install',
        hint: 'Fit the fresh twin-plate clutch onto the flywheel.',
      },
      {
        partId: 'transaxle',
        action: 'install',
        hint: 'Mate the 7-speed transaxle back onto the engine bellhousing.',
      },
    ],
  },
  {
    id: 'strip_to_crankshaft',
    title: 'Strip engine to crankshaft',
    subtitle: 'Perform a full top-end and bottom-end teardown of the flat-plane V8 down to the billet crank.',
    difficulty: 'Advanced',
    steps: [
      { partId: 'intake_plenum', action: 'remove', hint: 'Lift off the intake plenum and throttles.' },
      { partId: 'cam_cover_l', action: 'remove', hint: 'Remove the wrinkle-red left cam cover.' },
      { partId: 'cam_cover_r', action: 'remove', hint: 'Remove the wrinkle-red right cam cover.' },
      { partId: 'camshafts_l', action: 'remove', hint: 'Extract the left bank twin overhead camshafts.' },
      { partId: 'camshafts_r', action: 'remove', hint: 'Extract the right bank twin overhead camshafts.' },
      { partId: 'silencer_tailpipes', action: 'remove', hint: 'Remove the rear silencer to free the headers.' },
      { partId: 'exhaust_headers_l', action: 'remove', hint: 'Unbolt the left 4-into-1 exhaust headers.' },
      { partId: 'exhaust_headers_r', action: 'remove', hint: 'Unbolt the right 4-into-1 exhaust headers.' },
      { partId: 'cylinder_head_l', action: 'remove', hint: 'Lift off the left cylinder head.' },
      { partId: 'cylinder_head_r', action: 'remove', hint: 'Lift off the right cylinder head.' },
      { partId: 'pistons', action: 'remove', hint: 'Pull the 8 forged alloy pistons from the bores.' },
      { partId: 'carbon_floor', action: 'remove', hint: 'Drop the flat carbon floor undertray.' },
      { partId: 'oil_sump', action: 'remove', hint: 'Unbolt the dry-sump oil pan from beneath the block.' },
      { partId: 'connecting_rods', action: 'remove', hint: 'Remove the 8 titanium connecting rods.' },
      { partId: 'wheel_rl', action: 'remove', hint: 'Remove rear left wheel to free the drivetrain.' },
      { partId: 'half_shaft_rl', action: 'remove', hint: 'Remove the rear left half-shaft.' },
      { partId: 'wheel_rr', action: 'remove', hint: 'Remove rear right wheel to free the drivetrain.' },
      { partId: 'half_shaft_rr', action: 'remove', hint: 'Remove the rear right half-shaft.' },
      { partId: 'transaxle', action: 'remove', hint: 'Pull the 7-speed transaxle clear.' },
      { partId: 'clutch', action: 'remove', hint: 'Remove the twin-plate clutch.' },
      { partId: 'flywheel', action: 'remove', hint: 'Unbolt the lightweight flywheel from the crank flange.' },
      { partId: 'crankshaft', action: 'remove', hint: 'Lift out the flat-plane forged steel crankshaft!' },
    ],
  },
  {
    id: 'full_teardown_rebuild',
    title: 'Full teardown & rebuild',
    subtitle: 'Strip key assemblies across chassis, cooling, steering, brakes, and powertrain — then rebuild.',
    difficulty: 'Master',
    steps: [
      { partId: 'crash_structures', action: 'remove', hint: 'Remove front and rear crash structures.' },
      { partId: 'radiators_lines', action: 'remove', hint: 'Pull the twin front radiators and coolant lines.' },
      { partId: 'battery', action: 'remove', hint: 'Disconnect and remove the lithium starter battery.' },
      { partId: 'steering_column', action: 'remove', hint: 'Extract the steering column and wheel.' },
      { partId: 'steering_rack', action: 'remove', hint: 'Unbolt the front steering rack and tie rods.' },
      { partId: 'wheel_fl', action: 'remove', hint: 'Remove the front left wheel.' },
      { partId: 'brake_caliper_fl', action: 'remove', hint: 'Remove the front left brake caliper.' },
      { partId: 'brake_disc_fl', action: 'remove', hint: 'Slide off the front left carbon-ceramic disc.' },
      { partId: 'intake_plenum', action: 'remove', hint: 'Lift off the V8 intake plenum.' },
      { partId: 'fuel_tank', action: 'remove', hint: 'Remove the mid-chassis baffled fuel tank.' },
      { partId: 'fuel_tank', action: 'install', hint: 'Reinstall the baffled fuel tank.' },
      { partId: 'intake_plenum', action: 'install', hint: 'Refit the V8 intake plenum.' },
      { partId: 'brake_disc_fl', action: 'install', hint: 'Reinstall the front left brake disc.' },
      { partId: 'brake_caliper_fl', action: 'install', hint: 'Refit the front left brake caliper.' },
      { partId: 'wheel_fl', action: 'install', hint: 'Remount the front left wheel.' },
      { partId: 'steering_rack', action: 'install', hint: 'Reinstall the steering rack and tie rods.' },
      { partId: 'steering_column', action: 'install', hint: 'Refit the steering column and wheel.' },
      { partId: 'battery', action: 'install', hint: 'Reinstall the lithium starter battery.' },
      { partId: 'radiators_lines', action: 'install', hint: 'Refit the radiators and coolant lines.' },
      { partId: 'crash_structures', action: 'install', hint: 'Bolt the crash structures back in place.' },
    ],
  },
] as const;

export function getMissionById(id: string): MissionSpec | undefined {
  return GUIDED_MISSIONS.find((m) => m.id === id);
}
