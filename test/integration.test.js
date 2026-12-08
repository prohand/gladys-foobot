// The whole integration against the SDK's fake Gladys and a fake Foobot cloud.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerIntegration } from '../src/integration.js';
import { deviceIds } from '../src/devices/foobot.js';
import { SCENE_TRIGGERS, OFFLINE_AFTER_MS } from '../src/service.js';
import { MESSAGES } from '../src/i18n.js';
import { CONFIG, UUID, createFakeCloud, datapoint } from './helpers.js';

const TEN_MINUTES = 10 * 60 * 1000;

async function start({ config = CONFIG, cloud = createFakeCloud(), created = true } = {}) {
  const gladys = createFakeGladys({ config });
  const service = registerIntegration(gladys, { fetch: cloud.fetch });
  await gladys.connect();
  const [device] = gladys.fake.discoveredDevices;
  if (created && device) {
    // The user clicked "Add" in the Discovery tab.
    await gladys.fake.deviceCreated(device);
  }
  return { gladys, service, cloud, device };
}

test('on connection, the Foobot devices of the account are published', async () => {
  const { gladys, device } = await start();
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  assert.equal(device.name, 'Living room');
  assert.equal(device.external_id, deviceIds(gladys, UUID).device);
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('without credentials, the status asks for them and the cloud is not called', async () => {
  const cloud = createFakeCloud();
  const { gladys } = await start({ config: {}, cloud });
  assert.equal(cloud.calls.length, 0);
  assert.equal(gladys.fake.discoveredDevices.length, 0);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.deepEqual(gladys.fake.connectionStatus.message, MESSAGES.NOT_CONFIGURED);
});

test('a poll publishes the six readings of the Foobot', async () => {
  const { gladys, device } = await start();
  assert.deepEqual(await gladys.fake.poll(device), { success: true });
  const ids = deviceIds(gladys, UUID);
  assert.equal(gladys.fake.lastState(ids.feature('pm25')), 8.2);
  assert.equal(gladys.fake.lastState(ids.feature('co2')), 612);
  assert.equal(gladys.fake.lastState(ids.feature('voc')), 180);
  assert.equal(gladys.fake.lastState(ids.feature('temperature')), 21.4);
  assert.equal(gladys.fake.lastState(ids.feature('humidity')), 45.1);
  assert.equal(gladys.fake.lastState(ids.feature('index')), 14.3);
  assert.ok(gladys.fake.widgetRefreshes.includes('air_quality'), 'the widget is nudged');
});

test('polls follow the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { gladys, device, cloud } = await start();
  const before = cloud.calls.length;
  await gladys.fake.poll(device);
  t.mock.timers.tick(60_000);
  await gladys.fake.poll(device);
  assert.equal(cloud.calls.length - before, 1, 'one call per interval');
  t.mock.timers.tick(TEN_MINUTES);
  await gladys.fake.poll(device);
  assert.equal(cloud.calls.length - before, 2);
});

test('the first reading sets the baseline, a level change fires air_quality_changed', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { gladys, device, cloud } = await start();
  await gladys.fake.poll(device);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'no event on the first reading');

  cloud.readings[UUID] = () => datapoint({ allpollu: 72.5, co2: 1450 });
  t.mock.timers.tick(TEN_MINUTES);
  await gladys.fake.poll(device);
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, SCENE_TRIGGERS.AIR_QUALITY_CHANGED);
  assert.deepEqual(event.data, {
    device: device.external_id,
    level: 'moderate',
    previous_level: 'good',
    index: 72.5,
    pm25: 8.2,
    co2: 1450,
    voc: 180,
  });

  // Same level: no new event.
  cloud.readings[UUID] = () => datapoint({ allpollu: 80 });
  t.mock.timers.tick(TEN_MINUTES);
  await gladys.fake.poll(device);
  assert.equal(gladys.fake.sceneEvents.length, 1);
});

test('a stale reading fires device_offline once, a fresh one device_online', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { gladys, device, cloud } = await start();
  await gladys.fake.poll(device);

  const stale = Math.ceil(OFFLINE_AFTER_MS / 60_000) + 5;
  cloud.readings[UUID] = () => datapoint({ allpollu: 150 }, { minutesAgo: stale });
  t.mock.timers.tick(TEN_MINUTES);
  await gladys.fake.poll(device);
  t.mock.timers.tick(TEN_MINUTES);
  await gladys.fake.poll(device);
  assert.deepEqual(
    gladys.fake.sceneEvents.map((event) => event.key),
    [SCENE_TRIGGERS.DEVICE_OFFLINE],
    'one event per transition, no level change from a stale reading',
  );
  assert.equal(gladys.fake.sceneEvents[0].data.device, device.external_id);
  assert.match(gladys.fake.sceneEvents[0].data.last_seen, /^\d{4}-\d{2}-\d{2}T/);

  cloud.readings[UUID] = () => datapoint();
  t.mock.timers.tick(TEN_MINUTES);
  await gladys.fake.poll(device);
  assert.deepEqual(
    gladys.fake.sceneEvents.map((event) => event.key),
    [SCENE_TRIGGERS.DEVICE_OFFLINE, SCENE_TRIGGERS.DEVICE_ONLINE],
    'back online at the same level: no level event',
  );
});

