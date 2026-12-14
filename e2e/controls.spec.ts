import { expect, test, type APIRequestContext } from '@playwright/test';

// F-009-T02: the main controls in a real browser against the dev stack (hub + agent pi-1 with simulated drivers, no
// hardware). The scenarios share the one dev stack, so they run in order and leave the tent in normal mode.
test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('status').filter({ hasText: 'Agent pi-1' })).toHaveText(/Agent pi-1 online/);
});

/** The operating mode agent pi-1 reports it runs, from the hub's snapshot. */
async function agentMode(request: APIRequestContext): Promise<string | null> {
  const snap = (await (await request.get('/api/snapshot')).json()) as {
    agents: { agentId: string; status: { mode: string | null } | null }[];
  };
  return snap.agents.find((a) => a.agentId === 'pi-1')?.status?.mode ?? null;
}

test('a pump run shows waiting or running and ends off', async ({ page }) => {
  // The water pump gives 20 mL/s (apps/hub/src/seed.ts): 40 mL runs it for 2 s.
  const pump = page.locator('gr-pump-control').filter({ hasText: 'Water pump' });
  const state = pump.locator('.state');
  await expect(state).toHaveText('off');
  await pump.getByRole('spinbutton', { name: 'Water pump amount in millilitres' }).fill('40');
  await pump.getByRole('spinbutton').blur();
  await pump.getByRole('button', { name: 'Run' }).click();
  await expect(state).toHaveText(/^(waiting|running)$/);
  await expect(pump.getByRole('button', { name: 'Run' })).toBeDisabled();
  await expect(state).toHaveText('running');
  await expect(state).toHaveText('off', { timeout: 15_000 });
  await expect(pump.getByRole('button', { name: 'Run' })).toBeEnabled();
});

test('a mode switch reaches the agent', async ({ page, request }) => {
  const mode = page.getByRole('group', { name: 'Operating mode' });
  await expect(mode.getByRole('radio', { name: 'normal' })).toBeChecked();
  await mode.getByText('silent').click();
  await expect(mode.getByRole('radio', { name: 'silent' })).toBeChecked();
  await expect.poll(() => agentMode(request), { timeout: 15_000 }).toBe('silent');
  // Silent mode allows lights only: no pump runs by hand.
  await expect(page.locator('gr-pump-control').filter({ hasText: 'Water pump' }).getByRole('button')).toBeDisabled();

  await mode.getByText('normal').click();
  await expect.poll(() => agentMode(request), { timeout: 15_000 }).toBe('normal');
  await expect(page.getByRole('status').filter({ hasText: 'Agent pi-1' })).toHaveText(/Agent pi-1 online/);
});
