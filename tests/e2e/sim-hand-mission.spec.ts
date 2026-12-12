import { test, expect } from '@playwright/test';

test('completes full Guided Mission 1 (Replace rear left brake disc) using ?sim=1 virtual hands + tests two-hand explode', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  await page.goto('/?sim=1');
  await expect(page.locator('#hud-fitted')).toHaveText('55 of 55 fitted');

  // 1. Verify two-hand pinch-spread explodes the car via ?sim=1 GestureEngine
  await page.evaluate(async () => {
    await window.__v8Sim!.twoHandSpread(0.22, 0.72, 8);
  });
  await expect(page.locator('#hud-explode-pct')).not.toHaveText('0%');

  // Collapse back via two-hand pinch-in
  await page.evaluate(async () => {
    await window.__v8Sim!.twoHandSpread(0.72, 0.12, 8);
  });

  // 2. Start Guided Mission 1: Replace rear left brake disc (6 steps)
  await page.locator('[data-mode="guided"]').click();
  await page.locator('[data-mission-id="rear_left_brake_disc"]').click();
  await expect(page.locator('.mission-panel .panel-title')).toHaveText(
    'Replace rear left brake disc'
  );

  // Wait for camera to smoothly settle on rear-left wheel/brake corner
  await page.waitForTimeout(900);

  // Helper: drag a 3D part outward with the virtual right hand to remove it
  const simRemovePart = async (partId: string, dragTo: { x: number; y: number }) => {
    await page.evaluate(
      async ({ id, dest }) => {
        const start = window.__v8Sim!.getPartScreenPos(id);
        if (!start) throw new Error(`Missing screen pos for ${id}`);
        await window.__v8Sim!.dragHand('right', start, dest, 12, true);
      },
      { id: partId, dest: dragTo }
    );
    await page.waitForTimeout(550);
  };

  // Helper: grab the removed 3D part and drag it back into its mount magnetic snap ring
  const simInstallPart = async (partId: string) => {
    await page.evaluate(async (id) => {
      const from = window.__v8Sim!.getPartScreenPos(id);
      const mount = window.__v8Sim!.getMountScreenPos(id);
      if (!from || !mount) throw new Error(`Missing screen pos for ${id}`);
      await window.__v8Sim!.dragHand('right', from, mount, 12, true);
    }, partId);
    await page.waitForTimeout(550);
  };

  // Step 1: Remove Rear left wheel
  await simRemovePart('wheel_rl', { x: 0.14, y: 0.24 });
  await expect(page.locator('#hud-fitted')).toHaveText('54 of 55 fitted');

  // Step 2: Remove Rear left brake caliper
  await simRemovePart('brake_caliper_rl', { x: 0.16, y: 0.22 });
  await expect(page.locator('#hud-fitted')).toHaveText('53 of 55 fitted');

  // Step 3: Remove Rear left brake disc
  await simRemovePart('brake_disc_rl', { x: 0.22, y: 0.78 });
  await expect(page.locator('#hud-fitted')).toHaveText('52 of 55 fitted');

  // Step 4: Reinstall Rear left brake disc (magnetic snap!)
  await simInstallPart('brake_disc_rl');
  await expect(page.locator('#hud-fitted')).toHaveText('53 of 55 fitted');

  // Step 5: Reinstall Rear left brake caliper (magnetic snap!)
  await simInstallPart('brake_caliper_rl');
  await expect(page.locator('#hud-fitted')).toHaveText('54 of 55 fitted');

  // Step 6: Reinstall Rear left wheel (magnetic snap!)
  await simInstallPart('wheel_rl');
  await expect(page.locator('#hud-fitted')).toHaveText('55 of 55 fitted');

  await expect(page.locator('.mission-complete-title')).toHaveText('Mission Complete!');
  expect(consoleErrors).toEqual([]);
});
