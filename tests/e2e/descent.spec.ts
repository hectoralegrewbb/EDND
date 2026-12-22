import { expect, test } from '@playwright/test';

test('follows a descent across platforms while keeping a fixed logical viewport', async ({
  page,
}) => {
  await page.goto('/?mode=descent');
  const marker = page.locator('#marker-state');
  const panel = page.locator('#lifecycle-panel');
  const canvas = page.locator('#game canvas');
  const read = async (key: string) => Number(await marker.getAttribute(`data-${key}`));
  await expect(panel).toHaveAttribute('data-state', 'running');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  expect(await read('y')).toBeCloseTo(103, 1);
  expect(await read('camera-y')).toBeCloseTo(31, 1);
  expect(await read('camera-max-y')).toBe(800);

  await page.keyboard.down('ArrowRight');
  await expect.poll(() => read('y')).toBeGreaterThan(125);
  await page.keyboard.up('ArrowRight');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  expect(await read('y')).toBeCloseTo(231, 1);
  expect(await read('camera-y')).toBeCloseTo(159, 1);
  expect(await read('screen-y')).toBeCloseTo(72, 1);

  await page.keyboard.press('Escape');
  await expect(panel).toHaveAttribute('data-state', 'paused');
  const position = await read('y');
  const scroll = await read('camera-y');
  await page.setViewportSize({ width: 320, height: 568 });
  await page.setViewportSize({ width: 800, height: 360 });
  expect(await read('y')).toBe(position);
  expect(await read('camera-y')).toBe(scroll);
  await expect(canvas).toHaveCount(1);
  expect(await canvas.evaluate((element) => element.getAttribute('height'))).toBe('160');
  await page.locator('#resume-game').click();
  await expect(panel).toHaveAttribute('data-state', 'running');
  expect(await read('camera-y')).toBe(scroll);
});

test('movement sandbox remains independent of the descent camera', async ({ page }) => {
  await page.goto('/?mode=movement');
  await expect(page.locator('#marker-state')).toHaveAttribute('data-grounded', 'true');
  await expect(page.locator('#camera-state')).toBeHidden();
  expect(await page.locator('#marker-state').getAttribute('data-camera-y')).toBeNull();
});