test('scene event data only carries keys the trigger declares', async (t) => {
  const { readFile } = await import('node:fs/promises');
  const manifest = JSON.parse(
    await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
  );
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { gladys, device, cloud } = await start();
  await gladys.fake.poll(device);
  cloud.readings[UUID] = () => datapoint({ allpollu: 120 }, { minutesAgo: 1 });
  t.mock.timers.tick(TEN_MINUTES);
  await gladys.fake.poll(device);
  cloud.readings[UUID] = () => datapoint({}, { minutesAgo: 60 });
  t.mock.timers.tick(TEN_MINUTES);
  await gladys.fake.poll(device);
  assert.equal(gladys.fake.sceneEvents.length, 2);
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((entry) => entry.key === key);
    const declared = [...trigger.fields, ...trigger.variables].map((entry) => entry.key);
    for (const dataKey of Object.keys(data)) {
      assert.ok(declared.includes(dataKey), `${key}: "${dataKey}" is not declared`);
    }
  }
});

test('a refused API key stops the reads until the configuration changes', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { gladys, device, cloud } = await start();
  cloud.status = 401;
  await gladys.fake.poll(device);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.deepEqual(gladys.fake.connectionStatus.message, MESSAGES.AUTH);

  const calls = cloud.calls.length;
  t.mock.timers.tick(TEN_MINUTES * 3);
  await gladys.fake.poll(device);
  assert.equal(cloud.calls.length, calls, 'no call with a refused key');

  // The user fixes the key: everything resumes.
  cloud.status = 200;
  await gladys.fake.configUpdated({ ...CONFIG, api_key: 'new-key' });
  assert.equal(gladys.fake.connectionStatus.connected, true);
  t.mock.timers.tick(TEN_MINUTES);
  await gladys.fake.poll(device);
  assert.equal(cloud.calls.at(-1).headers['X-API-KEY-TOKEN'], 'new-key');
});

test('a reached quota pauses the reads for an hour', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { gladys, device, cloud } = await start();
  cloud.status = 429;
  await gladys.fake.poll(device);
  assert.deepEqual(gladys.fake.connectionStatus.message, MESSAGES.QUOTA);
  cloud.status = 200;
  const calls = cloud.calls.length;
  t.mock.timers.tick(TEN_MINUTES * 3);
  await gladys.fake.poll(device);
  assert.equal(cloud.calls.length, calls, 'still paused');
  t.mock.timers.tick(TEN_MINUTES * 4);
  await gladys.fake.poll(device);
  assert.equal(cloud.calls.length, calls + 1, 'resumed after an hour');
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('an unreachable cloud at startup keeps the created devices polled', async () => {
  const cloud = createFakeCloud();
  // A device created earlier, while the cloud is down at startup.
  const fresh = createFakeGladys({ config: CONFIG });
  const external_id = deviceIds(fresh, UUID).device;
  fresh.fake.devices = [{ name: 'Living room', external_id, features: [] }];
  cloud.fail = new Error('ECONNREFUSED');
  const service = registerIntegration(fresh, { fetch: cloud.fetch });
  await fresh.connect();
  assert.equal(fresh.fake.connectionStatus.connected, false);
  assert.deepEqual(fresh.fake.connectionStatus.message, MESSAGES.UNREACHABLE);
  assert.deepEqual(
    service.knownDevices().map((device) => device.uuid),
    [UUID],
  );

  cloud.fail = null;
  await fresh.fake.poll({ external_id });
  assert.equal(fresh.fake.lastState(`${external_id}:co2`), 612);
  assert.equal(fresh.fake.connectionStatus.connected, true);
});

test('a poll for a device of another integration is ignored', async () => {
  const { gladys, cloud } = await start();
  const calls = cloud.calls.length;
  assert.deepEqual(await gladys.fake.poll({ external_id: 'ext:test-integration:other:1' }), {
    success: true,
  });
  assert.equal(cloud.calls.length, calls);
});

test('a scan request lists the devices again', async () => {
  const { gladys, cloud } = await start();
  cloud.devices.push({ uuid: 'NEW1', name: 'Office' });
  await gladys.fake.scanRequest();
  assert.deepEqual(
    gladys.fake.discoveredDevices.map((device) => device.name),
    ['Living room', 'Office'],
  );
});

test('the test_connection action lists the devices and the calls left', async () => {
  const { gladys } = await start();
  const ack = await gladys.fake.action('test_connection', {});
  assert.equal(ack.success, true);
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.match(ack.data[lang] ?? ack.data.message?.[lang] ?? '', /Living room/, lang);
  }
  assert.match(JSON.stringify(ack.data), /180/);
});

test('the test_connection action explains a refused key', async () => {
  const { gladys, cloud } = await start();
  cloud.status = 403;
  const ack = await gladys.fake.action('test_connection', {});
  assert.match(JSON.stringify(ack.data), new RegExp(MESSAGES.AUTH.en));
});

test('the test_connection action asks for the credentials when missing', async () => {
  const { gladys } = await start({ config: {} });
  const ack = await gladys.fake.action('test_connection', {});
  assert.match(JSON.stringify(ack.data), new RegExp(MESSAGES.NOT_CONFIGURED.en));
});
