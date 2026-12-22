import { dirname } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { DEFAULT_CALENDAR } from '@grover/contracts';
import { AgentLink } from './agents.ts';
import { Commands } from './commands.ts';
import type { HubConfig } from './config.ts';
import { openDb } from './db.ts';
import { BackupSchedule } from './backup-schedule.ts';
import { Bus } from './events.ts';
import { Alerts } from './alerts.ts';
import { Feeder } from './feeder.ts';
import { Lights } from './lights.ts';
import { NervWatch } from './nerv-watch.ts';
import { PlantCycle } from './plant-cycle.ts';
import { PlantReports } from './plant-report.ts';
import { createHttp } from './http.ts';
import { Push, pushSubject, vapidKeys } from './push.ts';
import { startRetention } from './retention.ts';
import { Store } from './store.ts';
import { Timers } from './timers.ts';

export interface Hub {
  config: HubConfig;
  store: Store;
  bus: Bus;
  agents: AgentLink;
  commands: Commands;
  alerts: Alerts;
  feeder: Feeder;
  plants: PlantCycle;
  lights: Lights;
  reports: PlantReports;
  timers: Timers;
  nerv: NervWatch;
  push: Push;
}

export interface RunningHub extends Hub {
  http: FastifyInstance;
  httpPort: number;
  mqttPort: number;
  close(): Promise<void>;
}

export async function startHub(config: HubConfig): Promise<RunningHub> {
  const store = new Store(openDb(config.dbPath));
  if (store.listCalendars().length === 0) store.putCalendar(DEFAULT_CALENDAR);
  const stopRetention = startRetention(store);
  const bus = new Bus();
  const agents = new AgentLink(store, bus, { timezone: config.timezone, commandTimeoutMs: config.commandTimeoutMs });
  const commands = new Commands(store, agents, bus);
  const alerts = new Alerts(store, bus);
  alerts.watch(agents);
  const feeder = new Feeder(store, bus, agents, alerts, {
    mixMs: 10 * 60_000,
    freshMs: 60 * 60_000,
    timezone: config.timezone,
  });
  const plants = new PlantCycle(store, config.timezone);
  const lights = new Lights(store, feeder);
  agents.setConfigAdjuster((c) => lights.apply(c));
  const reports = new PlantReports(store, config.timezone);
  // A revert follows the schedules the agent runs on, calendar lights included.
  const timers = new Timers(store, commands, alerts, {
    timezone: config.timezone,
    schedules: (roomId) => {
      const agentId = store.getRoom(roomId).agentId;
      return (agentId && agents.buildConfig(agentId)?.schedules) || store.roomSchedules(roomId);
    },
  });
  timers.start();
  const nerv = new NervWatch(store, bus, alerts, { timezone: config.timezone });
  nerv.start();
  const push = new Push(store, bus, {
    keys: vapidKeys(config.dbPath === ':memory:' ? null : dirname(config.dbPath)),
    subject: pushSubject(config.pushSubject),
    timezone: config.timezone,
  });
  // An in-memory database has no file to copy (tests).
  const backups = new BackupSchedule(alerts, {
    dbPath: config.dbPath,
    dir: config.backupDir,
    keep: config.backupKeep,
    timezone: config.timezone,
  });
  if (config.dbPath !== ':memory:') backups.start();
  const hub: Hub = {
    config,
    store,
    bus,
    agents,
    commands,
    alerts,
    feeder,
    plants,
    lights,
    reports,
    timers,
    nerv,
    push,
  };

  const mqttPort = await agents.listen(config.mqttHost, config.mqttPort);
  const http = await createHttp(hub);
  await http.listen({ host: config.httpHost, port: config.httpPort });
  const address = http.server.address();
  const httpPort = typeof address === 'object' && address ? address.port : config.httpPort;
  // Phases move with the days: re-send configs now and then, so a light following the calendar changes on its
  // own. Agents ignore a config whose content is unchanged.
  const refresh = setInterval(() => agents.publishAllConfigs(), 10 * 60_000);
  refresh.unref();

  return {
    ...hub,
    http,
    httpPort,
    mqttPort,
    async close() {
      clearInterval(refresh);
      timers.stop();
      backups.stop();
      nerv.stop();
      await push.stop();
      stopRetention();
      feeder.stop();
      alerts.stop();
      await http.close();
      await agents.close();
      store.db.close();
    },
  };
}
