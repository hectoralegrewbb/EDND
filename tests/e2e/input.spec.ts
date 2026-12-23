import { expect, test } from '@playwright/test';

test('aggregates keyboard and touch controls and clears cancelled pointers', async ({ page }) => {
  await page.goto('/?mode=integration');
  await expect(page.locator('#status')).toHaveAttribute('data-state', 'ready');
  const state = page.locator('#input-state');
  const left = page.locator('[data-input-action="moveLeft"]');
  const jump = page.locator('[data-input-action="jump"]');
  await page.keyboard.down('KeyA');
  await expect(state).toHaveAttribute('data-move-x', '-1');

  await left.dispatchEvent('pointerdown', { pointerId: 11, pointerType: 'touch', button: 0 });
  await jump.dispatchEvent('pointerdown', { pointerId: 12, pointerType: 'touch', button: 0 });
  await expect(jump).toHaveAttribute('data-held', 'true');
  await page.keyboard.up('KeyA');
  await expect(state).toHaveAttribute('data-move-x', '-1');
  await left.dispatchEvent('pointercancel', { pointerId: 11, pointerType: 'touch' });
  await expect(state).toHaveAttribute('data-move-x', '0');
  await expect(jump).toHaveAttribute('data-held', 'true');
  await jump.dispatchEvent('pointerup', { pointerId: 12, pointerType: 'touch' });
  await expect(jump).toHaveAttribute('data-held', 'false');
});

test('clears input on blur and keeps controls inside the viewport', async ({ page }) => {
  await page.goto('/?mode=integration');
  await expect(page.locator('#status')).toHaveAttribute('data-state', 'ready');
  const state = page.locator('#input-state');
  const right = page.locator('[data-input-action="moveRight"]');
  await page.keyboard.down('KeyD');
  await expect(right).toHaveAttribute('data-held', 'true');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(state).toHaveAttribute('data-move-x', '0');
  await expect(right).toHaveAttribute('data-held', 'false');
  await page.keyboard.up('KeyD');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.locator('#lifecycle-panel')).toHaveAttribute('data-state', 'paused');
  await page.locator('#resume-game').click();
  await expect(page.locator('#lifecycle-panel')).toHaveAttribute('data-state', 'running');

  for (const size of [
    { width: 320, height: 568 },
    { width: 800, height: 360 },
  ]) {
    await page.setViewportSize(size);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const buttons = [...document.querySelectorAll('#input-controls button')];
          return (
            document.documentElement.scrollWidth <= innerWidth &&
            buttons.every((button) => {
              const box = button.getBoundingClientRect();
              return (
                box.width >= 44 &&
                box.height >= 44 &&
                box.left >= 0 &&
                box.right <= innerWidth &&
                box.top >= 0 &&
                box.bottom <= innerHeight
              );
            })
          );
        }),
      )
      .toBe(true);
  }

  await page.keyboard.down('ArrowRight');
  await expect(state).toHaveAttribute('data-move-x', '1');
  await page.keyboard.up('ArrowRight');
  await expect(state).toHaveAttribute('data-move-x', '0');
});
