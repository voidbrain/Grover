import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// F-119-T02: every page in every view (tools/page-check.mjs, docs/agents/angular-checks.md, "Every page"): 390, 768 and
// 1440 px, light and dark, English and Italian, long words, the keyboard. It runs on the dev stack's invented data and
// writes page-pictures/ for the reviewer of the look. The settings are `pageCheck` in .harness.json.
const checker = '../tools/page-check.mjs';

test('page check: every page passes in every view', async ({ page }) => {
  test.setTimeout(15 * 60_000);
  const { checkPages } = (await import(checker)) as {
    checkPages: (settings: unknown, driver: unknown) => Promise<{ text: string }>;
  };
  const settings = JSON.parse(readFileSync(new URL('../.harness.json', import.meta.url), 'utf8')).pageCheck;
  const report = await checkPages(settings, {
    open: async (route: string, view: { width: number; height: number; theme: 'light' | 'dark'; language: string }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: view.theme, reducedMotion: 'reduce' });
      await page.goto(route);
      await page.evaluate((l) => localStorage.setItem('grover.lang', l), view.language);
      await page.reload();
      await expect(page.getByRole('heading').first()).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('lang', view.language);
    },
    evaluate: (expression: string) => page.evaluate(expression),
    press: (key: string) => page.keyboard.press(key),
    picture: (path: string) => page.screenshot({ path, fullPage: true }),
  });
  expect(report.text).toBe('');
});
