import { expect, test } from '@playwright/test';
import { viewportConfig } from '../../src/config/viewport';

test('keeps the same logical canvas across orientation and viewport sizes', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?mode=integration');
  await expect(page.locator('#status')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });

  const canvas = page.locator('#game canvas');
  const surface = page.locator('#game-surface');
  await canvas.evaluate((element) => {
    element.dataset.viewportTest = 'original';
  });

  for (const size of [
    { width: 320, height: 568 },
    { width: 800, height: 360 },
    { width: 768, height: 1024 },
    { width: 1920, height: 1080 },
    { width: 3840, height: 2160 },
  ]) {
    await page.setViewportSize(size);
    await expect(surface).toHaveAttribute(
      'data-orientation',
      size.width > size.height ? 'landscape' : 'portrait',
    );
    await expect
      .poll(() =>
        page.evaluate(({ logicalSize }) => {
          const host = document.querySelector<HTMLElement>('#game');
          const element = document.querySelector<HTMLCanvasElement>('#game canvas');
          if (!host || !element) return false;
          const fit = Math.min(
            host.clientWidth / logicalSize.width,
            host.clientHeight / logicalSize.height,
          );
          if (fit <= 0) return false;
          const factor = fit >= 1 ? Math.floor(fit) : fit;
          const bounds = element.getBoundingClientRect();
          const hostBounds = host.getBoundingClientRect();
          const centerX = bounds.left + bounds.width / 2;
          const centerY = bounds.top + bounds.height / 2;
          return (
            element.width === logicalSize.width &&
            element.height === logicalSize.height &&
            Math.abs(bounds.width - logicalSize.width * factor) <= 1 &&
            Math.abs(bounds.height - logicalSize.height * factor) <= 1 &&
            Math.abs(centerX - (hostBounds.left + hostBounds.width / 2)) <= 1 &&
            Math.abs(centerY - (hostBounds.top + hostBounds.height / 2)) <= 1 &&
            bounds.left >= hostBounds.left - 1 &&
            bounds.top >= hostBounds.top - 1 &&
            bounds.right <= hostBounds.right + 1 &&
            bounds.bottom <= hostBounds.bottom + 1 &&
            document.documentElement.scrollWidth <= window.innerWidth
          );
        }, viewportConfig),
      )
      .toBe(true);
    await expect(canvas).toHaveAttribute('data-viewport-test', 'original');
    await expect(canvas).toHaveCount(1);
  }

  const dpr = await page.evaluate(() => devicePixelRatio);
  await expect(surface).toHaveAttribute('data-dpr', String(dpr));
  expect(errors).toEqual([]);
});

test('handles container resize and simulated safe areas', async ({ page }) => {
  await page.goto('/?mode=integration');
  await expect(page.locator('#status')).toHaveAttribute('data-state', 'ready', {
    timeout: 20_000,
  });
  const canvas = page.locator('#game canvas');
  const surface = page.locator('#game-surface');

  await page.evaluate(() => {
    document.documentElement.style.setProperty('--safe-area-left', '24px');
    document.documentElement.style.setProperty('--safe-area-top', '28px');
    const host = document.querySelector<HTMLElement>('#game');
    if (!host) throw new Error('Missing host');
    host.style.width = '100px';
    host.style.height = '80px';
  });

  await expect(surface).toHaveAttribute('data-scale-mode', 'fractional');
  await expect
    .poll(() =>
      canvas.evaluate((element) => {
        const host = document.querySelector<HTMLElement>('#game');
        if (!host) return false;
        const bounds = element.getBoundingClientRect();
        const hostBounds = host.getBoundingClientRect();
        return (
          Math.abs(bounds.width - 80) <= 1 &&
          Math.abs(bounds.height - 80) <= 1 &&
          bounds.left >= hostBounds.left - 1 &&
          bounds.top >= hostBounds.top - 1 &&
          bounds.right <= hostBounds.right + 1 &&
          bounds.bottom <= hostBounds.bottom + 1 &&
          hostBounds.left >= 24 &&
          hostBounds.top >= 28
        );
      }),
    )
    .toBe(true);

  await expect(canvas).toHaveCount(1);
  await expect(page.locator('#status')).toHaveAttribute('data-state', 'ready');
});
