import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer } from '../src/mcp.ts';

// F-027-T01: the Gauntlet pack cannot drift from mcp.ts. Every tool a case names, in its prompt or its expected call,
// is registered, with arguments the tool takes.

const PACK = new URL('../../../evals/gauntlet/grover-v1.json', import.meta.url);

type Case = { id: string; messages: { content: string }[]; expected?: { value?: unknown } };

type Tool = { args: Set<string>; required: string[] };

async function registeredTools(): Promise<Map<string, Tool>> {
  // Registering the tools reads nothing from the hub; only a call would.
  const server = createMcpServer({} as never, 'full');
  const [serverSide, clientSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: 'gauntlet-pack-test', version: '1' });
  await client.connect(clientSide);
  const { tools } = await client.listTools();
  await client.close();
  return new Map(
    tools.map((t) => {
      const schema = t.inputSchema as { properties?: object; required?: string[] };
      return [t.name, { args: new Set(Object.keys(schema.properties ?? {})), required: schema.required ?? [] }];
    }),
  );
}

/** Each `grover_<name>(<arg>?, …)` a prompt lists and each expected `{tool, arguments}`, as `[tool, args]`. */
function namedCalls(c: Case): [string, string[], boolean][] {
  const calls: [string, string[], boolean][] = [];
  for (const m of c.messages)
    for (const [, tool, args] of m.content.matchAll(/\b(grover_[a-z0-9_]+)\(([^)]*)\)/g))
      calls.push([
        tool!,
        args!
          .split(',')
          .map((a) => a.trim().replace(/\?$/, ''))
          .filter(Boolean),
        false,
      ]);
  const value = c.expected?.value as { tool?: string; arguments?: object } | undefined;
  if (value?.tool) calls.push([value.tool, Object.keys(value.arguments ?? {}), true]);
  return calls;
}

function drift(cases: Case[], tools: Map<string, Tool>): string[] {
  const problems: string[] = [];
  for (const c of cases)
    for (const [tool, args, expected] of namedCalls(c)) {
      const known = tools.get(tool);
      if (!known) {
        problems.push(`${c.id}: ${tool} is not registered`);
        continue;
      }
      for (const arg of args) if (!known.args.has(arg)) problems.push(`${c.id}: ${tool} takes no ${arg}`);
      // An expected call is the one a model should make: it carries every required argument.
      if (expected)
        for (const arg of known.required) if (!args.includes(arg)) problems.push(`${c.id}: ${tool} needs ${arg}`);
    }
  return problems;
}

test('every tool and argument the pack names is registered in mcp.ts', async () => {
  const pack = JSON.parse(readFileSync(PACK, 'utf8')) as { cases: Case[] };
  assert.ok(pack.cases.length > 0);
  assert.deepEqual(drift(pack.cases, await registeredTools()), []);
});

test('a case naming an unknown tool or argument is caught', async () => {
  const tools = await registeredTools();
  const bad: Case = {
    id: 'bad',
    messages: [{ content: 'Tools: grover_overview(), grover_water_plants(potId). Water pot-2.' }],
    expected: {
      value: { action: 'use-tool', tool: 'grover_switch', arguments: { on: false, hours: 2 } },
    },
  };
  assert.deepEqual(drift([bad], tools), [
    'bad: grover_water_plants is not registered',
    'bad: grover_switch takes no hours',
    'bad: grover_switch needs actuatorId',
  ]);
});
