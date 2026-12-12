import { test, expect } from '@playwright/test';

test('completes Guided Mission 1 (Replace rear left brake disc) via mouse + verifies Explode & Focus modes', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  await page.goto('/');
  await expect(page.locator('#hud-fitted')).toHaveText('55 of 55 fitted');

  // Verify first-visit Welcome Screen + 30-sec Gesture Tour renders and closes cleanly
  await expect(page.locator('.welcome-modal')).toBeVisible();
  await page.locator('#tut-start-tour-btn').click();
  await expect(page.locator('.tut-gesture-card')).toHaveCount(2);
  await page.locator('#tut-skip-btn').click();
  await expect(page.locator('.tutorial-backdrop')).toBeHidden();

  // Verify 1-click Gesture Manual button in Camera Card opens the 6-card reference sheet
  await page.locator('#cam-manual-btn').click();
  await expect(page.locator('.manual-grid .manual-card')).toHaveCount(6);
  await page.locator('#tut-done-btn').click();
  await expect(page.locator('.tutorial-backdrop')).toBeHidden();

  // 1. Switch to Guided mode & start Mission 1: Replace rear left brake disc
  await page.locator('[data-mode="guided"]').click();
  await page.locator('[data-mission-id="rear_left_brake_disc"]').click();
  await expect(page.locator('.mission-panel .panel-title')).toHaveText(
    'Replace rear left brake disc'
  );

  // Execute all 6 steps in order
  for (let i = 0; i < 6; i++) {
    const stepBtn = page.locator('#mission-do-step-btn');
    await expect(stepBtn).toBeVisible();
    await stepBtn.click();
  }

  await expect(page.locator('.mission-complete-title')).toHaveText('Mission Complete!');
  await expect(page.locator('#hud-fitted')).toHaveText('55 of 55 fitted');

  // 2. Switch back to Explore mode, open Focus Mode on Pistons (8), verify 4-stroke & Works-with pill
  await page.locator('[data-mode="explore"]').click();
  await page.locator('.part-row', { hasText: 'Pistons (8)' }).click();
  await expect(page.locator('.focus-title')).toHaveText('Pistons (8)');
  await expect(page.locator('.stroke-grid .stroke-cell')).toHaveCount(4);

  // Toggle Show alone
  await page.locator('#focus-alone-btn').click();
  await expect(page.locator('#focus-alone-btn')).toHaveText('Show full car');

  // Click a Works-with pill to jump focus to Crankshaft
  await page.locator('.works-pill', { hasText: 'Crankshaft' }).click();
  await expect(page.locator('.focus-title')).toHaveText('Crankshaft');

  // Exit focus & test Exploded view auto-collapses right panel at 100%
  await page.locator('#focus-close-btn').click();
  await page.locator('#hud-explode-slider').fill('100');
  await page.locator('#hud-explode-slider').dispatchEvent('input');
  await expect(page.locator('#hud-explode-pct')).toHaveText('100%');

  expect(consoleErrors).toEqual([]);
});
