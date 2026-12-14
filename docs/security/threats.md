# Threat map

What can reach a model, a tool or a key in Grover, and what stops it. One row per applicable risk of the OWASP Agentic, LLM and MCP top 10. The last cell is the evidence: a test file that proves the control, or an open gap record that owns the fix. `npm run check:threat-map` (in `check:fast` and CI) fails on a row with neither, and on a gap whose record is closed. No secret values or personal data belong here.

Surfaces: NERV (a model client) calls the hub's MCP tools at `/mcp` (`apps/hub/src/mcp.ts`); the hub reads free text stored in its database (plant and strain names, notes); agents talk to the hub over MQTT; the hub and the agent hold per-agent tokens. Not applicable: multi-agent collusion and a model-training supply chain (Grover trains and hosts no model).

| ID | Risk | What reaches the model, a tool or a key | Control | Evidence |
| --- | --- | --- | --- | --- |
| ASI01 | Agent goal hijack | Free text in tool results (strain and plant names, notes) read by NERV's model | Tool results are data; every action goes through `Commands` or the `Feeder`, which refuse what the mode, the pump or the room does not allow | `apps/hub/test/e2e.test.ts` |
| ASI02 | Tool misuse | `grover_run_pump`, `grover_switch`, `grover_feed_pot`, `grover_set_mode`, `grover_stop_all` | Destructive tools are annotated; arguments are zod-validated; the hub refuses against room mode and pump caps | `apps/hub/test/commands.test.ts` |
| ASI03 | Identity and privilege abuse | A caller of `/mcp` or the HTTP API; an agent's MQTT token | Agent tokens are per agent and rotate; the caller of `/mcp` is not identified: gap | Gap: B-031 |
| ASI05 | Unexpected code execution | Model-supplied arguments reaching hardware drivers | The agent re-checks every limit itself: pump cap, one pump at a time, watchdog, everything off on stop | `apps/agent/test/actuators.test.ts` |
| ASI07 | Insecure inter-agent communication | MQTT between hub and agent | Topics are per agent: an agent publishes only its own status, events and acks and subscribes only its own config and commands | `apps/hub/test/e2e.test.ts` |
| ASI08 | Cascading failures | One bad feed or stuck relay spreading to the rest of the rig | A feed aborts with everything off on any failed check; a failed switch-off stays on and the watchdog keeps trying | `apps/agent/test/feed.test.ts` |
| ASI09 | Human-agent trust exploitation | A model asking for a harmful run in a confident voice | The agent-side caps hold whoever asks; Stop all drops queued runs | `apps/agent/test/actuators.test.ts` |
| LLM01 | Prompt injection | Stored free text echoed by read tools | Read tools return data only; no tool result is executed or turned into a command by the hub | `apps/hub/test/e2e.test.ts` |
| LLM02 | Sensitive information disclosure | Tool results, logs and the repository | An agent token is returned once and only its hash is stored; privacy rule bars secrets and personal data from Git | `apps/hub/test/setup.test.ts` |
| LLM06 | Excessive agency | The set of 20 MCP tools offered to a model | Actions are single, bounded commands; the agent enforces caps; no scope or read-only mode per client yet: gap | Gap: B-031 |
| LLM10 | Unbounded consumption | Large lists and long ranges requested through MCP | Readings ranges are limited; strain lists stay compact | `apps/hub/test/readings-window.test.ts` |
| MCP01 | Token and secret exposure | Agent tokens issued by `POST /api/agents/:id/token` | Shown once; rotating drops the connected agent | `apps/hub/test/setup.test.ts` |
| MCP02 | Privilege escalation through tool scope | A model client calling write tools | Annotations mark read-only and destructive tools; no per-client scope: gap | Gap: B-031 |
| MCP05 | Command injection | Tool arguments passed on to commands | Every argument is validated with the contracts schema at the edge; invalid bodies return 400 | `apps/hub/test/setup.test.ts` |
| MCP07 | Weak authentication and authorisation | `/mcp` and the API from the network | Host and origin allowlist, Tailscale as the network barrier; no credential of its own: gap | Gap: B-031 |
| MCP09 | Shadow MCP and tool drift | Tools named by clients that no longer exist | The gauntlet pack's tools and arguments are checked against the registered tools | `apps/hub/test/gauntlet-pack.test.ts` |
