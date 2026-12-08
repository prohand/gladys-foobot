// -----------------------------------------------------------------------------
// Device helpers: discovery payload and poll pacing.
//
// The integration has a single device type, the Foobot monitor
// (./foobot.js); its devices are the ones the Foobot cloud lists for the
// account, so the catalog is built at runtime.
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { buildDevice } from './foobot.js';

/**
 * Discovery payload: one device per Foobot of the account.
 * @param {{ uuid: string, name: string }[]} foobots
 */
export function buildDiscoveredDevices(gladys, foobots) {
  return foobots.map((foobot) => buildDevice(gladys, foobot));
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 600 s interval does not slip to 660 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the poll pacer. Gladys polls a device once a minute; the slower
 * interval of the config is applied here by skipping the polls in between,
 * so the user can change it at any time without re-creating the devices.
 *
 * `pace(key, intervalSeconds, read)` runs `read` when it is due and resolves
 * `true`, or resolves `false` when the poll is skipped. A failed read counts
 * as an attempt: it is retried at the next interval, not at the next minute,
 * so a failing account never burns the daily API quota.
 */
export function createPoller() {
  const lastAttempts = new Map();
  return async function pace(key, intervalSeconds, read) {
    const now = Date.now();
    const lastAttempt = lastAttempts.get(key);
    if (
      lastAttempt !== undefined &&
      now - lastAttempt < intervalSeconds * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    lastAttempts.set(key, now);
    await read();
    return true;
  };
}
