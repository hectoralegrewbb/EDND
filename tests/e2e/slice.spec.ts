import { expect, test } from '@playwright/test';

test('completes the integrated descent and restarts', async ({ page }) => {
  await page.goto('/?mode=slice');
  const marker = page.locator('#marker-state');
  const panel = page.locator('#lifecycle-panel');
  const read = async (key: string) => Number(await marker.getAttribute(`data-${key}`));
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await expect(marker).toHaveAttribute('data-stomp-count', '1');
  await expect(marker).toHaveAttribute('data-hearts', '3');
  await expect(marker).toHaveAttribute('data-run-status', 'running');

  const descend = async (key: string, ledgeY: number, nextY: number) => {
    await page.keyboard.down(key);
    await expect.poll(() => read('y')).toBeGreaterThan(ledgeY + 13);
    await page.keyboard.up(key);
    await expect(marker).toHaveAttribute('data-grounded', 'true');
    expect(await read('y')).toBeCloseTo(nextY - 9, 1);
  };

  await descend('ArrowRight', 112, 240);
  await descend('ArrowLeft', 240, 368);
  await descend('ArrowRight', 368, 496);
  await descend('ArrowLeft', 496, 624);
  expect(await read('camera-y')).toBe(480);
  await page.keyboard.down('ArrowRight');
  await expect(marker).toHaveAttribute('data-run-status', 'completed');
  await page.keyboard.up('ArrowRight');
  await expect(panel).toHaveAttribute('data-state', 'paused');
  await expect(page.locator('#resume-game')).toBeHidden();
  await expect(page.locator('[data-input-action="jump"]')).toBeDisabled();
  const ticks = await page.locator('#simulation-ticks').textContent();
  await page.waitForTimeout(150);
  await expect(page.locator('#simulation-ticks')).toHaveText(ticks ?? '');
  await page.locator('#retry').click();
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await expect(marker).toHaveAttribute('data-run-status', 'running');
  await expect(marker).toHaveAttribute('data-hearts', '3');
});

test('fails the integrated descent on spikes and restores the session', async ({ page }) => {
  await page.goto('/?mode=slice');
  const marker = page.locator('#marker-state');
  const panel = page.locator('#lifecycle-panel');
  const readX = async () => Number(await marker.getAttribute('data-x'));
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await expect(marker).toHaveAttribute('data-hearts', '3');
  await page.keyboard.down('ArrowLeft');
  await expect.poll(readX).toBeLessThanOrEqual(12);
  await page.keyboard.up('ArrowLeft');
  await expect(marker).toHaveAttribute('data-dead', 'true');
  await expect(marker).toHaveAttribute('data-run-status', 'failed');
  await expect(panel).toHaveAttribute('data-state', 'paused');
  await expect(page.locator('#resume-game')).toBeHidden();
  const ticks = await page.locator('#simulation-ticks').textContent();
  await page.waitForTimeout(150);
  await expect(page.locator('#simulation-ticks')).toHaveText(ticks ?? '');
  await page.locator('#retry').click();
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await expect(marker).toHaveAttribute('data-run-status', 'running');
  await expect(marker).toHaveAttribute('data-hearts', '3');
  await expect(marker).toHaveAttribute('data-stomp-count', '1');
});
