import { expect, test } from '@playwright/test';

// B-059-T02: a wide table scrolls in its own box; the page itself never scrolls sideways.
for (const lang of ['en', 'it'])
  for (const path of ['/setup/rooms/grow-1', '/setup/plants'])
    test(`${path} fits a 390 px viewport (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 900 });
      await page.addInitScript((language) => localStorage.setItem('grover.lang', language), lang);
      await page.goto(path);
      await expect(page.locator('.table-wrap').first()).toBeVisible();
      await expect(page.locator('header.top').getByRole('status')).toHaveText(/Live|Connesso/);

      expect(await page.evaluate('document.documentElement.scrollWidth - innerWidth')).toBeLessThanOrEqual(0);
    });
