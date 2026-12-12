import { describe, it, expect } from 'vitest';
import { PARTS, PART_BY_ID, PARTS_BY_SYSTEM } from '../../src/car/partsCatalog';
import { SYSTEMS } from '../../src/types';

describe('parts.json — 55-assembly authoritative graph', () => {
  it('contains exactly 55 unique assemblies', () => {
    expect(PARTS).toHaveLength(55);
    const ids = new Set(PARTS.map((p) => p.id));
    expect(ids.size).toBe(55);
  });

  it('matches exact expected assembly counts across all 10 systems', () => {
    let total = 0;
    for (const sys of SYSTEMS) {
      const list = PARTS_BY_SYSTEM.get(sys.id) ?? [];
      expect(list.length, `System ${sys.id} count`).toBe(sys.expectedCount);
      total += list.length;
    }
    expect(total).toBe(55);
  });

  it('has zero circular dependencies in removeFirst', () => {
    // 0 = unvisited, 1 = visiting, 2 = visited
    const state = new Map<string, number>();

    const visit = (id: string, stack: string[]) => {
      const s = state.get(id) ?? 0;
      if (s === 1) {
        throw new Error(`Circular dependency detected: ${[...stack, id].join(' -> ')}`);
      }
      if (s === 2) return;
      state.set(id, 1);

      const part = PART_BY_ID.get(id);
      expect(part, `Missing part ${id}`).toBeDefined();
      for (const dep of part!.removeFirst) {
        visit(dep, [...stack, id]);
      }
      state.set(id, 2);
    };

    for (const part of PARTS) {
      visit(part.id, []);
    }
  });

  it('has valid reciprocal removeFirst <-> blocks references and valid worksWith IDs', () => {
    for (const part of PARTS) {
      for (const reqId of part.removeFirst) {
        expect(reqId, `${part.id} cannot require itself`).not.toBe(part.id);
        const reqPart = PART_BY_ID.get(reqId);
        expect(reqPart, `${part.id}.removeFirst references unknown ID "${reqId}"`).toBeDefined();
        expect(
          reqPart!.blocks,
          `${reqId}.blocks must include "${part.id}" because ${part.id}.removeFirst includes "${reqId}"`
        ).toContain(part.id);
      }

      for (const blockedId of part.blocks) {
        expect(blockedId, `${part.id} cannot block itself`).not.toBe(part.id);
        const blockedPart = PART_BY_ID.get(blockedId);
        expect(
          blockedPart,
          `${part.id}.blocks references unknown ID "${blockedId}"`
        ).toBeDefined();
        expect(
          blockedPart!.removeFirst,
          `${blockedId}.removeFirst must include "${part.id}" because ${part.id}.blocks includes "${blockedId}"`
        ).toContain(part.id);
      }

      expect(part.worksWith.length, `${part.id} should list worksWith connections`).toBeGreaterThan(
        0
      );
      for (const peerId of part.worksWith) {
        expect(peerId).not.toBe(part.id);
        expect(
          PART_BY_ID.has(peerId),
          `${part.id}.worksWith references unknown ID "${peerId}"`
        ).toBe(true);
      }
    }
  });

  it('has valid mount vectors, snap radii, and 4-layer explode definitions', () => {
    for (const part of PARTS) {
      const [mx, my, mz] = part.mountPos;
      expect(Number.isFinite(mx) && Math.abs(mx) <= 1.2).toBe(true);
      expect(Number.isFinite(my) && my >= 0 && my <= 1.25).toBe(true);
      expect(Number.isFinite(mz) && Math.abs(mz) <= 2.35).toBe(true);

      expect(part.snapRadius).toBeGreaterThan(0.05);
      expect(part.snapRadius).toBeLessThanOrEqual(0.5);

      expect([1, 2, 3, 4]).toContain(part.explode.layer);
      const [ex, ey, ez] = part.explode.vector;
      expect(Number.isFinite(ex) && Number.isFinite(ey) && Number.isFinite(ez)).toBe(true);
      expect(part.explode.distance).toBeGreaterThanOrEqual(0);
    }
  });

  it('marks all part specs as typical and contains zero real car brand names', () => {
    const forbidden = /\b(ferrari|lamborghini|porsche|mclaren|bugatti|pagani|koenigsegg)\b/i;

    for (const part of PARTS) {
      expect(part.specs.length).toBeGreaterThanOrEqual(3);
      for (const spec of part.specs) {
        expect(spec.typical).toBe(true);
        expect(spec.label.length).toBeGreaterThan(0);
        expect(spec.value.length).toBeGreaterThan(0);
      }
      const serialized = JSON.stringify(part);
      expect(forbidden.test(serialized), `Forbidden brand name in ${part.id}`).toBe(false);
    }
  });
});
