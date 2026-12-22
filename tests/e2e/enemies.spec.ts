import { expect, test } from '@playwright/test';

test('stomps a moving target, patrols within ledge bounds and freezes on pause', async ({ page }) => {
  await page.goto('/?mode=enemies');
  const marker = page.locator('#marker-state');
  const panel = page.locator('#lifecycle-panel');
  const readX = async () => Number(await marker.getAttribute('data-patrol-x'));
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await expect(marker).toHaveAttribute('data-stomp-count', '1');
  await expect(marker).toHaveAttribute('data-patrol-count', '2');
  await expect(marker).toHaveAttribute('data-hearts', '3');
  await expect(marker).toHaveAttribute('data-patrol-direction', '-1');
  expect(await readX()).toBeGreaterThanOrEqual(4);
  expect(await readX()).toBeLessThanOrEqual(36);
  await expect(marker).toHaveAttribute('data-patrol-direction', '1');
  expect(await readX()).toBeGreaterThanOrEqual(4);
  expect(await readX()).toBeLessThanOrEqual(36);

  await page.keyboard.press('Escape');
  await expect(panel).toHaveAttribute('data-state', 'paused');
  const x = await readX();
  await page.waitForTimeout(250);
  expect(await readX()).toBe(x);
  await page.locator('#resume-game').click();
  await expect(panel).toHaveAttribute('data-state', 'running');
  await expect.poll(readX).not.toBe(x);
});
