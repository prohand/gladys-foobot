// -----------------------------------------------------------------------------
// Foobot service: the account state shared by the poller, the actions, the
// scene actions and the widget.
//
//   - the Foobot cloud client, rebuilt on every configuration change;
//   - the devices of the account;
//   - the last reading of each device (for the widget and the scene action);
//   - the scene triggers: fired from the PERIODIC reads only, on a
//     transition (air quality level change, device offline / back online).
//
// Quota: a Foobot API key is allowed 200 calls a day. A refused key stops the
// reads until the configuration changes, and a reached quota pauses them for
// an hour, so a failing account never spins on the API.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { createFoobotClient, FoobotError, FOOBOT_ERRORS } from './foobot.js';
import { isConfigured, normalizeConfig } from './config.js';
import { levelOf } from './airQuality.js';
import { deviceIds, statesOf, uuidFromExternalId } from './devices/foobot.js';
import { MESSAGES } from './i18n.js';

const logger = createLogger({ name: 'foobot' });

// Scene trigger keys, as declared in the manifest `scene_triggers` field.
// Keys are forever: scenes store them.
export const SCENE_TRIGGERS = {
  AIR_QUALITY_CHANGED: 'air_quality_changed',
  DEVICE_OFFLINE: 'device_offline',
  DEVICE_ONLINE: 'device_online',
};

// A Foobot uploads a reading every 5 minutes: a last reading older than
// half an hour means the monitor is unplugged or lost its Wi-Fi.
export const OFFLINE_AFTER_MS = 30 * 60 * 1000;

// Pause after a 429 (daily quota reached).
export const QUOTA_PAUSE_MS = 60 * 60 * 1000;

// An unchanged reading is re-sent once this old, so a stable value stays
// recently dated in Gladys.
const STATE_HEARTBEAT_MS = 30 * 60 * 1000;

/** Multi-language message explaining a Foobot error. */
export function messageOf(err) {
  switch (err?.kind) {
    case FOOBOT_ERRORS.AUTH:
      return MESSAGES.AUTH;
    case FOOBOT_ERRORS.QUOTA:
      return MESSAGES.QUOTA;
    case FOOBOT_ERRORS.NOT_FOUND:
      return MESSAGES.NOT_FOUND;
    default:
      return MESSAGES.UNREACHABLE;
  }
}

export class FoobotService {
  /**
   * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
   * @param {{ fetch?: typeof fetch }} [options]
   */
  constructor(gladys, { fetch } = {}) {
    this.gladys = gladys;
    this.fetch = fetch;
    this.configure(normalizeConfig());
  }

  /** Apply a (normalized) configuration: new client, reads resumed. */
  configure(config) {
    this.config = config;
    this.client = isConfigured(config)
      ? createFoobotClient({ apiKey: config.api_key, username: config.username, fetch: this.fetch })
      : null;
    this.pausedUntil = 0;
    this.lastError = null;
    this.devices = new Map();
    // Snapshots are kept: the same devices usually come back.
    this.snapshots ??= new Map();
    this.observed ??= new Map();
  }

  get configured() {
    return this.client !== null;
  }

  /** True while the reads are stopped (refused key, quota reached). */
  get paused() {
    return Date.now() < this.pausedUntil;
  }

  /** Calls left today for the API key, as last reported by Foobot. */
  get remainingCalls() {
    return this.client?.remainingCalls ?? null;
  }

  /** Fetch the devices of the account from the Foobot cloud. */
  async refreshDevices() {
    const foobots = await this.call((client) => client.listDevices());
    this.devices = new Map(foobots.map((foobot) => [foobot.uuid, foobot]));
    logger.info(`${foobots.length} Foobot device(s) on the account`);
    return foobots;
  }

