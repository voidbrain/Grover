import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { startRig } from './rig.ts';
import { tempDir } from '../../../tools/test/temp-dir.ts';

const dir = tempDir('grover-mcp-tools-');
let rig: Awaited<ReturnType<typeof startRig>>;
before(async () => {
  rig = await startRig(dir);
});
after(async () => {
  await rig.agent.stop();
  await rig.hub.close();
});

// F-116-T04: every MCP tool has a case here or in e2e.test.ts (rules-kept.test.ts reads mcp.ts for the tool names and looks for each).
test('the MCP tools for plants, readings, feeds and probes answer over the join', async () => {
  const { hub, base, auth } = rig;
  for (const id of ['mother-e2e', 'harvest-e2e', 'moved-e2e'])
    hub.store.putPlant({ id, name: id, generation: 0, startedOn: '2026-10-01' });
  let n = 100;
  const call = async (name: string, args: Record<string, unknown>) => {
    const res = (await (
      await fetch(`${base}/mcp`, {
        method: 'POST',
        headers: { ...auth, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: n++, method: 'tools/call', params: { name, arguments: args } }),
      })
    ).json()) as any;
    assert.equal(res.error, undefined, `${name} was refused: ${JSON.stringify(res.error)}`);
    assert.notEqual(res.result.isError, true, `${name} failed: ${res.result.content?.[0]?.text}`);
    return JSON.parse(res.result.content[0].text as string);
  };

  assert.ok(
    Array.isArray(await call('grover_take_cuttings', { plantId: 'mother-e2e', count: 2 }).then((r) => [r].flat())),
  );
  assert.ok(await call('grover_harvest', { plantId: 'harvest-e2e', yieldGrams: 12 }));
  assert.ok(await call('grover_place_plant', { potId: 'pot-4', plantId: 'moved-e2e' }));
  assert.equal(typeof (await call('grover_read_probe', { probeId: 'ec' })), 'object');
  assert.ok(Array.isArray(await call('grover_readings', { probeId: 'ec', hours: 1 })));
  assert.ok((await call('grover_history', { hours: 1 })).actuations);
  assert.ok(await call('grover_feed_preview', { potId: 'pot-4' }));
  assert.ok(Array.isArray(await call('grover_feeds', { days: 1 })));
});
