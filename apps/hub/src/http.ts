import { existsSync } from 'node:fs';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import fastifyStatic from '@fastify/static';
import fastifyWebsocket from '@fastify/websocket';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { ZodError } from 'zod';
import {
  type ApiClient,
  CuttingsRequest,
  EndPlantRequest,
  HarvestRequest,
  Id,
  ModeRequest,
  PROBE_KINDS,
  PlaceRequest,
  PlantReportRange,
  PushSubscribeRequest,
  RunRequest,
  SessionRequest,
  SwitchRequest,
} from '@grover/contracts';
import { AgentOffline, CommandTimeout } from './agents.ts';
import { Refused } from './commands.ts';
import type { Hub } from './hub.ts';
import { createMcpServer } from './mcp.ts';
import { knownPushService } from './push.ts';
import { BadReference, InUse, NotFound } from './store.ts';

declare module 'fastify' {
  interface FastifyRequest {
    /** The API client the request's token belongs to (B-031); set on every /api and /mcp route. */
    apiClient: ApiClient | null;
  }
}

/** The browser keeps its token in this cookie: HttpOnly, so no script reads it, and sent by the live socket too. */
const COOKIE = 'grover_token';
/** 400 days, the longest a browser keeps a cookie; each visit renews it (`GET /api/session`), so it never runs out. */
const COOKIE_MAX_AGE = 400 * 86_400;

type Entity = 'rooms' | 'pots' | 'probes' | 'actuators' | 'schedules' | 'calendars' | 'breeders' | 'strains' | 'plants';

/**
 * HTTP surface of the hub:
 *   /api/*      JSON API for the client and NERV
 *   /api/live   WebSocket of LiveEvents
 *   /mcp        MCP (streamable HTTP, stateless) for NERV
 *   /           the Angular client
 *
 * The hub listens on loopback and is published to the tailnet with `tailscale serve`, so only devices on your tailnet
 * reach it; besides that, every /api and /mcp call shows a token (B-031), made with `npm run hub -- token <name>`:
 * a bearer header for NERV and scripts, a cookie for the dashboard, which pairs once with `POST /api/session`.
 */
