import { expect, test } from '@playwright/test';

test('falls onto the floor, jumps once and stops at the right obstacle', async ({ page }) => {
  await page.goto('/?mode=movement');
  const marker = page.locator('#marker-state');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  const read = async (key: string) => Number(await marker.getAttribute(`data-${key}`));
  expect(await read('y')).toBeCloseTo(135, 1);
  expect(await read('max-fall-vy')).toBeCloseTo(320, 3);
  await page.keyboard.down('Space');
  await expect(marker).toHaveAttribute('data-state', 'jumping');
  await expect.poll(() => read('y')).toBeLessThan(115);
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await page.waitForTimeout(150);
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await page.keyboard.up('Space');
  await page.keyboard.down('ArrowRight');
  await expect(marker).toHaveAttribute('data-right', 'true');
  expect(await read('x')).toBeCloseTo(106, 1);
  await page.keyboard.up('ArrowRight');
  await expect(marker).toHaveAttribute('data-vx', '0');
});

test('blocks on a low ceiling and keeps position during paused rotation', async ({ page }) => {
  await page.goto('/?mode=movement');
  const marker = page.locator('#marker-state');
  const panel = page.locator('#lifecycle-panel');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => Number(await marker.getAttribute('data-x'))).toBeLessThan(38);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('Space');
  await expect(marker).toHaveAttribute('data-ceiling-hit', 'true');
  await page.keyboard.up('Space');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveAttribute('data-state', 'paused');
  const x = await marker.getAttribute('data-x');
  const y = await marker.getAttribute('data-y');
  await page.setViewportSize({ width: 320, height: 568 });
  await page.setViewportSize({ width: 800, height: 360 });
  await page.waitForTimeout(200);
  await expect(marker).toHaveAttribute('data-x', x ?? '');
  await expect(marker).toHaveAttribute('data-y', y ?? '');
  await page.locator('#resume-game').click();
  await expect(panel).toHaveAttribute('data-state', 'running');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await expect(page.locator('#game canvas')).toHaveCount(1);
});

test('multitouch direction and jump survive a safe pause without stale input', async ({ page }) => {
  await page.goto('/?mode=movement');
  const marker = page.locator('#marker-state');
  const panel = page.locator('#lifecycle-panel');
  const left = page.locator('[data-input-action="moveLeft"]');
  const jump = page.locator('[data-input-action="jump"]');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await left.dispatchEvent('pointerdown', { pointerId: 31, pointerType: 'touch', button: 0 });
  await jump.dispatchEvent('pointerdown', { pointerId: 32, pointerType: 'touch', button: 0 });
  await expect(marker).toHaveAttribute('data-state', 'jumping');
  await expect(marker).toHaveAttribute('data-vx', '-120');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(panel).toHaveAttribute('data-state', 'paused');
  const x = await marker.getAttribute('data-x');
  const y = await marker.getAttribute('data-y');
  const vy = await marker.getAttribute('data-vy');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.locator('#resume-game')).toBeEnabled();
  await page.waitForTimeout(150);
  await expect(marker).toHaveAttribute('data-x', x ?? '');
  await expect(marker).toHaveAttribute('data-y', y ?? '');
  await expect(marker).toHaveAttribute('data-vy', vy ?? '');
  await page.locator('#resume-game').click();
  await expect(panel).toHaveAttribute('data-state', 'running');
  await expect(marker).toHaveAttribute('data-vx', '0');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await expect(jump).toHaveAttribute('data-held', 'false');
});

test('a short tap reaches a lower apex than a held jump', async ({ page }) => {
  await page.goto('/?mode=movement');
  const marker = page.locator('#marker-state');
  await expect(marker).toHaveAttribute('data-grounded', 'true');

  const measure = async (hold: boolean) => {
    await marker.evaluate((element) => {
      let minY = Number(element.getAttribute('data-y'));
      let airborne = false;
      element.setAttribute('data-test-jump-done', 'false');
      const observer = new MutationObserver(() => {
        const grounded = element.getAttribute('data-grounded') === 'true';
        minY = Math.min(minY, Number(element.getAttribute('data-y')));
        if (!grounded) airborne = true;
        if (airborne && grounded) {
          element.setAttribute('data-test-apex', String(minY));
          element.setAttribute('data-test-jump-done', 'true');
          observer.disconnect();
        }
      });
      observer.observe(element, { attributes: true, attributeFilter: ['data-y', 'data-grounded'] });
    });

    await page.keyboard.down('Space');
    if (hold) {
      await expect(marker).toHaveAttribute('data-test-jump-done', 'true');
    }
    await page.keyboard.up('Space');
    await expect(marker).toHaveAttribute('data-test-jump-done', 'true');
    return Number(await marker.getAttribute('data-test-apex'));
  };

  const short = await measure(false);
  const full = await measure(true);
  expect(short).toBeGreaterThan(full + 10);
  expect(short).toBeLessThan(135);
  expect(full).toBeLessThan(115);
});

