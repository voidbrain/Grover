# Grover: adding things

Moved out of AGENTS.md, word for word. Read it before you add one of these: its rules are as binding as AGENTS.md.

## Adding things

- **An API route or MCP tool**: through `Commands` or the `Feeder`, never straight to `AgentLink`; a body schema in `packages/contracts/src/api.ts`; a case in `apps/hub/test/e2e.test.ts`; the MCP tool table in docs/DESIGN.md.
- **A stored entity or column**: a new migration in `db.ts`, the `Store` methods, the contracts schema.
- **A UI component or view**: first search the solution's shared UI library, 🧱 Bricks, and this project's own parts (the style guide's Components and UI families). Reuse or extend what exists, in the library first; a project-local copy needs its reason recorded: in the work's record, and in the UI families table.

## Probes, actuators and drivers

- **A probe or actuator kind**: `packages/contracts/src/kinds.ts` (id, units/limits), the `PROBE_KINDS` entry, mock behaviour in `apps/agent/src/drivers/mock.ts`, any feed role in `packages/contracts/src/feeding.ts` (and `TANK_PUMP` for a supply tank), a test in `packages/contracts/test` or the e2e test.
- **A hardware driver**: a binding variant in `ProbeBinding`/`ActuatorBinding` (`domain.ts`), its case in `apps/agent/src/drivers/hardware.ts`, a note in docs/DESIGN.md ("Hardware"). Drivers are only checked on the device: record the device check in the backlog.
