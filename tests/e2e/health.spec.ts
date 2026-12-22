import { expect, test } from '@playwright/test';

test('side contact costs hearts, pause freezes immunity, and death requires restart', async ({
  page,
}) => {
  await page.goto('/?mode=health');
  const marker = page.locator('#marker-state');
  const panel = page.locator('#lifecycle-panel');
  const read = async (key: string) => Number(await marker.getAttribute(`data-${key}`));
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await expect(marker).toHaveAttribute('data-stomp-count', '1');
  await expect(marker).toHaveAttribute('data-hearts', '3');
  await page.keyboard.down('ArrowRight');
  await expect(marker).toHaveAttribute('data-hearts', '2');
  await page.keyboard.up('ArrowRight');
  await expect(marker).toHaveAttribute('data-vx', '0');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveAttribute('data-state', 'paused');
  const remaining = await read('invulnerability-ms');
  expect(remaining).toBeGreaterThan(0);
  await page.waitForTimeout(1100);
  expect(await read('invulnerability-ms')).toBe(remaining);
  await expect(marker).toHaveAttribute('data-hearts', '2');
  await page.locator('#resume-game').click();
  await expect(marker).toHaveAttribute('data-hearts', '1');
  await expect(marker).toHaveAttribute('data-dead', 'true');
  await expect(marker).toHaveAttribute('data-hearts', '0');
  await expect(page.locator('#resume-game')).toBeHidden();
  await expect(page.locator('[data-input-action="jump"]')).toBeDisabled();
  const ticks = await page.locator('#simulation-ticks').textContent();
  await page.waitForTimeout(150);
  await expect(page.locator('#simulation-ticks')).toHaveText(ticks ?? '');
  await page.locator('#retry').click();
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await expect(marker).toHaveAttribute('data-hearts', '3');
  await expect(marker).toHaveAttribute('data-dead', 'false');
});
