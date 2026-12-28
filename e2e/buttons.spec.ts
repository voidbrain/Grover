import { expect, test } from '@playwright/test';

// F-020-T03: the bricks buttons stand where Grover's own stood; a page's own rule no longer reaches the button inside.
for (const width of [1280, 390])
  test(`the buttons keep their places at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const probe = page.locator('.probe').first();
    await expect(probe).toBeVisible();
    const [box, read] = [await probe.boundingBox(), await probe.getByRole('button').boundingBox()];
    expect(box!.x + box!.width - (read!.x + read!.width), 'read now at the right edge of its probe').toBeLessThan(16);
    expect(read!.y - box!.y, 'and at its top').toBeLessThan(16);

    await page.goto('/rooms/grow-1/map');
    const head = page.locator('header.head');
    const stop = head.getByRole('button');
    await expect(stop).toBeVisible();
    const [row, button] = [await head.boundingBox(), await stop.boundingBox()];
    expect(row!.x + row!.width - (button!.x + button!.width), 'Stop all at the right edge').toBeLessThan(2);
    expect(await page.evaluate('document.documentElement.scrollWidth - innerWidth')).toBeLessThanOrEqual(0);
  });

// Bricks' own default is the plain button and its danger one is filled: Grover's main action stays the accent one, and
// a Delete beside Save is not the loudest thing on the page.
test('a main action has the accent, a danger one is an outline', async ({ page }) => {
  await page.goto('/setup/rooms/grow-1');
  const look = (name: string) =>
    page
      .getByRole('button', { name, exact: true })
      .evaluate((b) => [
        getComputedStyle(b).backgroundColor,
        getComputedStyle(b).color,
        getComputedStyle(b).borderColor,
      ]);
  const colour = (token: string) =>
    page.evaluate((t) => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.color = `var(${t})`;
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    }, token);
  await expect(page.getByRole('button', { name: 'Save room' })).toBeVisible();
  expect((await look('Save room'))[0]).toBe(await colour('--bx-accent'));
  const danger = await colour('--bx-danger');
  expect(await look('Delete room')).toEqual(['rgba(0, 0, 0, 0)', danger, danger]);
});
