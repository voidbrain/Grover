import { expect, test } from '@playwright/test';

// B-059-T01: measured only once the header is whole, with the connection's state, its last and widest part.
for (const [lang, live] of [
  ['en', 'Live'],
  ['it', 'Connesso'],
] as const)
  test(`the ${lang} header fits a 390 px viewport`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 });
    await page.addInitScript((language) => localStorage.setItem('grover.lang', language), lang);
    await page.goto('/');
    const state = page.locator('header.top').getByRole('status');
    await expect(state).toHaveText(live);
    await expect(page.locator('gr-room-card').first()).toBeVisible();

    const box = await state.boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(await page.evaluate('document.documentElement.scrollWidth - innerWidth')).toBeLessThanOrEqual(0);
  });

// F-020-T13: the wider language switch of Bricks 0.42.0 pushed the connection's state to a second line.
test('the English header stays on one line at 390 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('/');
  const state = page.locator('header.top').getByRole('status');
  await expect(state).toHaveText('Live');
  const brand = await page.locator('header.top .brand').boundingBox();
  const box = await state.boundingBox();
  expect(box!.y).toBeLessThan(brand!.y + brand!.height);
});
