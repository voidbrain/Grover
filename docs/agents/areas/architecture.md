# Grover: architecture

Moved out of AGENTS.md, word for word, so a session starts with less to read. Read it before you change code: its rules are as binding as AGENTS.md.

## About the project

The repository is `https://github.com/voidbrain/Grover`, default branch `main`, one npm workspace with three parts that share `packages/contracts`: the **hub** (`apps/hub`, Node 24 native TypeScript, SQLite, embedded MQTT broker, HTTP API, MCP), one **agent** per Raspberry Pi (`apps/agent`, drivers and safety) and the **client** (`apps/client`, Angular 22, Angular project `client`). [NERV](https://github.com/voidbrain/nerv) may drive Grover through the hub's MCP tools. How it all works: [docs/DESIGN.md](../../DESIGN.md).

## Commands

```bash
npm run lint              # ESLint: backend, tools and the Angular client
npm test                  # node --test: contracts, hub (incl. hub+agent end-to-end over real MQTT), agent
npm run test:client       # Angular unit tests (Vitest)
npm run build             # Angular client build (what the hub serves)
npm run typecheck         # tsc for backend and client
npm run check:conventions # stack conventions (docs/agents/angular.md) and unused exports; the client through `conventions.sourceDirs` <!-- project -->
npm run format:check      # Prettier; `npm run format` fixes it
npm run check:fast        # pre-push bundle: format, lint, typecheck, backlog, rules <!-- project -->
```

## Architecture

- `packages/contracts` owns every shape that crosses a boundary (domain, MQTT protocol, HTTP bodies) as zod schemas plus pure logic (schedules, the feed planner, dosing model). Hub, agent and client import it; it imports nothing of theirs. Where the browser needs only types or constants it takes them from `@grover/contracts/kinds` (zod-free); the client's forms parse with the schemas themselves, so zod is in its client bundle.
- `packages/`, `apps/hub`, `apps/agent` and `tools/` are framework-free: no `@angular/*` (enforced by `npm run lint`, `no-restricted-imports`). Keep logic in contracts or the hub; components stay thin.
- Every input is validated with the contracts schema at the edge: HTTP bodies, MQTT payloads, SQLite JSON columns.
- Hub inserts of readings, actuations and faults are idempotent (unique keys), so the agent may replay its outbox at any time.
- Database changes are new entries appended to `MIGRATIONS` in `apps/hub/src/db.ts`; never edit a shipped migration.

## Known pitfalls

- Node type stripping refuses `.ts` files under `node_modules`. Workspace packages work because npm links them and Node resolves the real path; do not install `@grover/contracts` as a copied package.
- `aedes` keeps retained messages in memory: after a hub restart the agent gets its config again only because the hub republishes on connect (`AgentLink` `client` event). Keep that.
- Node: use Node 24 (`.nvmrc`). Homebrew's `node` on the owner's Mac may be broken; use nvm's. <!-- project -->

## The hub, the agent and MQTT

- The agent must keep working without the hub: its config is cached in its state folder, events go through the durable outbox, schedules run locally. Feeds are planned by the hub only; the agent runs a plan and aborts it with everything off on any failed check.
- MQTT topics are per agent and authorised per client: an agent can publish only its own status/events/acks and subscribe only its own config/commands. A breaking protocol change bumps `PROTOCOL_VERSION`.