test('slides down the right wall and jumps away even while holding toward it', async ({ page }) => {
  await page.goto('/?mode=movement');
  const marker = page.locator('#marker-state');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await page.keyboard.down('ArrowRight');
  await expect(marker).toHaveAttribute('data-right', 'true');
  await page.keyboard.down('Space');
  await expect(marker).toHaveAttribute('data-state', 'jumping');
  await page.keyboard.up('Space');
  await expect(marker).toHaveAttribute('data-wall-sliding', 'true');
  const velocity = Number(await marker.getAttribute('data-vy'));
  expect(velocity).toBeGreaterThanOrEqual(0);
  expect(velocity).toBeLessThanOrEqual(65);
  await page.keyboard.down('Space');
  await expect(marker).toHaveAttribute('data-wall-jumping', 'true');
  await expect(marker).toHaveAttribute('data-vx', '-140');
  await page.keyboard.up('Space');
  await page.keyboard.up('ArrowRight');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
});

test('wall jump accepts a new touch after direction release', async ({ page }) => {
  await page.goto('/?mode=movement');
  const marker = page.locator('#marker-state');
  const right = page.locator('[data-input-action="moveRight"]');
  const jump = page.locator('[data-input-action="jump"]');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await right.dispatchEvent('pointerdown', { pointerId: 41, pointerType: 'touch', button: 0 });
  await expect(marker).toHaveAttribute('data-right', 'true');
  await jump.dispatchEvent('pointerdown', { pointerId: 42, pointerType: 'touch', button: 0 });
  await expect(marker).toHaveAttribute('data-state', 'jumping');
  await expect(marker).toHaveAttribute('data-wall-sliding', 'true');
  await jump.dispatchEvent('pointerup', { pointerId: 42, pointerType: 'touch' });

  await marker.evaluate((element) => {
    const direction = document.querySelector('[data-input-action="moveRight"]');
    const jumpButton = document.querySelector('[data-input-action="jump"]');
    if (!direction || !jumpButton) throw new Error('Missing input controls');
    const observer = new MutationObserver(() => {
      if (element.getAttribute('data-right') === 'true') return;
      observer.disconnect();
      jumpButton.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          pointerId: 43,
          pointerType: 'touch',
          button: 0,
        }),
      );
    });
    observer.observe(element, { attributes: true, attributeFilter: ['data-right'] });
    direction.dispatchEvent(
      new PointerEvent('pointerup', {
        bubbles: true,
        pointerId: 41,
        pointerType: 'touch',
      }),
    );
  });

  await expect(marker).toHaveAttribute('data-wall-jumping', 'true');
  await expect(marker).toHaveAttribute('data-vx', '-140');
  await jump.dispatchEvent('pointerup', { pointerId: 43, pointerType: 'touch' });
  await expect(marker).toHaveAttribute('data-grounded', 'true');
});

test('can wall jump twice against the same wall without landing', async ({ page }) => {
  await page.goto('/?mode=descent');
  const marker = page.locator('#marker-state');
  const read = async (key: string) => Number(await marker.getAttribute(`data-${key}`));
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  await page.keyboard.down('ArrowRight');
  await expect(marker).toHaveAttribute('data-wall-sliding', 'true');
  const initialGrip = await read('wall-grip-ms');
  await page.keyboard.down('Space');
  await expect(marker).toHaveAttribute('data-wall-jumping', 'true');
  await expect(marker).toHaveAttribute('data-vx', '-140');
  await page.keyboard.up('Space');
  await expect(marker).toHaveAttribute('data-wall-jumping', 'false');
  await expect(marker).toHaveAttribute('data-right', 'true');
  await expect(marker).toHaveAttribute('data-grounded', 'false');
  const remaining = await read('wall-grip-ms');
  expect(remaining).toBeLessThanOrEqual(initialGrip - 200 + 1e-6);
  await page.keyboard.down('Space');
  await expect(marker).toHaveAttribute('data-wall-jumping', 'true');
  await expect(marker).toHaveAttribute('data-vx', '-140');
  expect(await read('wall-grip-ms')).toBeLessThanOrEqual(remaining - 200 + 1e-6);
  await page.keyboard.up('Space');
  await page.keyboard.up('ArrowRight');
  await expect(marker).toHaveAttribute('data-grounded', 'true');
  expect(await read('wall-grip-ms')).toBe(1200);
});
