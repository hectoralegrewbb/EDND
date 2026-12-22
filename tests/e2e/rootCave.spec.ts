import { expect, test } from '@playwright/test';

test('art mode preserves gameplay and the native viewport', async ({ page }) => {
  const atlasResponse = page.waitForResponse(
    (response) => response.url().includes('elio-atlas') && response.ok(),
  );
  await page.goto('/?mode=level1');
  await atlasResponse;
  const marker = page.locator('#marker-state');
  const canvas = page.locator('#game canvas');
  await expect(page.locator('body')).toHaveAttribute('data-root-cave', 'true');
  await expect(page.locator('#status')).toHaveText('Nivel 1 · Cavernas de raíces');
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toHaveAttribute('height', '320');
  await expect(canvas).toHaveAttribute('width', '320');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await expect(marker).toHaveAttribute('data-stomp-count', '1');
  await expect(marker).toHaveAttribute('data-hearts', '3');
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => Number(await marker.getAttribute('data-y'))).toBeGreaterThan(125);
  await page.keyboard.up('ArrowRight');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  expect(Number(await marker.getAttribute('data-y'))).toBeCloseTo(231, 1);
  await page.keyboard.press('Escape');
  await expect(page.locator('#lifecycle-panel')).toHaveAttribute('data-state', 'paused');
  await expect(page.locator('#resume-game')).toBeVisible();
  await page.locator('#resume-game').click();
  await expect(page.locator('#lifecycle-panel')).toHaveAttribute('data-state', 'running');
});
