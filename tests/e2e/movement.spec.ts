import { expect, test } from '@playwright/test';

test('falls onto the floor, jumps once and stops at the right obstacle', async ({ page }) => {
  await page.goto('/?mode=movement');
  const marker = page.locator('#marker-state');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  const read = async (key: string) => Number(await marker.getAttribute(`data-${key}`));
  expect(await read('y')).toBeCloseTo(135, 1);
  await page.keyboard.down('Space');
  await expect(marker).toHaveAttribute('data-state', 'jumping');
  await expect.poll(() => read('y')).toBeLessThan(115);
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await page.waitForTimeout(150);
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await page.keyboard.up('Space');
  await page.keyboard.down('ArrowRight');
  await expect(marker).toHaveAttribute('data-right', 'true');
  expect(await read('x')).toBeCloseTo(106, 1);
  await page.keyboard.up('ArrowRight');
  await expect(marker).toHaveAttribute('data-vx', '0');
});

test('blocks on a low ceiling and keeps position during paused rotation', async ({ page }) => {
  await page.goto('/?mode=movement');
  const marker = page.locator('#marker-state');
  const panel = page.locator('#lifecycle-panel');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => Number(await marker.getAttribute('data-x'))).toBeLessThan(38);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('Space');
  await expect(marker).toHaveAttribute('data-ceiling-hit', 'true');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveAttribute('data-state', 'paused');
  const x = await marker.getAttribute('data-x');
  const y = await marker.getAttribute('data-y');
  await page.setViewportSize({ width: 320, height: 568 });
  await page.setViewportSize({ width: 800, height: 360 });
  await page.waitForTimeout(200);
  await expect(marker).toHaveAttribute('data-x', x ?? '');
  await expect(marker).toHaveAttribute('data-y', y ?? '');
  await page.locator('#resume-game').click();
  await expect(panel).toHaveAttribute('data-state', 'running');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await expect(page.locator('#game canvas')).toHaveCount(1);
});
