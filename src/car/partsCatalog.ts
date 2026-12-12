import rawParts from './parts.json';
import type { PartSpec, SystemId } from '../types';

export const PARTS: readonly PartSpec[] = rawParts as unknown as PartSpec[];

export const PART_BY_ID: ReadonlyMap<string, PartSpec> = new Map(
  PARTS.map((part) => [part.id, part])
);

export const PARTS_BY_SYSTEM: ReadonlyMap<SystemId, readonly PartSpec[]> = (() => {
  const grouped = new Map<SystemId, PartSpec[]>();
  for (const part of PARTS) {
    const list = grouped.get(part.system);
    if (list) {
      list.push(part);
    } else {
      grouped.set(part.system, [part]);
    }
  }
  return grouped;
})();

export function getPartSpec(id: string): PartSpec {
  const spec = PART_BY_ID.get(id);
  if (!spec) {
    throw new Error(`Unknown part ID: ${id}`);
  }
  return spec;
}
