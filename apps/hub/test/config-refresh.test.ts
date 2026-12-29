import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, mock, test } from 'node:test';
import { loadConfig } from '../src/config.ts';
import { startHub } from '../src/hub.ts';

const dirs: string[] = [];
after(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

// B-012: the hub re-sends every agent config every 10 minutes, so a light that follows the grow calendar changes
// with the days on its own (F-007). A broker or hub restart is covered by the republish on connect, not by this.
test('the hub republishes every agent config once per 10 minutes', async (t) => {
  mock.timers.enable({ apis: ['setInterval'] });
  t.after(() => mock.timers.reset());
  const dir = mkdtempSync(join(tmpdir(), 'grover-refresh-'));
  dirs.push(dir);
  const dbPath = join(dir, 'hub.sqlite');
  const hub = await startHub(
    loadConfig({ dbPath, httpPort: 0, mqttPort: 0, clientDir: '/nonexistent', timezone: 'UTC' }),
  );
  try {
    let sent = 0;
    hub.agents.publishAllConfigs = () => void sent++;
    mock.timers.tick(10 * 60_000 - 1);
    assert.equal(sent, 0, 'not before the interval');
    mock.timers.tick(1);
    assert.equal(sent, 1, 'once after 10 minutes');
    mock.timers.tick(10 * 60_000);
    assert.equal(sent, 2, 'again after the next 10 minutes');
  } finally {
    await hub.close();
  }
});
