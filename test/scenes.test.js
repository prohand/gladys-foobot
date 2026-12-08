import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerIntegration } from '../src/integration.js';
import { deviceIds } from '../src/devices/foobot.js';
import { CONFIG, UUID, createFakeCloud, datapoint } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declaredOutputs = manifest.scene_actions
  .find((action) => action.key === 'refresh_device')
  .outputs.map((output) => output.key);

async function start(config = CONFIG) {
  const cloud = createFakeCloud();
  const gladys = createFakeGladys({ config });
  registerIntegration(gladys, { fetch: cloud.fetch });
  await gladys.connect();
  return { gladys, cloud, device: deviceIds(gladys, UUID).device };
}

test('refresh_device reads the Foobot and returns the declared outputs', async () => {
  const { gladys, device } = await start();
  const ack = await gladys.fake.sceneAction('refresh_device', { device });
  assert.equal(ack.success, true, ack.error);
  const outputs = ack.data.outputs ?? ack.data;
  assert.deepEqual(outputs, {
    online: true,
    level: 'good',
    index: 14.3,
    pm25: 8.2,
    co2: 612,
    voc: 180,
    temperature: 21.4,
    humidity: 45.1,
  });
  for (const key of Object.keys(outputs)) {
    assert.ok(declaredOutputs.includes(key), `output "${key}" is not declared`);
  }
  assert.equal(gladys.fake.lastState(`${device}:co2`), 612, 'the states are published too');
});

test('refresh_device never fires a scene event', async () => {
  const { gladys, cloud, device } = await start();
  await gladys.fake.sceneAction('refresh_device', { device });
  cloud.readings[UUID] = datapoint({ allpollu: 130 }, { minutesAgo: 90 });
  await gladys.fake.sceneAction('refresh_device', { device });
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('refresh_device reports an offline Foobot', async () => {
  const { gladys, cloud, device } = await start();
  cloud.readings[UUID] = datapoint({}, { minutesAgo: 90 });
  const ack = await gladys.fake.sceneAction('refresh_device', { device });
  const outputs = ack.data.outputs ?? ack.data;
  assert.equal(outputs.online, false);
  assert.equal(outputs.level, '');
});

test('refresh_device fails on a device that is not a Foobot', async () => {
  const { gladys } = await start();
  const ack = await gladys.fake.sceneAction('refresh_device', { device: 'ext:other:1' });
  assert.equal(ack.success, false);
  assert.match(ack.error, /Not a Foobot/);
});

test('refresh_device fails when the cloud refuses the key', async () => {
  const { gladys, cloud, device } = await start();
  cloud.status = 401;
  const ack = await gladys.fake.sceneAction('refresh_device', { device });
  assert.equal(ack.success, false);
});

test('refresh_device fails without credentials', async () => {
  const { gladys, device } = await start({});
  const ack = await gladys.fake.sceneAction('refresh_device', { device });
  assert.equal(ack.success, false);
  assert.match(ack.error, /missing/);
});
