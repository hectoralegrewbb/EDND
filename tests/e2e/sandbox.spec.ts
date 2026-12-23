import { expect, test } from '@playwright/test';

test('marker responds to keyboard and stays in place across resize and suspension', async ({
  page,
}) => {
  await page.goto('/?mode=integration');
  const panel = page.locator('#lifecycle-panel');
  const marker = page.locator('#marker-state');
  const x = async () => Number(await marker.getAttribute('data-x'));
  await expect(panel).toHaveAttribute('data-state', 'running');
  await page.keyboard.down('ArrowRight');
  await expect.poll(x).toBeGreaterThan(85);
  await page.keyboard.up('ArrowRight');
  await expect(page.locator('#input-state')).toHaveAttribute('data-move-x', '0');
  const before = await x();

  await page.setViewportSize({ width: 320, height: 568 });
  await page.setViewportSize({ width: 800, height: 360 });
  await expect(page.locator('#viewport-state')).toHaveAttribute('data-orientation', 'landscape');
  expect(await x()).toBe(before);

  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(panel).toHaveAttribute('data-state', 'paused');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.locator('#resume-game')).toBeEnabled();
  await page.waitForTimeout(200);
  expect(await x()).toBe(before);
  await page.locator('#resume-game').click();
  await expect(panel).toHaveAttribute('data-state', 'running');
  expect(await x()).toBe(before);
  await expect(page.locator('#game canvas')).toHaveCount(1);
});

test('two pointers drive marker direction and jump indication independently', async ({ page }) => {
  await page.goto('/?mode=integration');
  await expect(page.locator('#lifecycle-panel')).toHaveAttribute('data-state', 'running');
  const marker = page.locator('#marker-state');
  const left = page.locator('[data-input-action="moveLeft"]');
  const jump = page.locator('[data-input-action="jump"]');
  await left.dispatchEvent('pointerdown', { pointerId: 21, pointerType: 'touch', button: 0 });
  await jump.dispatchEvent('pointerdown', { pointerId: 22, pointerType: 'touch', button: 0 });
  await expect(marker).toHaveAttribute('data-jump', 'true');
  await expect.poll(async () => Number(await marker.getAttribute('data-x'))).toBeLessThan(75);
  await left.dispatchEvent('pointercancel', { pointerId: 21, pointerType: 'touch' });
  await expect(page.locator('#input-state')).toHaveAttribute('data-move-x', '0');
  await expect(marker).toHaveAttribute('data-jump', 'true');
  await jump.dispatchEvent('pointerup', { pointerId: 22, pointerType: 'touch' });
  await expect(marker).toHaveAttribute('data-jump', 'false');
});
