import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// F-009-T02, F-023-T01: an axe scan of every client route, light and dark, English and Italian, finds no serious or
// critical issue (WCAG 2.x A and AA rules); moderate and minor ones are listed in the test's annotations. Seeded
// violations prove a scan that finds nothing is looking.
const pages = [
  { name: 'dashboard', path: '/', ready: (p: Page) => p.getByRole('heading', { level: 2, name: /Tent 1/ }) },
  { name: 'map', path: '/rooms/grow-1/map', ready: (p: Page) => p.getByRole('heading', { level: 1 }) },
  { name: 'setup', path: '/setup', ready: (p: Page) => p.getByRole('heading', { level: 1 }) },
  { name: 'probe', path: '/probes/ec', ready: (p: Page) => p.getByRole('heading', { level: 1 }) },
  { name: 'plant', path: '/plants/nl5h-gen2', ready: (p: Page) => p.getByRole('heading', { level: 1 }) },
  { name: 'room setup', path: '/setup/rooms/grow-1', ready: (p: Page) => p.getByRole('heading', { level: 1 }) },
  { name: 'calendar', path: '/setup/calendars/default', ready: (p: Page) => p.getByRole('heading', { level: 1 }) },
  { name: 'plants', path: '/setup/plants', ready: (p: Page) => p.getByRole('heading', { level: 1 }) },
] as const;

/** The axe findings on the page as it is now, as `rule: target` lines: serious and critical, and the others. */
async function scan(page: Page): Promise<{ serious: string[]; other: string[] }> {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const lines = (serious: boolean) =>
    result.violations
      .filter((v) => (v.impact === 'serious' || v.impact === 'critical') === serious)
      .flatMap((v) => v.nodes.map((n) => `${v.id}${serious ? '' : ` (${v.impact})`}: ${n.target.join(' ')}`));
  return { serious: lines(true), other: lines(false) };
}

const seriousIssues = async (page: Page): Promise<string[]> => (await scan(page)).serious;

for (const lang of ['en', 'it'] as const)
  for (const colorScheme of ['light', 'dark'] as const)
    for (const p of pages)
      test(`axe: ${p.name}, ${colorScheme}, ${lang}`, async ({ page }) => {
        await page.addInitScript((l) => localStorage.setItem('grover.lang', l), lang);
        await page.emulateMedia({ colorScheme });
        await page.goto(p.path);
        await expect(p.ready(page)).toBeVisible();
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        const { serious, other } = await scan(page);
        for (const line of other) test.info().annotations.push({ type: 'axe (not failing)', description: line });
        expect(serious).toEqual([]);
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
