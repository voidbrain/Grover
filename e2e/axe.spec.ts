import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// F-009-T02: an axe scan of the dashboard, map and setup pages, light and dark, English and Italian, finds no serious
// or critical issue (WCAG 2.x A and AA rules). The last test seeds a violation, so a scan that finds nothing is
// known to be looking.
const pages = [
  { name: 'dashboard', path: '/', ready: (p: Page) => p.getByRole('heading', { level: 2, name: /Tent 1/ }) },
  { name: 'map', path: '/rooms/grow-1/map', ready: (p: Page) => p.getByRole('heading', { level: 1 }) },
  { name: 'setup', path: '/setup', ready: (p: Page) => p.getByRole('heading', { level: 1 }) },
] as const;

/** The serious and critical axe findings on the page as it is now, as `rule: target` lines. */
async function seriousIssues(page: Page): Promise<string[]> {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return result.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`));
}

for (const lang of ['en', 'it'] as const)
  for (const colorScheme of ['light', 'dark'] as const)
    for (const p of pages)
      test(`axe: ${p.name}, ${colorScheme}, ${lang}`, async ({ page }) => {
        await page.addInitScript((l) => localStorage.setItem('grover.lang', l), lang);
        await page.emulateMedia({ colorScheme });
        await page.goto(p.path);
        await expect(p.ready(page)).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        expect(await seriousIssues(page)).toEqual([]);
      });

test('axe: a seeded violation fails the scan', async ({ page }) => {
  await page.goto('/');
  await expect(pages[0].ready(page)).toBeVisible();
  // A button with no accessible name: axe's button-name rule, critical.
  await page.evaluate(`document.querySelector('main').insertAdjacentHTML('beforeend', '<button></button>')`);
  expect(await seriousIssues(page)).toContainEqual(expect.stringMatching(/^button-name: /));
});

// F-023-T01: every route of the client is scanned. The routes are read from app.routes.ts, so a new one fails here.
test('axe: the scan covers every client route', () => {
  const source = readFileSync(new URL('../apps/client/src/app/app.routes.ts', import.meta.url), 'utf8');
  const routes = [...source.matchAll(/path: '([^']*)'/g)].map((m) => m[1]).filter((r) => r !== '**');
  const covers = (route: string) =>
    pages.some((p) => new RegExp(`^/${route.replace(/:[a-z]+/g, '[^/]+')}$`).test(p.path));
  expect(routes.length).toBeGreaterThanOrEqual(8);
  expect(routes.filter((r) => !covers(r))).toEqual([]);
});

test('axe: a seeded unlabeled input fails the scan', async ({ page }) => {
  await page.goto('/');
  await expect(pages[0].ready(page)).toBeVisible();
  // A test-only fixture: an input with no label, axe's label rule (critical).
  await page.evaluate(`document.querySelector('main').insertAdjacentHTML('beforeend', '<input type="text">')`);
  expect(await seriousIssues(page)).toContainEqual(expect.stringMatching(/^label: /));
});
