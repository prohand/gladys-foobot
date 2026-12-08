// Test helpers: a fake Foobot cloud, so no test touches the network.

export const API_KEY = 'test-api-key';
export const USERNAME = 'me@example.com';
export const UUID = '24004E16AD4142A0';
export const UUID_2 = '2B0A4B1A7E6F4C11';

export const CONFIG = { api_key: API_KEY, username: USERNAME, poll_frequency: 600 };

/** A Foobot datapoint answer, `minutesAgo` old. */
export function datapoint(values = {}, { minutesAgo = 2, fahrenheit = false } = {}) {
  const v = {
    pm: 8.24,
    tmp: 21.43,
    hum: 45.08,
    co2: 612.4,
    voc: 180.2,
    allpollu: 14.34,
    ...values,
  };
  return {
    uuid: UUID,
    start: 0,
    end: 0,
    sensors: ['time', 'pm', 'tmp', 'hum', 'co2', 'voc', 'allpollu'],
    units: ['s', 'ugm3', fahrenheit ? 'F' : 'C', 'pc', 'ppm', 'ppb', '%'],
    datapoints: [
      [
        Math.floor((Date.now() - minutesAgo * 60_000) / 1000),
        v.pm,
        v.tmp,
        v.hum,
        v.co2,
        v.voc,
        v.allpollu,
      ],
    ],
  };
}

/**
 * A fake Foobot cloud: a `fetch` replacement answering the two endpoints.
 * `cloud.devices` and `cloud.readings[uuid]` (a datapoint body, or a function
 * returning one) are editable; `cloud.status` forces an HTTP error.
 */
export function createFakeCloud() {
  const cloud = {
    devices: [{ uuid: UUID, userId: 1, mac: '004D0D0E1F2A', name: 'Living room' }],
    readings: { [UUID]: datapoint() },
    status: 200,
    remaining: 180,
    calls: [],
    fail: null,
    async fetch(url, options = {}) {
      cloud.calls.push({ url, headers: options.headers });
      if (cloud.fail) {
        throw cloud.fail;
      }
      const headers = new Headers({ 'X-API-KEY-LIMIT-REMAINING': String(cloud.remaining) });
      if (cloud.status !== 200) {
        return { ok: false, status: cloud.status, headers, json: async () => ({}) };
      }
      const path = new URL(url).pathname;
      let body = null;
      if (/\/owner\/[^/]+\/device\/$/.test(path)) {
        body = cloud.devices;
      } else {
        const uuid = path.match(/\/device\/([^/]+)\/datapoint\//)?.[1];
        const reading = cloud.readings[uuid];
        if (reading === undefined) {
          return { ok: false, status: 404, headers, json: async () => ({}) };
        }
        body = typeof reading === 'function' ? reading() : reading;
      }
      return { ok: true, status: 200, headers, json: async () => body };
    },
  };
  cloud.fetch = cloud.fetch.bind(cloud);
  return cloud;
}
