# Threat map

What can reach a model, a tool or a key in Grover, and what stops it. One row per applicable risk of the OWASP Agentic, LLM and MCP top 10. The last cell is the evidence: a test file that proves the control, or an open gap record that owns the fix. `npm run check:threat-map` (in `check:fast` and CI) fails on a row with neither, and on a gap whose record is closed. No secret values or personal data belong here.

Surfaces: NERV (a model client) calls the hub's MCP tools at `/mcp` (`apps/hub/src/mcp.ts`); the hub reads free text stored in its database (plant and strain names, notes); agents talk to the hub over MQTT; the hub and the agent hold per-agent tokens; the hub and the agent run on npm dependencies.

Not applicable, with the reason: ASI10 rogue agents (Grover's agents are fixed programs on a Pi, not models; a stolen agent token is ASI03 and ASI07); LLM04 data and model poisoning (Grover trains no model); LLM07 system prompt leakage (Grover holds no prompt; NERV's map covers its own); LLM08 vector and embedding weaknesses (no embeddings); LLM09 misinformation (Grover returns measured readings and stored records, no generated text).

A row states what a test exercises, never that a risk is gone.

| ID | Risk | What reaches the model, a tool or a key | Control | Evidence |
| --- | --- | --- | --- | --- |
| ASI01 | Agent goal hijack | Free text in tool results (strain and plant names, notes) read by NERV's model | Reading stored text starts nothing (tested with instruction-like text); whatever a hijacked model then asks goes through `Commands` or the `Feeder`, which refuse what the room mode or the pump cap does not allow | `apps/hub/test/e2e.test.ts` |
| ASI02 | Tool misuse and exploitation | `grover_run_pump`, `grover_switch`, `grover_feed_pot`, `grover_set_mode` | These tools are annotated destructive; a negative or over-cap run is refused (by the tool schema or by `Commands`) and nothing switches on | `apps/hub/test/e2e.test.ts` |
| ASI03 | Identity and privilege abuse | A caller of `/mcp` or the HTTP API; an agent's MQTT token | Agent tokens are per agent and rotating one drops the connected agent; every `/mcp` and API caller shows a named client token (B-031), stored as a hash; no token or an unknown one is refused | `apps/hub/test/api-auth.test.ts` |
| ASI04 | Agentic supply chain | npm packages in the hub and the agent (MCP SDK, MQTT broker, Fastify) | A lockfile and `npm ci`; `npm run deps:audit` in CI reports high and critical findings but only warns: gap | Gap: B-032 |
| ASI05 | Unexpected code execution | Model-supplied arguments reaching hardware drivers | Model input never reaches an eval or a shell: it is a tool argument for a fixed command; the agent re-checks every limit itself (pump cap, one pump at a time, watchdog, everything off on stop) | `apps/agent/test/actuators.test.ts` |
| ASI06 | Memory and context poisoning | Text stored once (notes, names) and read back by a model later | Grover keeps no model memory; stored text, instruction-like or not, comes back as a JSON string value beside its record and starts nothing | `apps/hub/test/e2e.test.ts` |
| ASI07 | Insecure inter-agent communication | MQTT between hub and agent | An agent connects only with its own id and token, and may subscribe and publish only on its own topics: a foreign subscribe or publish drops the connection | `apps/hub/test/e2e.test.ts` |
| ASI08 | Cascading failures | One bad feed or stuck relay spreading to the rest of the rig | A feed aborts with everything off on any failed check; a failed switch-off stays on and the watchdog keeps trying | `apps/agent/test/feed.test.ts`, `apps/agent/test/actuators.test.ts` |
| ASI09 | Human-agent trust exploitation | A model asking for a harmful run in a confident voice | The agent-side caps hold whoever asks; Stop all drops queued runs | `apps/agent/test/actuators.test.ts` |
| LLM01 | Prompt injection | Stored free text echoed by read tools | Read tools return stored text as data and start nothing; an action needs a write tool call, bounded as in ASI01 | `apps/hub/test/e2e.test.ts` |
| LLM02 | Sensitive information disclosure | Agent tokens, tool results and the repository | A token is returned once and only its hash is stored; no read answer carries it; the privacy rule bars secrets and personal data from Git | `apps/hub/test/setup.test.ts` |
| LLM03 | Supply chain | npm packages | As ASI04 | Gap: B-032 |
| LLM05 | Improper output handling | A model's output reaching the hub as tool arguments | Invalid arguments are refused before anything switches (by the tool schema or by `Commands`) | `apps/hub/test/e2e.test.ts` |
| LLM06 | Excessive agency | The MCP tools offered to a model | Actions are single, bounded commands; the agent enforces caps; a read-only client token is offered only the read tools and cannot call a write tool | `apps/hub/test/api-auth.test.ts` |
| LLM10 | Unbounded consumption | Large lists and long ranges requested through MCP | Reading ranges are limited; strain lists stay compact | `apps/hub/test/readings-window.test.ts`, `apps/hub/test/e2e.test.ts` |
| MCP01 | Token mismanagement and secret exposure | Agent tokens issued by `POST /api/agents/:id/token` | Shown once, stored as a hash; rotating drops the connected agent | `apps/hub/test/setup.test.ts` |
| MCP02 | Privilege escalation through scope creep | A model client calling write tools | Annotations mark the destructive tools; a client's scope is fixed by its token (`full` or `read`); a read-only client cannot reach a write tool or a write route, tested across hub, agent and dashboard | `apps/hub/test/e2e.test.ts` |
| MCP03 | Tool poisoning | Tool names, descriptions and schemas | They are fixed in `mcp.ts`, with no stored text in them; the gauntlet pack is checked against them | `apps/hub/test/gauntlet-pack.test.ts` |
| MCP04 | Software supply chain and dependency tampering | npm packages, the MCP SDK among them | As ASI04 | Gap: B-032 |
| MCP05 | Command injection and execution | Tool and API arguments passed on to commands | An invalid MCP call is refused before anything switches; an invalid API body returns 400 with the schema issues | `apps/hub/test/e2e.test.ts`, `apps/hub/test/setup.test.ts` |
| MCP06 | Prompt injection via contextual payloads | Stored text in tool results | As LLM01 | `apps/hub/test/e2e.test.ts` |
| MCP07 | Insufficient authentication and authorisation | `/mcp` and the API from the network | Host and origin allowlist, Tailscale as the network barrier, and a client token on every call (a bearer header, or the dashboard's HttpOnly SameSite=Strict cookie); decided by the matched route, so an encoded path does not slip past | `apps/hub/test/api-auth.test.ts` |
| MCP08 | Lack of audit and telemetry | Actions a model takes | Every actuation is logged on both edges with its source; a run started over MCP is logged as `mcp` | `apps/hub/test/e2e.test.ts` |
| MCP09 | Shadow MCP servers and tool drift | Tools named by clients that no longer exist | One MCP endpoint, registered in `mcp.ts`; the gauntlet pack's tools and arguments are checked against it | `apps/hub/test/gauntlet-pack.test.ts` |
| MCP10 | Context injection and over-sharing | What a tool result carries | Read answers carry no token or token hash; lists stay compact | `apps/hub/test/e2e.test.ts` |
