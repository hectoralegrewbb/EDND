import { expect, test } from '@playwright/test';

test('defeats enemies only by descending onto their tops', async ({ page }) => {
  await page.goto('/?mode=combat');
  const marker = page.locator('#marker-state');
  const read = async (key: string) => Number(await marker.getAttribute(`data-${key}`));
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await expect(marker).toHaveAttribute('data-stomp-count', '1');
  await expect(marker).toHaveAttribute('data-active-targets', '1');
  expect(await read('y')).toBeCloseTo(135, 1);

  await page.keyboard.down('ArrowRight');
  await expect.poll(() => read('x')).toBeGreaterThanOrEqual(118);
  await page.keyboard.up('ArrowRight');
  await expect(marker).toHaveAttribute('data-vx', '0');
  await expect(marker).toHaveAttribute('data-stomp-count', '1');

  await page.keyboard.down('Space');
  await expect(marker).toHaveAttribute('data-state', 'jumping');
  await expect(marker).toHaveAttribute('data-stomp-count', '1');
  await expect(marker).toHaveAttribute('data-stomp-count', '2');
  await page.keyboard.up('Space');
  await expect(marker).toHaveAttribute('data-active-targets', '0');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  expect(await read('y')).toBeCloseTo(135, 1);
});

test('combat state freezes during an explicit pause', async ({ page }) => {
  await page.goto('/?mode=combat');
  const marker = page.locator('#marker-state');
  const panel = page.locator('#lifecycle-panel');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveAttribute('data-state', 'paused');
  const count = await marker.getAttribute('data-stomp-count');
  await page.waitForTimeout(200);
  await expect(marker).toHaveAttribute('data-stomp-count', count ?? '');
  await page.locator('#resume-game').click();
  await expect(panel).toHaveAttribute('data-state', 'running');
});
