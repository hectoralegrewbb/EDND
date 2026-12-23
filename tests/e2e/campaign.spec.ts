import { expect, test } from '@playwright/test';

test('title menu starts the prologue and the fall leads to world 1', async ({ page }) => {
  await page.goto('/');
  const campaign = page.locator('#campaign');
  await expect(campaign).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('#campaign-title h2')).toHaveText('Every Day a New Day');
  await page.locator('[data-menu="new"]').click();
  await expect(campaign).toHaveAttribute('data-screen', 'playing');
  await expect(campaign).toHaveAttribute('data-step', '0');
  await expect(campaign).toHaveAttribute('data-hearts', '3');
  await page.keyboard.down('ArrowRight');
  await expect(campaign).toHaveAttribute('data-step', '1', { timeout: 15_000 });
  await page.keyboard.up('ArrowRight');
});

test('pause stops play until the player continues', async ({ page }) => {
  await page.goto('/?seccion=1');
  const campaign = page.locator('#campaign');
  await expect(campaign).toHaveAttribute('data-screen', 'playing');
  await expect(campaign).toHaveAttribute('data-grounded', 'true');
  await page.keyboard.press('Escape');
  await expect(campaign).toHaveAttribute('data-screen', 'paused');
  const ticks = await campaign.getAttribute('data-ticks');
  await page.waitForTimeout(300);
  await expect(campaign).toHaveAttribute('data-ticks', ticks ?? '');
  await page.locator('[data-menu="resume"]').click();
  await expect(campaign).toHaveAttribute('data-screen', 'playing');
  await expect
    .poll(async () => Number(await campaign.getAttribute('data-ticks')))
    .toBeGreaterThan(Number(ticks));
});

test('options and FAQ open from the title and come back', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-menu="options"]').click();
  await expect(page.locator('#campaign-options')).toBeVisible();
  await page.locator('#campaign-options [data-menu="back"]').click();
  await page.locator('[data-menu="faq"]').click();
  await expect(page.locator('#campaign-faq')).toBeVisible();
  await page.locator('#campaign-faq [data-menu="back"]').click();
  await expect(page.locator('#campaign-title')).toBeVisible();
});

test('quitting keeps a continue point', async ({ page }) => {
  await page.goto('/?seccion=4');
  const campaign = page.locator('#campaign');
  await expect(campaign).toHaveAttribute('data-step', '4');
  await page.keyboard.press('Escape');
  await page.locator('#campaign-paused [data-menu="quit"]').click();
  await expect(page.locator('[data-menu="continue"]')).toBeVisible();
  await page.locator('[data-menu="continue"]').click();
  await expect(campaign).toHaveAttribute('data-step', '4');
});
