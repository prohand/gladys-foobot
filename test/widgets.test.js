import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerIntegration } from '../src/integration.js';
import { deviceIds } from '../src/devices/foobot.js';
import { AIR_QUALITY_WIDGET, WIDGETS, ageText, refreshWidgets } from '../src/widgets.js';
import { MESSAGES } from '../src/i18n.js';
import { CONFIG, UUID, UUID_2, createFakeCloud, datapoint } from './helpers.js';

async function start({ config = CONFIG, cloud = createFakeCloud() } = {}) {
  const gladys = createFakeGladys({ config });
  const service = registerIntegration(gladys, { fetch: cloud.fetch });
  await gladys.connect();
  return { gladys, service, cloud, device: deviceIds(gladys, UUID).device };
}

const contentOf = async (gladys, settings = {}) => {
  const ack = await gladys.fake.widgetGet(AIR_QUALITY_WIDGET, { settings });
  assert.equal(ack.success, true, ack.error);
  return ack.data.content ?? ack.data;
};

const statusValues = (content) =>
  content.components.find((component) => component.type === 'status')?.items ?? [];

test('the air_quality content is rendered exactly as sent, before and after a reading', async () => {
  const { gladys, device } = await start();
  // [] = nothing the core would drop, truncate or trim to the content budget.
  assert.deepEqual(validateWidgetContent(await contentOf(gladys)), []);
  await gladys.fake.poll({ external_id: device });
  const content = await contentOf(gladys);
  assert.deepEqual(validateWidgetContent(content), []);
  const items = statusValues(content);
  assert.ok(items.some((item) => item.value?.en === 'Good' && item.color === 'success'));
  assert.ok(items.some((item) => item.value?.en === '2 min ago'));
  assert.ok(
    items.some((item) => item.value === 180),
    'the API calls left today',
  );
});

test('the tiles are bound to the features the integration publishes', async () => {
  const { gladys } = await start();
  const featureIds = new Set(
    gladys.fake.discoveredDevices.flatMap((device) => device.features.map((f) => f.external_id)),
  );
  const bound = (await contentOf(gladys)).components.filter((c) => c.device_feature);
  assert.equal(bound.length, 6, 'the gauge and the five sensor tiles');
  for (const tile of bound) {
    assert.ok(featureIds.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }
});

test('the widget shows the Foobot chosen in its settings', async () => {
  const cloud = createFakeCloud();
  cloud.devices.push({ uuid: UUID_2, name: 'Bedroom' });
  const { gladys } = await start({ cloud });
  const chosen = deviceIds(gladys, UUID_2).device;
  const content = await contentOf(gladys, { device: chosen });
  const gauge = content.components.find((c) => c.type === 'gauge');
  assert.equal(gauge.device_feature, `${chosen}:index`);
});

test('an offline Foobot and a poor air quality read as danger', async () => {
  const { gladys, cloud, device } = await start();
  cloud.readings[UUID] = datapoint({ allpollu: 140 });
  await gladys.fake.poll({ external_id: device });
  let content = await contentOf(gladys);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.ok(statusValues(content).some((i) => i.value?.en === 'Poor' && i.color === 'danger'));

  cloud.readings[UUID] = datapoint({}, { minutesAgo: 180 });
  await gladys.fake.widgetAction(AIR_QUALITY_WIDGET, 'refresh', { device }, { settings: {} });
  content = await contentOf(gladys);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.ok(statusValues(content).some((i) => i.value?.en === 'Offline'));
  assert.ok(statusValues(content).some((i) => i.value?.en === '3 h ago'));
});

test('without credentials, the widget asks for them', async () => {
  const { gladys } = await start({ config: {} });
  const content = await contentOf(gladys);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.deepEqual(content.components[0].text, MESSAGES.NOT_CONFIGURED);
});

test('without any Foobot, the widget explains what to do', async () => {
  const cloud = createFakeCloud();
  cloud.devices = [];
  const { gladys } = await start({ cloud });
  const content = await contentOf(gladys);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
  assert.match(content.components[0].text.en, /No Foobot/);
});

test('when the cloud is down at startup, the widget says so', async () => {
  const cloud = createFakeCloud();
  cloud.fail = new Error('ECONNREFUSED');
  const { gladys } = await start({ cloud });
  const content = await contentOf(gladys);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.deepEqual(content.components[0].text, MESSAGES.UNREACHABLE);
});

test('the refresh button reads the Foobot and answers a short toast, without scene event', async () => {
  const { gladys, device } = await start();
  const [button] = (await contentOf(gladys)).components.filter((c) => c.type === 'button');
  const ack = await gladys.fake.widgetAction(
    AIR_QUALITY_WIDGET,
    button.action.key,
    button.action.params,
    { settings: {} },
  );
  assert.equal(ack.success, true, ack.error);
  const toast = ack.data?.message ?? ack.data;
  assert.equal(toast.en, 'Reading updated');
  assert.ok(toast.en.length <= 200);
  assert.equal(gladys.fake.lastState(`${device}:co2`), 612);
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('the refresh button explains a cloud error', async () => {
  const { gladys, cloud, device } = await start();
  cloud.status = 429;
  const ack = await gladys.fake.widgetAction(
    AIR_QUALITY_WIDGET,
    'refresh',
    { device },
    { settings: {} },
  );
  const toast = ack.data?.message ?? ack.data;
  assert.deepEqual(toast, MESSAGES.QUOTA);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  const { gladys, device } = await start();
  const ack = await gladys.fake.widgetAction(
    AIR_QUALITY_WIDGET,
    'unknown',
    { device },
    { settings: {} },
  );
  assert.equal(ack.success, false);
  assert.match(ack.error, /Unknown widget action/);
});

test('ageText reads minutes, then hours', () => {
  const now = Date.now();
  assert.equal(ageText(new Date(now - 5 * 60_000), now).fr, 'il y a 5 min');
  assert.equal(ageText(new Date(now - 125 * 60_000), now).de, 'vor 2 Std.');
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