  /**
   * The devices known to the integration: the ones the cloud listed, plus the
   * ones the user created in Gladys (still readable when the device list could
   * not be fetched). `[{ uuid, name, externalId }]`, in listing order.
   */
  knownDevices() {
    const known = new Map();
    for (const foobot of this.devices.values()) {
      known.set(foobot.uuid, foobot.name);
    }
    for (const device of this.gladys.devices ?? []) {
      const uuid = uuidFromExternalId(this.gladys, device.external_id);
      if (uuid && !known.has(uuid)) {
        known.set(uuid, device.name ?? `Foobot ${uuid}`);
      }
    }
    return [...known].map(([uuid, name]) => ({
      uuid,
      name,
      externalId: deviceIds(this.gladys, uuid).device,
    }));
  }

  /** Last snapshot of a device (`{ measurement, online, level, readAt }`), or undefined. */
  snapshot(uuid) {
    return this.snapshots.get(uuid);
  }

  /**
   * Read the last measurement of a device and publish it.
   *
   * `emitEvents` is true for the periodic reads only: a read requested by a
   * scene action never fires a scene event (a scene bound to it would loop),
   * and it leaves the transition tracking alone, so the next periodic read
   * still reports a change it revealed.
   */
  async readDevice(uuid, { emitEvents = false } = {}) {
    const measurement = await this.call((client) => client.getLatest(uuid));
    const age = measurement?.time ? Date.now() - measurement.time.getTime() : Infinity;
    const online = age <= OFFLINE_AFTER_MS;
    const level = online ? levelOf(measurement?.index) : null;

    const states = statesOf(this.gladys, uuid, measurement);
    if (states.length > 0) {
      await this.gladys.publishChangedStates(states, { heartbeat: STATE_HEARTBEAT_MS });
    }
    const snapshot = { measurement, online, level, readAt: new Date() };
    this.snapshots.set(uuid, snapshot);
    if (emitEvents) {
      await this.publishTransitions(uuid, snapshot);
    }
    return snapshot;
  }

  // Compare with the previous periodic read and fire one event per
  // transition. The first read after a start only sets the baseline.
  async publishTransitions(uuid, { measurement, online, level }) {
    const previous = this.observed.get(uuid);
    // While offline the reading is stale: keep the last level seen online.
    this.observed.set(uuid, { online, level: online ? level : (previous?.level ?? null) });
    if (!previous) {
      return;
    }
    const device = deviceIds(this.gladys, uuid).device;
    const lastSeen = measurement?.time ? measurement.time.toISOString() : null;
    if (previous.online && !online) {
      await this.gladys.publishSceneEvent(SCENE_TRIGGERS.DEVICE_OFFLINE, {
        device,
        last_seen: lastSeen,
      });
      return;
    }
    if (!previous.online && online) {
      await this.gladys.publishSceneEvent(SCENE_TRIGGERS.DEVICE_ONLINE, {
        device,
        last_seen: lastSeen,
      });
    }
    if (online && level && previous.level && level !== previous.level) {
      await this.gladys.publishSceneEvent(SCENE_TRIGGERS.AIR_QUALITY_CHANGED, {
        device,
        level,
        previous_level: previous.level,
        index: measurement.index,
        pm25: measurement.pm25,
        co2: measurement.co2,
        voc: measurement.voc,
      });
    }
  }

  // Run a cloud call, keeping the pause and the connection status in sync.
  async call(operation) {
    if (!this.client) {
      throw new FoobotError(FOOBOT_ERRORS.AUTH, 'The Foobot API key or email is missing');
    }
    if (this.paused) {
      throw this.lastError;
    }
    try {
      const result = await operation(this.client);
      if (this.lastError) {
        this.lastError = null;
        await this.gladys.setConnectionStatus(true);
      }
      return result;
    } catch (err) {
      await this.fail(err);
      throw err;
    }
  }

  async fail(err) {
    if (err.kind === FOOBOT_ERRORS.AUTH) {
      // Nothing will change until the user fixes the configuration.
      this.pausedUntil = Infinity;
    } else if (err.kind === FOOBOT_ERRORS.QUOTA) {
      this.pausedUntil = Date.now() + QUOTA_PAUSE_MS;
    }
    this.lastError = err;
    logger.warn(`Foobot call failed: ${err.message}`);
    await this.gladys.setConnectionStatus(false, messageOf(err)).catch(() => {});
  }
}
