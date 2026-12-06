import { expect, test } from '@playwright/test';

// F-029: the plant page draws its readings with the 🧱 bricks line chart and what the feeds gave per day with the
// bricks stacked bar chart; each chart keeps a data table as its text alternative. The demo plant in pot 3 is
// "NL5xHaze gen 2" (apps/hub/src/seed.ts); the shared EC probe measures its pot.
test('the plant page shows its bricks charts and their data tables', async ({ page, request }) => {
  // One EC reading, so the EC chart has a point; the agent may still be connecting.
  await expect.poll(async () => (await request.post('/api/probes/ec/read', { data: {} })).ok()).toBe(true);
  await page.goto('/plants/nl5h-gen2');

  for (const name of ['Level', 'EC', 'pH', 'Water temperature', 'Given per day'])
    await expect(page.getByRole('figure', { name, exact: true })).toBeVisible();

  const ec = page.getByRole('figure', { name: 'EC', exact: true });
  await expect(ec.getByRole('button').first()).toHaveAttribute('aria-label', /^EC, \d{4}-\d\d-\d\d \d\d:\d\d: /);
  await ec.getByText('Data table').click();
  await expect(ec.getByRole('table').getByRole('row')).not.toHaveCount(0);
  await expect(ec.getByRole('columnheader', { name: 'Time' })).toBeVisible();

  await expect(page.getByRole('figure', { name: 'Given per day' })).toContainText('No feeds in this range.');
});

// F-030: the probe page uses the 🧱 bricks line chart with local time labels, target band and data table.
test('the probe page shows the bricks line chart and its data table', async ({ page, request }) => {
  await expect.poll(async () => (await request.post('/api/probes/ec/read', { data: {} })).ok()).toBe(true);
  await page.goto('/probes/ec');

  const chart = page.getByRole('figure', { name: 'EC (shared)', exact: true });
  await expect(chart).toBeVisible();
  await expect(chart.getByRole('button').first()).toHaveAttribute(
    'aria-label',
    /^EC \(shared\), \d{4}-\d\d-\d\d \d\d:\d\d: /,
  );
  await chart.getByText('Data table').click();
  await expect(chart.getByRole('table').getByRole('row')).not.toHaveCount(0);
  await expect(chart.getByRole('columnheader', { name: 'Time' })).toBeVisible();

  // F-030-T02: verify 24 h, 7 days, 30 days ranges in light and dark mode.
  const shotDir = process.env['GROVER_PROBE_SHOT_DIR'];
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const range of ['24 h', '7 days', '30 days']) {
      await page.getByText(range, { exact: true }).click();
      await expect(chart).toBeVisible();
    }
    await page.getByText('24 h', { exact: true }).click();
    if (shotDir) {
      await page.screenshot({ path: `${shotDir}/probe-ec-${scheme}.png`, fullPage: true });
    }
  }
});
