import { expect, test } from '@playwright/test';

test('pauses engine ticks and requires explicit resume after focus returns', async ({ page }) => {
  await page.goto('/?mode=integration');
  const panel = page.locator('#lifecycle-panel');
  const ticks = page.locator('#simulation-ticks');
  const resume = page.locator('#resume-game');
  const jump = page.locator('[data-input-action="jump"]');
  await expect(panel).toHaveAttribute('data-state', 'running');
  await expect.poll(async () => Number(await ticks.textContent())).toBeGreaterThan(0);

  await page.keyboard.down('Space');
  await expect(jump).toHaveAttribute('data-held', 'true');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(panel).toHaveAttribute('data-state', 'paused');
  await expect(jump).toHaveAttribute('data-held', 'false');
  await expect(jump).toBeDisabled();
  await expect(resume).toBeDisabled();
  const stopped = await ticks.textContent();
  await page.keyboard.up('Space');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(resume).toBeEnabled();

  // A real elapsed interval is required to detect unintended engine updates.
  await page.waitForTimeout(300);
  await expect(ticks).toHaveText(stopped ?? '');
  await expect(panel).toHaveAttribute('data-state', 'paused');
  await resume.click();
  await expect(panel).toHaveAttribute('data-state', 'running');
  await expect.poll(async () => Number(await ticks.textContent())).toBeGreaterThan(Number(stopped));
  await expect(jump).toHaveAttribute('data-held', 'false');
});

test('manual pause survives rotation and preserves the canvas', async ({ page }) => {
  await page.goto('/?mode=integration');
  const panel = page.locator('#lifecycle-panel');
  const canvas = page.locator('#game canvas');
  const ticks = page.locator('#simulation-ticks');
  await expect(panel).toHaveAttribute('data-state', 'running');
  await canvas.evaluate((element) => {
    element.dataset.lifecycleTest = 'original';
  });
  await page.keyboard.press('Escape');
  await expect(panel).toHaveAttribute('data-state', 'paused');
  const stopped = await ticks.textContent();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.setViewportSize({ width: 800, height: 360 });
  await expect(canvas).toHaveAttribute('data-lifecycle-test', 'original');
  await expect(canvas).toHaveCount(1);
  await page.waitForTimeout(300);
  await expect(ticks).toHaveText(stopped ?? '');
  await page.locator('#resume-game').click();
  await expect(panel).toHaveAttribute('data-state', 'running');
});

test('simulated persisted pagehide blocks resume until pageshow and confirmation', async ({
  page,
}) => {
  await page.goto('/?mode=integration');
  const panel = page.locator('#lifecycle-panel');
  const ticks = page.locator('#simulation-ticks');
  const resume = page.locator('#resume-game');
  await expect(panel).toHaveAttribute('data-state', 'running');
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
  });
  await expect(panel).toHaveAttribute('data-state', 'suspended');
  await expect(resume).toBeDisabled();
  const stopped = await ticks.textContent();
  await page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await expect(panel).toHaveAttribute('data-state', 'paused');
  await expect(resume).toBeEnabled();
  await page.waitForTimeout(300);
  await expect(ticks).toHaveText(stopped ?? '');
  await resume.click();
  await expect(panel).toHaveAttribute('data-state', 'running');
  await expect(page.locator('#game canvas')).toHaveCount(1);
});
