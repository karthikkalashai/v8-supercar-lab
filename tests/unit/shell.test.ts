import { describe, it, expect } from 'vitest';
import { createSupercarShell } from '../../src/car/shell';
import { PAINT_SWATCHES } from '../../src/types';

describe('shell.ts — Sculpted procedural supercar shell', () => {
  it('toggles cleanly between Shell On, X-Ray, and Shell Off and supports all 6 paint swatches', () => {
    const shell = createSupercarShell();
    expect(shell.group.visible).toBe(true);

    shell.setMode('off');
    expect(shell.group.visible).toBe(false);

    shell.setMode('on');
    expect(shell.group.visible).toBe(true);

    for (const swatch of PAINT_SWATCHES) {
      expect(() => shell.setPaint(swatch.id)).not.toThrow();
    }

    shell.setMode('xray');
    expect(shell.group.visible).toBe(true);

    shell.dispose();
  });
});