export async function createHttp(hub: Hub): Promise<FastifyInstance> {
  const { store, agents, commands, feeder, alerts, bus, config, plants, lights, reports } = hub;
  const app = Fastify({ logger: false });
  await app.register(fastifyWebsocket);

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof ZodError) return reply.code(400).send({ error: 'invalid', issues: err.issues });
    if (err instanceof NotFound) return reply.code(404).send({ error: err.message });
    if (err instanceof BadReference) return reply.code(400).send({ error: err.message });
    if (err instanceof Refused)
      return reply.code(409).send({ error: err.message, ...(err.text && { text: err.text }) });
    if (err instanceof InUse) return reply.code(409).send({ error: err.message });
    if (err instanceof AgentOffline) return reply.code(503).send({ error: err.message });
    if (err instanceof CommandTimeout) return reply.code(504).send({ error: err.message });
    const sqlite =
      (err as { code?: string; errstr?: string; message?: string }).code === 'ERR_SQLITE_ERROR'
        ? (err as Error).message
        : '';
    if (/FOREIGN KEY constraint failed/i.test(sqlite))
      return reply.code(409).send({ error: 'still in use: remove what refers to it first' });
    if (/UNIQUE constraint failed: rooms\.agent_id/i.test(sqlite))
      return reply.code(409).send({ error: 'that agent already runs another room' });
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status >= 500) console.error(err);
    return reply.code(status).send({ error: (err as Error).message });
  });

  // ── who may talk to the hub ──────────────────────────────────────────────
  // Loopback plus `tailscale serve` keeps strangers out, but not a web page open in a browser on the tailnet:
  // refuse unknown Host names (DNS rebinding), foreign Origins (cross-site requests and sockets), and POST/PUT
  // without a JSON body (a plain cross-site form cannot send one without a preflight).
  const hostAllowed = (host: string | undefined): boolean => {
    if (!host) return false;
    let url: URL;
    try {
      url = new URL(`http://${host.toLowerCase()}`);
    } catch {
      return false;
    }
    const address = app.server.address();
    const port = String(typeof address === 'object' && address ? address.port : config.httpPort);
    const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
    if (loopback) return url.port === port;
    return config.allowedHosts.some((a) => a === url.host || a === url.hostname);
  };
  app.addHook('onRequest', async (req, reply) => {
    if (!hostAllowed(req.headers.host))
      return reply.code(403).send({ error: `unknown host ${req.headers.host}: add it to GROVER_ALLOWED_HOSTS` });
    const origin = req.headers.origin;
    if (origin !== undefined) {
      const allowed = (): boolean => {
        try {
          const url = new URL(origin);
          return config.allowedOrigins.includes(url.origin.toLowerCase()) || hostAllowed(url.host);
        } catch {
          return false;
        }
      };
      if (!allowed()) return reply.code(403).send({ error: `requests from ${origin} are not allowed` });
    }
    if (
      (req.method === 'POST' || req.method === 'PUT') &&
      !/^application\/json\b/i.test(req.headers['content-type'] ?? '')
    )
      return reply.code(415).send({ error: 'send JSON (content-type: application/json)' });
  });

  // ── which client is calling (B-031) ─────────────────────────────────────
  // Decided by the matched route, not the raw URL, so an encoded path cannot slip past it. The client build and the
  // not-found page need no token; `POST /api/session` checks the token it is given itself.
  const cookieToken = (req: FastifyRequest): string | null =>
    new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(req.headers.cookie ?? '')?.[1] ?? null;
  const bearer = (req: FastifyRequest): string | null =>
    /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1] ?? null;
  // Secure whenever the hub is published (`tailscale serve` gives the browser https); decided by the configuration,
  // not by the request's Host, which a caller chooses. Plain http stays only for local development.
  const secure = config.allowedHosts.length > 0 ? '; Secure' : '';
  const sessionCookie = (token: string): string =>
    `${COOKIE}=${token}; Path=/; Max-Age=${COOKIE_MAX_AGE}; HttpOnly; SameSite=Strict${secure}`;
  app.decorateRequest('apiClient', null);
  app.addHook('onRequest', async (req, reply) => {
    const route = req.routeOptions.url ?? '';
    if (!(route.startsWith('/api/') || route === '/mcp')) return;
    if (route === '/api/session' && req.method === 'POST') return;
    const token = bearer(req) ?? cookieToken(req);
    req.apiClient = token ? store.apiClient(token) : null;
    if (!req.apiClient)
      return reply.code(401).send({
        error: token
          ? 'this token is not known to the hub: run `npm run hub -- token <name>` on the hub for a new one'
          : 'a Grover token is needed: run `npm run hub -- token <name>` on the hub',
        reason: token ? 'wrong' : 'missing',
      });
    // A read-only client reads; over /mcp it is offered only the read tools (createMcpServer).
    if (req.apiClient.scope === 'read' && route !== '/mcp' && req.method !== 'GET' && req.method !== 'HEAD')
      return reply.code(403).send({ error: `the token of ${req.apiClient.name} is read-only` });
  });
  /** Pairs a browser: the token from the dashboard link becomes its cookie. */
  app.post('/api/session', async (req, reply) => {
    const { token } = SessionRequest.parse(req.body);
    const client = store.apiClient(token);
    if (!client) return reply.code(401).send({ error: 'this token is not known to the hub', reason: 'wrong' });
    return reply.header('set-cookie', sessionCookie(token)).send(client);
  });
  /** Who is calling; a browser's cookie is renewed for another 400 days. */
  app.get('/api/session', async (req, reply) => {
    const fromCookie = bearer(req) ? null : cookieToken(req);
    if (fromCookie) reply.header('set-cookie', sessionCookie(fromCookie));
    return req.apiClient;
  });

  // ── read ─────────────────────────────────────────────────────────────────
  app.get('/api/health', async () => ({
    ok: true,
    agents: agents.views().map((a) => ({ id: a.agentId, online: a.online })),
  }));
  app.get('/api/snapshot', async () => ({
    rooms: store.listRooms().map((room) => {
      const light = lights.plan(room);
      // Set to follow the calendar but nothing to follow: its own schedules run; say so.
      return {
        ...room,
        phase: feeder.phase(room),
        light,
        lightFallback: room.lightFrom === 'calendar' && light === null,
      };
    }),
    pots: store.listPots(),
    potPhases: Object.fromEntries(store.listPots().map((p) => [p.id, feeder.potPhase(p)])),
    probes: store.listProbes(),
    actuators: store.listActuators(),
    schedules: store.listSchedules(),
    calendars: store.listCalendars(),
    breeders: store.listBreeders(),
    strains: store.listStrains(),
    plants: store.listPlants(),
    agents: agents.views(),
    latest: store.latestReadings(),
    alerts: alerts.forClient(),
    nerv: hub.nerv.view(),
    timers: store.openTimers().map(({ id, actuatorId, roomId, onDuring, createdAt, dueAt }) => ({
      id,
      actuatorId,
      roomId,
      on: onDuring,
      setAt: createdAt,
      dueAt,
    })),
    feeds: store.feeds(Date.now() - 7 * 86_400_000),
    probeKinds: PROBE_KINDS,
  }));
  app.get<{ Params: { id: string }; Querystring: { since?: string; until?: string } }>(
    '/api/probes/:id/readings',
    async (req) => {
      store.getProbe(req.params.id);
      const since = Number(req.query.since ?? Date.now() - 86_400_000);
      const until = req.query.until ? Number(req.query.until) : undefined;
      return store.readings(req.params.id, since, until);
    },
  );
  app.get<{ Params: { id: string }; Querystring: { since?: string; until?: string } }>(
    '/api/probes/:id/stats',
    async (req) => {
      store.getProbe(req.params.id);
      const since = Number(req.query.since ?? Date.now() - 86_400_000);
      const until = req.query.until ? Number(req.query.until) : undefined;
      return store.readingStats(req.params.id, since, until);
    },
  );
  app.get<{ Querystring: { since?: string; actuatorId?: string } }>('/api/actuations', async (req) =>
    store.actuations(Number(req.query.since ?? Date.now() - 86_400_000), req.query.actuatorId),
  );
  app.get<{ Querystring: { since?: string } }>('/api/faults', async (req) =>
    store.faults(Number(req.query.since ?? Date.now() - 7 * 86_400_000)),
  );
  app.get('/api/alerts', async () => alerts.forClient());
  app.get<{ Querystring: { since?: string; potId?: string } }>('/api/feeds', async (req) =>
    store.feeds(Number(req.query.since ?? Date.now() - 7 * 86_400_000), req.query.potId),
  );
  app.get<{ Params: { id: string } }>('/api/pots/:id/feed', async (req) => feeder.preview(req.params.id));

  // ── commands ─────────────────────────────────────────────────────────────
  app.post<{ Params: { id: string } }>('/api/probes/:id/read', async (req) => commands.readProbe(req.params.id));
  app.post<{ Params: { id: string } }>('/api/probes/:id/read-raw', async (req) => commands.readRaw(req.params.id));
  app.post<{ Params: { id: string } }>('/api/actuators/:id/run', async (req) =>
    commands.run(req.params.id, RunRequest.parse(req.body), 'manual'),
  );
  app.post<{ Params: { id: string } }>('/api/actuators/:id/switch', async (req) => {
    const body = SwitchRequest.parse(req.body);
    return commands.switch(req.params.id, body.on, 'manual', body.durationMinutes);
  });
  app.delete<{ Params: { id: string } }>('/api/actuators/:id/timer', async (req) => ({
    cancelled: commands.cancelTimer(req.params.id, 'manual'),
  }));
  app.post<{ Params: { id: string } }>('/api/rooms/:id/stop', async (req) => commands.stopAll(req.params.id, 'manual'));
  // ── plant cycle (record changes, no hardware) ───────────────────────────
  // Plant changes can move a phase, and so the light: re-send configs after each.
  const thenPublish = <T>(value: T): T => {
    agents.publishAllConfigs();
    return value;
  };
  app.get<{ Params: { id: string }; Querystring: { range?: string } }>('/api/plants/:id/report', async (req) =>
    reports.report(req.params.id, PlantReportRange.parse(req.query.range)),
  );
  app.post<{ Params: { id: string } }>('/api/plants/:id/cuttings', async (req) =>
    thenPublish(plants.takeCuttings(req.params.id, CuttingsRequest.parse(req.body).count)),
  );
  app.post<{ Params: { id: string } }>('/api/plants/:id/bloom', async (req) =>
    thenPublish(plants.markBloom(req.params.id)),
  );
  app.post<{ Params: { id: string } }>('/api/plants/:id/flush', async (req) =>
    thenPublish(plants.markFlush(req.params.id)),
  );
  app.post<{ Params: { id: string } }>('/api/plants/:id/harvest', async (req) => {
    const body = HarvestRequest.parse(req.body);
    return thenPublish(plants.harvest(req.params.id, body.date, body.yieldGrams));
  });
  app.post<{ Params: { id: string } }>('/api/plants/:id/end', async (req) => {
    const body = EndPlantRequest.parse(req.body);
    return thenPublish(plants.end(req.params.id, body.date));
  });
  app.post<{ Params: { id: string } }>('/api/pots/:id/place', async (req) =>
    thenPublish(plants.place(req.params.id, PlaceRequest.parse(req.body).plantId)),
  );
  app.post<{ Params: { id: string } }>('/api/pots/:id/feed', async (req) => feeder.feed(req.params.id, 'manual'));
  app.put<{ Params: { id: string } }>('/api/rooms/:id/mode', async (req) => {
    commands.setMode(req.params.id, ModeRequest.parse(req.body).mode);
    return store.getRoom(req.params.id);
  });

  // ── setup (CRUD) ─────────────────────────────────────────────────────────
  const put = {
    rooms: (b: unknown) => store.putRoom(b),
    pots: (b: unknown) => store.putPot(b),
    probes: (b: unknown) => store.putProbe(b),
    actuators: (b: unknown) => store.putActuator(b),
    schedules: (b: unknown) => store.putSchedule(b),
    calendars: (b: unknown) => store.putCalendar(b),
    breeders: (b: unknown) => store.putBreeder(b),
    strains: (b: unknown) => store.putStrain(b),
    plants: (b: unknown) => store.putPlant(b),
  } satisfies Record<Entity, (b: unknown) => unknown>;
  for (const entity of Object.keys(put) as Entity[]) {
    app.put<{ Params: { id: string } }>(`/api/${entity}/:id`, async (req) => {
      const body = { ...(req.body as object), id: Id.parse(req.params.id) };
      const saved = store.tx(() => put[entity](body));
      agents.publishAllConfigs();
      return saved;
    });
    app.delete<{ Params: { id: string } }>(`/api/${entity}/:id`, async (req, reply: FastifyReply) => {
      if (!store.deleteEntity(entity, req.params.id)) throw new NotFound(`${entity} ${req.params.id}`);
      alerts.findLeftOver();
      agents.publishAllConfigs();
      return reply.code(204).send();
    });
  }
  /** Registers an agent (or rotates its token). The token is shown once; a connected agent must reconnect with it. */
  app.post<{ Params: { id: string } }>('/api/agents/:id/token', async (req) => {
    const token = store.issueAgentToken(Id.parse(req.params.id));
    agents.disconnect(req.params.id);
    return { agentId: req.params.id, token };
  });
  app.delete<{ Params: { id: string } }>('/api/agents/:id', async (req, reply: FastifyReply) => {
    await agents.letGo(req.params.id);
    if (!store.deleteAgent(req.params.id)) throw new NotFound(`agent ${req.params.id}`);
    alerts.findLeftOver();
    agents.disconnect(req.params.id);
    agents.publishAllConfigs();
    return reply.code(204).send();
  });
  /** Dismisses the warning that an agent that lost its tent may still be running; its successor may then start. */
  app.delete<{ Params: { id: string } }>('/api/agents/:id/warning', async (req, reply: FastifyReply) => {
    if (!agents.dismissReleased(req.params.id)) throw new NotFound(`warning about agent ${req.params.id}`);
    return reply.code(204).send();
  });
  /** Dismisses the alert of an output that may still be on, once it and its agent are both deleted (B-054). */
  app.delete<{ Params: { id: string } }>('/api/actuators/:id/warning', async (req, reply: FastifyReply) => {
    if (!alerts.dismissStuck(req.params.id)) throw new NotFound(`warning to dismiss about actuator ${req.params.id}`);
    return reply.code(204).send();
  });

  // ── Web Push (F-008-T07) ─────────────────────────────────────────────────
  app.get('/api/push/key', async () => ({ publicKey: hub.push.publicKey() }));
  /** Subscribes a device to the hub's notices; again with the same endpoint, its language and words are replaced. */
  app.post('/api/push/subscriptions', async (req, reply: FastifyReply) => {
    const sub = PushSubscribeRequest.parse(req.body);
    if (hub.push.publicKey() === null)
      return reply
        .code(409)
        .send({ error: 'web push is off: set GROVER_PUSH_SUBJECT or GROVER_ALLOWED_HOSTS on the hub' });
    if (!knownPushService(sub.endpoint))
      return reply.code(400).send({ error: 'the endpoint is not a known push service' });
    store.putPushSubscription(sub, Date.now());
    return reply.code(204).send();
  });

  // ── live ─────────────────────────────────────────────────────────────────
  app.get('/api/live', { websocket: true }, (socket) => {
    const off = bus.on((ev) => socket.send(JSON.stringify(ev)));
    socket.on('close', off);
  });

  // ── MCP ──────────────────────────────────────────────────────────────────
  app.all('/mcp', async (req, reply) => {
    const server = createMcpServer(hub, req.apiClient!.scope);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    reply.raw.on('close', () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    reply.hijack();
    await transport.handleRequest(req.raw, reply.raw, req.body);
  });

  // ── client ───────────────────────────────────────────────────────────────
  if (existsSync(config.clientDir)) {
    await app.register(fastifyStatic, { root: config.clientDir, wildcard: false });
    // App routes get the page; a missing file (a name with an extension, e.g. a script of a newer build than the
    // hub has indexed) is a 404, so the installed app's worker never keeps the page as a script (F-019).
    app.setNotFoundHandler((req, reply) => {
      const path = req.url.split('?')[0]!;
      return path.startsWith('/api/') || /\.[a-z0-9]+$/i.test(path)
        ? reply.code(404).send({ error: 'not found' })
        : reply.sendFile('index.html');
    });
  }

  return app;
}
