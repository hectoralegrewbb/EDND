import { expect, test } from '@playwright/test';

test('static hazard causes contact damage', async ({ page }) => {
  await page.goto('/?mode=hazards');
  const marker = page.locator('#marker-state');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await expect(marker).toHaveAttribute('data-hearts', '3');
  await page.keyboard.down('ArrowLeft');
  await expect(marker).toHaveAttribute('data-hearts', '2');
  await page.keyboard.up('ArrowLeft');
  await expect(marker).toHaveAttribute('data-vx', '0');
});

test('steam warns before damage and freezes during pause', async ({ page }) => {
  await page.goto('/?mode=hazards');
  const marker = page.locator('#marker-state');
  const panel = page.locator('#lifecycle-panel');
  const read = async (key: string) => Number(await marker.getAttribute(`data-${key}`));
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await expect(marker).toHaveAttribute('data-steam-phase', 'warning');
  await page.keyboard.down('ArrowRight');
  await expect.poll(() => read('x')).toBeGreaterThanOrEqual(118);
  await page.keyboard.up('ArrowRight');
  await expect(marker).toHaveAttribute('data-vx', '0');
  await expect(marker).toHaveAttribute('data-hearts', '3');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveAttribute('data-state', 'paused');
  const remaining = await read('steam-remaining-ms');
  await page.waitForTimeout(250);
  expect(await read('steam-remaining-ms')).toBe(remaining);
  await page.locator('#resume-game').click();
  await expect(marker).toHaveAttribute('data-steam-phase', 'active');
  await expect(marker).toHaveAttribute('data-hearts', '2');
  await expect(marker).toHaveAttribute('data-steam-phase', 'rest');
  await expect(marker).toHaveAttribute('data-hearts', '2');
});
