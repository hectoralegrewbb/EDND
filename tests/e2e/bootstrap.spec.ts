import { expect, test } from '@playwright/test';

test('boots Phaser without horizontal overflow or runtime errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?mode=integration');
  await expect(page.locator('#status')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });

  const canvas = page.locator('#game canvas');
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toBeVisible();
  await expect(page.locator('#retry')).toBeHidden();

  const fits = async () =>
    page.evaluate(() => {
      const canvasElement = document.querySelector('#game canvas');
      if (!canvasElement) return false;
      const bounds = canvasElement.getBoundingClientRect();
      return (
        document.documentElement.scrollWidth <= window.innerWidth &&
        bounds.left >= -1 &&
        bounds.top >= -1 &&
        bounds.right <= window.innerWidth + 1 &&
        bounds.bottom <= window.innerHeight + 1 &&
        bounds.width > 0 &&
        bounds.height > 0
      );
    });

  await expect.poll(fits).toBe(true);
  await page.setViewportSize({ width: 800, height: 360 });
  await expect.poll(fits).toBe(true);
  await expect(canvas).toHaveCount(1);
  await expect(page.locator('#status')).toHaveAttribute('data-state', 'ready');
  expect(errors).toEqual([]);
});
