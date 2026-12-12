export type SystemId =
  | 'engine'
  | 'intake_exhaust'
  | 'drivetrain'
  | 'suspension'
  | 'brakes'
  | 'wheels'
  | 'steering'
  | 'cooling'
  | 'chassis'
  | 'fuel_electrical';

export type Vec3 = [number, number, number];

export interface SystemMeta {
  id: SystemId;
  label: string;
  color: string;
  expectedCount: number;
}

export interface PartStat {
  label: string;
  value: string;
  /** Required by AGENT.md: all part specs must be marked typical for the class */
  typical: true;
}

export interface ExplodeSpec {
  layer: 1 | 2 | 3 | 4;
  /** Unit or directional offset vector in car space (meters) */
  vector: Vec3;
  /** Distance in meters at 100% explode */
  distance: number;
}

export interface PartSpec {
  id: string;
  name: string;
  system: SystemId;
  summary: string;
  worksWith: string[];
  specs: PartStat[];
  mountPos: Vec3;
  snapRadius: number;
  explode: ExplodeSpec;
  /** IDs of assemblies that MUST be removed before this part can be removed in Guided mode */
  removeFirst: string[];
  /** IDs of assemblies that are blocked by this part (inverse of removeFirst) */
  blocks: string[];
  /** True for engine internals that show the live 4-stroke cycle indicator */
  enginePart?: boolean;
  /** True for internal assemblies that benefit from auto-explode/zoom on selection */
  buried?: boolean;
}

export const SYSTEMS: readonly SystemMeta[] = [
  { id: 'engine', label: 'Engine', color: '#f97316', expectedCount: 12 },
  { id: 'intake_exhaust', label: 'Intake and exhaust', color: '#fb923c', expectedCount: 4 },
  { id: 'drivetrain', label: 'Drivetrain', color: '#facc15', expectedCount: 6 },
  { id: 'suspension', label: 'Suspension', color: '#22c55e', expectedCount: 12 },
  { id: 'brakes', label: 'Brakes', color: '#ef4444', expectedCount: 8 },
  { id: 'wheels', label: 'Wheels and tyres', color: '#94a3b8', expectedCount: 4 },
  { id: 'steering', label: 'Steering', color: '#a855f7', expectedCount: 2 },
  { id: 'cooling', label: 'Cooling', color: '#3b82f6', expectedCount: 1 },
  { id: 'chassis', label: 'Chassis', color: '#64748b', expectedCount: 3 },
  { id: 'fuel_electrical', label: 'Fuel and electrical', color: '#06b6d4', expectedCount: 3 },
] as const;

export const SYSTEM_BY_ID: Record<SystemId, SystemMeta> = Object.fromEntries(
  SYSTEMS.map((s) => [s.id, s])
) as Record<SystemId, SystemMeta>;
