// F-116-T04: the rules of AGENTS.md that a file layout, a list or a setting can refuse a breach of. Each helper takes the
// text it judges, so a test can show it refuses a breach, and one run over the real tree shows the tree keeps the rule.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { ESLint } from 'eslint';
import { z } from 'zod';
import {
  ACTUATOR_KIND_IDS,
  AgentCommand,
  AgentConfig,
  AgentEvent,
  AgentStatus,
  CommandAck,
  PROBE_KINDS,
  PROBE_KIND_IDS,
  PROTOCOL_VERSION,
  type Actuator,
  type Probe,
} from '@grover/contracts';
import { MockDrivers } from '../../agent/src/drivers/mock.ts';
import { MIGRATIONS } from '../src/db.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const json = <T>(path: string) => JSON.parse(read(path)) as T;
/** The .ts files under a folder, by path from the repository root. */
const sources = (dir: string): string[] =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(`${dir}/${e.name}`) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : [],
  );
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const sha = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);

/** The files that match `call` and are not in `allowed`. */
function callsOutside(files: Record<string, string>, call: RegExp, allowed: string[]): string[] {
  return Object.entries(files)
    .filter(([path, text]) => call.test(code(text)) && !allowed.some((a) => path.endsWith(a)))
    .map(([path]) => path);
}
const tree = (dir: string) => Object.fromEntries(sources(dir).map((p) => [p, read(p)]));

// "The framework-free layers": `npm run lint` refuses an Angular import there.
test('lint refuses an Angular import in the hub, the agent, the contracts and the tools', async () => {
  const eslint = new ESLint({ cwd: root });
  for (const file of ['apps/hub/src/x.ts', 'apps/agent/src/x.ts', 'packages/contracts/src/x.ts', 'tools/x.ts']) {
    const [result] = await eslint.lintText("import { signal } from '@angular/core';\nexport const s = signal(0);\n", {
      filePath: join(root, file),
    });
    assert.ok(
      result!.messages.some((m) => m.ruleId === 'no-restricted-imports'),
      `${file}: an Angular import passed the lint`,
    );
  }
  const [clean] = await eslint.lintText('export const s = 0;\n', { filePath: join(root, 'apps/hub/src/x.ts') });
  assert.deepEqual(clean!.messages, []);
});

// "`packages/contracts` imports nothing of theirs": the contracts import no app and no framework.
test('the contracts import none of the apps', () => {
  const breach = callsOutside(
    { 'a.ts': "import { Hub } from '../../../apps/hub/src/hub.ts';" },
    /from\s+'[^']*apps\//,
    [],
  );
  assert.deepEqual(breach, ['a.ts'], 'a contracts file that imports an app is not seen');
  assert.deepEqual(callsOutside(tree('packages/contracts/src'), /from\s+'[^']*apps\/|from\s+'@angular/, []), []);
});

