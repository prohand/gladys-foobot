// -----------------------------------------------------------------------------
// Foobot cloud API client (https://api.foobot.io, v2).
//
// Foobot has no local API: the monitor uploads its readings to the Foobot
// cloud every 5 minutes, and the integration reads the last one back. Two
// calls are used, the same as the Home Assistant integration:
//   - GET /owner/{email}/device/                       → the account's devices
//   - GET /device/{uuid}/datapoint/0/last/0/            → the last reading
// Every call carries the API key in the `X-API-KEY-TOKEN` header. A key is
// allowed 200 calls a day: Foobot reports what is left in the
// `X-API-KEY-LIMIT-REMAINING` response header.
//
// Never log the API key.
// -----------------------------------------------------------------------------

export const FOOBOT_API_URL = 'https://api.foobot.io/v2';

const REQUEST_TIMEOUT_MS = 15_000;

export const FOOBOT_ERRORS = {
  AUTH: 'auth',
  QUOTA: 'quota',
  NOT_FOUND: 'not_found',
  UNREACHABLE: 'unreachable',
};

export class FoobotError extends Error {
  /**
   * @param {string} kind one of FOOBOT_ERRORS
   * @param {string} message
   * @param {number} [status] HTTP status, when Foobot answered
   */
  constructor(kind, message, status) {
    super(message);
    this.name = 'FoobotError';
    this.kind = kind;
    this.status = status;
  }
}

function errorForStatus(status) {
  if (status === 401 || status === 403) {
    return new FoobotError(
      FOOBOT_ERRORS.AUTH,
      `Foobot refused the credentials (${status})`,
      status,
    );
  }
  if (status === 429) {
    return new FoobotError(FOOBOT_ERRORS.QUOTA, 'Foobot API quota reached (429)', status);
  }
  if (status === 404) {
    return new FoobotError(FOOBOT_ERRORS.NOT_FOUND, 'Unknown Foobot device or account', status);
  }
  return new FoobotError(FOOBOT_ERRORS.UNREACHABLE, `Foobot answered HTTP ${status}`, status);
}

const round = (value, digits) => {
  if (!Number.isFinite(value)) {
    return null;
  }
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

/**
 * Turn a Foobot datapoint answer into a measurement, or null when the device
 * has no reading yet.
 *
 * The answer lists the sensor names and units next to each row, e.g.
 *   { sensors: ['time', 'pm', 'tmp', 'hum', 'co2', 'voc', 'allpollu'],
 *     units:   ['s', 'ugm3', 'C', 'pc', 'ppm', 'ppb', '%'],
 *     datapoints: [[1733695200, 8.2, 21.4, 45.1, 612, 180, 14.3]] }
 * Columns are read by name, never by position. The temperature follows the
 * unit chosen in the Foobot account ('C' or 'F'): it is converted to Celsius.
 */
export function parseDatapoint(body) {
  const sensors = Array.isArray(body?.sensors) ? body.sensors : [];
  const units = Array.isArray(body?.units) ? body.units : [];
  const rows = Array.isArray(body?.datapoints) ? body.datapoints : [];
  const row = rows.at(-1);
  if (!Array.isArray(row)) {
    return null;
  }
  const read = (name) => {
    const position = sensors.indexOf(name);
    const value = position === -1 ? undefined : Number(row[position]);
    return Number.isFinite(value) ? value : null;
  };
  let temperature = read('tmp');
  if (temperature !== null && String(units[sensors.indexOf('tmp')]).toUpperCase() === 'F') {
    temperature = ((temperature - 32) * 5) / 9;
  }
  const seconds = read('time') ?? Number(body.end);
  return {
    time: Number.isFinite(seconds) ? new Date(seconds * 1000) : null,
    pm25: round(read('pm'), 1),
    temperature: round(temperature, 1),
    humidity: round(read('hum'), 1),
    co2: round(read('co2'), 0),
    voc: round(read('voc'), 0),
    index: round(read('allpollu'), 1),
  };
}

/**
 * Create a client for one Foobot account.
 * @param {{ apiKey: string, username: string, fetch?: typeof fetch }} options
 */
export function createFoobotClient({ apiKey, username, fetch: fetchImpl }) {
  let remainingCalls = null;

  async function request(path) {
    // Resolved at call time, so the tests can mock the global fetch.
    const doFetch = fetchImpl ?? globalThis.fetch;
    let response;
    try {
      response = await doFetch(`${FOOBOT_API_URL}${path}`, {
        headers: {
          Accept: 'application/json;charset=UTF-8',
          'X-API-KEY-TOKEN': apiKey,
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new FoobotError(FOOBOT_ERRORS.UNREACHABLE, `Foobot cloud unreachable: ${err.message}`);
    }
    const remaining = response.headers?.get?.('x-api-key-limit-remaining');
    if (remaining != null && remaining !== '' && Number.isFinite(Number(remaining))) {
      remainingCalls = Number(remaining);
    }
    if (!response.ok) {
      throw errorForStatus(response.status);
    }
    try {
      return await response.json();
    } catch {
      throw new FoobotError(FOOBOT_ERRORS.UNREACHABLE, 'Foobot sent an unreadable answer');
    }
  }

  return {
    /** Calls left today for this API key, as last reported by Foobot (null: unknown). */
    get remainingCalls() {
      return remainingCalls;
    },

    /** The devices of the account: `[{ uuid, name, mac }]`. */
    async listDevices() {
      const list = await request(`/owner/${encodeURIComponent(username)}/device/`);
      if (!Array.isArray(list)) {
        return [];
      }
      return list
        .filter((device) => device && device.uuid)
        .map((device) => ({
          uuid: String(device.uuid),
          name: device.name ? String(device.name) : `Foobot ${device.uuid}`,
          mac: device.mac ? String(device.mac) : null,
        }));
    },

    /** The last reading of a device (see parseDatapoint), or null without one. */
    async getLatest(uuid) {
      const body = await request(`/device/${encodeURIComponent(uuid)}/datapoint/0/last/0/`);
      return parseDatapoint(body);
    },
  };
}
