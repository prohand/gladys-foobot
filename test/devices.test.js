import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, createPoller } from '../src/devices/index.js';
import {
  FEATURES,
  FEATURE_SPECS,
  deviceIds,
  statesOf,
  uuidFromExternalId,
} from '../src/devices/foobot.js';
import { UUID, UUID_2 } from './helpers.js';

const gladys = createFakeGladys();
const foobots = [
  { uuid: UUID, name: 'Living room' },
  { uuid: UUID_2, name: 'Bedroom' },
];

test('Gladys accepts the discovery payload', async () => {
  // The SDK fake checks the payload like the host API does: external_id
  // prefix, known category/type/unit, poll_frequency, feature columns.
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, foobots));
  assert.equal(fresh.fake.discoveredDevices.length, 2);
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of buildDiscoveredDevices(gladys, foobots)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name ?? feature.external_id}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min must be a finite number`);
      assert.ok(Number.isFinite(feature.max), `${where}: max must be a finite number`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(feature.read_only, true, `${where}: a sensor is read-only`);
      assert.equal(feature.has_feedback, false, `${where}: has_feedback`);
    }
  }
});

test('a Foobot has the six sensors of the monitor', () => {
  const [device] = buildDiscoveredDevices(gladys, foobots);
  assert.equal(device.name, 'Living room');
  assert.deepEqual(
    device.features.map((feature) => feature.external_id).sort(),
    Object.values(FEATURES)
      .map((key) => deviceIds(gladys, UUID).feature(key))
      .sort(),
  );
});

test('a Foobot is polled every minute, paced by the poller', () => {
  for (const device of buildDiscoveredDevices(gladys, foobots)) {
    assert.equal(device.should_poll, true);
    assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  }
});

test('external ids are built from the Foobot uuid and stay stable', () => {
  assert.equal(deviceIds(gladys, UUID).device, `ext:test-integration:foobot:${UUID}`);
  assert.equal(deviceIds(gladys, UUID).feature('co2'), `ext:test-integration:foobot:${UUID}:co2`);
});

test('uuidFromExternalId reads the uuid back, and only from a device id', () => {
  assert.equal(uuidFromExternalId(gladys, deviceIds(gladys, UUID).device), UUID);
  assert.equal(uuidFromExternalId(gladys, deviceIds(gladys, UUID).feature('co2')), null);
  assert.equal(uuidFromExternalId(gladys, 'ext:other:foobot:ABC'), null);
  assert.equal(uuidFromExternalId(gladys, undefined), null);
});

test('statesOf maps a measurement to its features and skips missing values', () => {
  const states = statesOf(gladys, UUID, { pm25: 8.2, co2: 612, voc: null, index: 14.3 });
  const ids = deviceIds(gladys, UUID);
  assert.deepEqual(states, [
    { device_feature_external_id: ids.feature(FEATURES.INDEX), state: 14.3 },
    { device_feature_external_id: ids.feature(FEATURES.PM25), state: 8.2 },
    { device_feature_external_id: ids.feature(FEATURES.CO2), state: 612 },
  ]);
  assert.deepEqual(statesOf(gladys, UUID, null), []);
});

test('feature keys are unique', () => {
  const keys = FEATURE_SPECS.map((spec) => spec.key);
  assert.equal(new Set(keys).size, keys.length);
});

test('the poller reads at the interval of the config, a failure included', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const pace = createPoller();
  let reads = 0;
  const read = async () => {
    reads += 1;
  };
  assert.equal(await pace('a', 600, read), true, 'the first poll reads');
  for (let minute = 1; minute < 10; minute += 1) {
    t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
    assert.equal(await pace('a', 600, read), false, `skipped at ${minute} min`);
  }
  // Gladys' tick may land a little early: the read is still due.
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES - 50);
  assert.equal(await pace('a', 600, read), true, 'read again at 10 min');
  assert.equal(reads, 2);

  // A failed read is not retried at the next minute (API quota).
  t.mock.timers.tick(600_000);
  await assert.rejects(
    pace('a', 600, async () => {
      throw new Error('down');
    }),
    /down/,
  );
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(await pace('a', 600, read), false);
});

test('the poller paces each device on its own', async () => {
  const pace = createPoller();
  const read = async () => {};
  assert.equal(await pace('a', 600, read), true);
  assert.equal(await pace('b', 600, read), true);
  assert.equal(await pace('a', 600, read), false);
});