// "Hardware moves only through Commands or the Feeder" on the hub, and through Actuators on the agent.
test('only Commands and the Feeder send a command to an agent; only Actuators calls a driver', () => {
  const send = /\bagents\.command\(/;
  assert.deepEqual(
    callsOutside({ 'apps/hub/src/http.ts': 'await hub.agents.command(id, body);' }, send, ['commands.ts']),
    ['apps/hub/src/http.ts'],
  );
  assert.deepEqual(callsOutside(tree('apps/hub/src'), send, ['/commands.ts', '/feeder.ts']), []);

  const drive = /\bdriver\w*\.set\(/;
  assert.deepEqual(
    callsOutside({ 'apps/agent/src/feed.ts': 'await slot.driver.set(true);' }, drive, ['/actuators.ts']),
    ['apps/agent/src/feed.ts'],
  );
  assert.deepEqual(callsOutside(tree('apps/agent/src'), drive, ['/actuators.ts']), []);
});

// "A pump run resolves its queue slot only when the pump goes off; every path goes through Actuators.turn": the one write
// to a driver stands in Actuators.write, so no other path can switch a pump off behind the queue.
test('Actuators writes to a driver in one place', () => {
  const count = (text: string) => code(text).match(/\bdriver\w*\.set\(/g)?.length ?? 0;
  assert.equal(count('a.driver.set(true); b.driver.set(false);'), 2, 'the count does not see a second write');
  assert.equal(count(read('apps/agent/src/actuators.ts')), 1, 'Actuators has a second way to write to a driver');
});

// "MQTT topics are per agent … A breaking protocol change bumps PROTOCOL_VERSION": the shapes of the protocol, by version.
const protocolOf = () =>
  sha(
    JSON.stringify(
      [AgentStatus, AgentEvent, AgentConfig, AgentCommand, CommandAck].map((s) =>
        z.toJSONSchema(s, { unrepresentable: 'any', io: 'input' }),
      ),
    ),
  );
test('the protocol shapes of a version never change: a change bumps PROTOCOL_VERSION', () => {
  const frozen = json<Record<string, string>>('apps/hub/test/frozen/protocol.json');
  assert.equal(
    frozen[String(PROTOCOL_VERSION)],
    protocolOf(),
    `the MQTT shapes changed with PROTOCOL_VERSION ${PROTOCOL_VERSION}: bump it (a breaking change) and add its hash ${protocolOf()} to apps/hub/test/frozen/protocol.json`,
  );
});

// "Database changes are new entries appended to MIGRATIONS; never edit a shipped migration."
test('a shipped migration is never edited, and one is never removed', () => {
  const frozen = json<string[]>('apps/hub/test/frozen/migrations.json');
  assert.ok(MIGRATIONS.length >= frozen.length, 'a shipped migration was removed');
  frozen.forEach((hash, i) =>
    assert.equal(sha(MIGRATIONS[i]!), hash, `migration ${i + 1} was edited after it shipped`),
  );
  assert.deepEqual(
    frozen,
    MIGRATIONS.map(sha),
    'a new migration: add its hash to apps/hub/test/frozen/migrations.json',
  );
});

// "A probe or actuator kind": every kind runs through the mock driver.
test('every probe and actuator kind runs through the mock driver', async () => {
  const drivers = new MockDrivers();
  for (const kind of PROBE_KIND_IDS) {
    const probe = await drivers.probe({ id: `p-${kind}`, kind } as unknown as Probe);
    const value = await probe.read();
    assert.ok(Number.isFinite(value), `${kind} reads no number`);
    assert.ok(value >= PROBE_KINDS[kind].min && value <= PROBE_KINDS[kind].max, `${kind} reads ${value}, out of range`);
  }
  for (const kind of ACTUATOR_KIND_IDS) {
    const actuator = { id: `a-${kind}`, kind, potId: 'pot-1', mlPerSecond: 1 } as unknown as Actuator;
    const driver = await drivers.actuator(actuator);
    await driver.set(true);
    assert.equal(drivers.states.get(actuator.id), true, `${kind} does not switch on`);
    await driver.set(false);
    assert.equal(drivers.states.get(actuator.id), false, `${kind} does not switch off`);
  }
});

// "An API route or MCP tool": each tool stands in docs/DESIGN.md and has a case in the e2e test.
const toolsIn = (text: string) => [...text.matchAll(/\btool\(\s*'(grover_\w+)'/g)].map((m) => m[1]!);
test('every MCP tool is in docs/DESIGN.md and in the e2e test', () => {
  assert.deepEqual(toolsIn("tool(\n 'grover_x',"), ['grover_x'], 'the tool list is not read');
  const names = toolsIn(read('apps/hub/src/mcp.ts'));
  assert.ok(names.length > 5);
  const design = read('docs/DESIGN.md');
  const e2e = read('apps/hub/test/e2e.test.ts') + read('apps/hub/test/mcp-tools.test.ts');
  assert.deepEqual(
    names.filter((n) => !design.includes(n)),
    [],
    'a tool missing from docs/DESIGN.md',
  );
  assert.deepEqual(
    names.filter((n) => !e2e.includes(n)),
    [],
    'a tool with no case in apps/hub/test/e2e.test.ts or mcp-tools.test.ts',
  );
});

// "Node: use Node 24 (.nvmrc)": package.json "engines" (which npm checks on install) names the same major as .nvmrc.
test('package.json engines and .nvmrc name the same Node', () => {
  const major = Number(read('.nvmrc').trim().replace(/^v/, '').split('.')[0]);
  const engines = json<{ engines?: { node?: string } }>('package.json').engines?.node ?? '';
  assert.equal(
    Number(/(\d+)/.exec(engines)?.[1]),
    major,
    `package.json engines.node (${engines}) is not Node ${major}`,
  );
});

// "Never commit … Tailscale names or IPs": no tailnet host name and no address of its range (100.64/10) in a tracked file.
// `tailnet` is the neutral placeholder the tests and the config use for a tailnet name
const tailnetHost = /\b(?!tailnet\.)[a-z0-9-]+\.ts\.net\b/i;
const tailnetIp = /\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b/;
const leaks = (text: string) => [tailnetHost, tailnetIp].filter((re) => re.test(text)).length;
test('no tracked file holds a Tailscale name or address', () => {
  // the samples are built, so this file does not hold what it looks for
  assert.equal(leaks(`serve https://box.tail1234.${'ts'}.net`), 1, 'a tailnet name is not seen');
  assert.equal(leaks(`ssh ${['100', '101', '102', '103'].join('.')}`), 1, 'a tailnet address is not seen');
  assert.equal(leaks('100.63.1.1 and 100.128.0.1'), 0, 'an address outside the range is flagged');
  const listed = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const files = listed.stdout.split('\0').filter((f) => /\.(?:ts|mjs|js|json|md|html|scss|css|ya?ml|txt|sh)$/.test(f));
  assert.ok(files.length > 100, 'git lists no files');
  const found = files
    .filter((f) => !/package-lock\.json$/.test(f))
    .flatMap((f) =>
      [tailnetHost, tailnetIp].map((re) => `${f}: ${re.exec(read(f))?.[0] ?? ''}`).filter((s) => !s.endsWith(': ')),
    );
  assert.deepEqual(found, []);
});
