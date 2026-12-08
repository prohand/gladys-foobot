import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFoobotClient, FOOBOT_ERRORS, parseDatapoint } from '../src/foobot.js';
import { API_KEY, USERNAME, UUID, createFakeCloud, datapoint } from './helpers.js';

const clientFor = (cloud) =>
  createFoobotClient({ apiKey: API_KEY, username: USERNAME, fetch: cloud.fetch });

test('listDevices calls the owner endpoint with the API key header', async () => {
  const cloud = createFakeCloud();
  const devices = await clientFor(cloud).listDevices();
  assert.deepEqual(devices, [{ uuid: UUID, name: 'Living room', mac: '004D0D0E1F2A' }]);
  assert.equal(cloud.calls[0].url, 'https://api.foobot.io/v2/owner/me%40example.com/device/');
  assert.equal(cloud.calls[0].headers['X-API-KEY-TOKEN'], API_KEY);
});

test('listDevices names an unnamed device after its uuid and skips invalid entries', async () => {
  const cloud = createFakeCloud();
  cloud.devices = [{ uuid: 'ABC' }, null, { name: 'no uuid' }];
  assert.deepEqual(await clientFor(cloud).listDevices(), [
    { uuid: 'ABC', name: 'Foobot ABC', mac: null },
  ]);
});

test('getLatest reads the last datapoint by sensor name', async () => {
  const cloud = createFakeCloud();
  const measurement = await clientFor(cloud).getLatest(UUID);
  assert.equal(cloud.calls[0].url, `https://api.foobot.io/v2/device/${UUID}/datapoint/0/last/0/`);
  assert.equal(measurement.pm25, 8.2);
  assert.equal(measurement.temperature, 21.4);
  assert.equal(measurement.humidity, 45.1);
  assert.equal(measurement.co2, 612);
  assert.equal(measurement.voc, 180);
  assert.equal(measurement.index, 14.3);
  assert.ok(measurement.time instanceof Date);
});

test('parseDatapoint converts a Fahrenheit temperature to Celsius', () => {
  const measurement = parseDatapoint(datapoint({ tmp: 71.6 }, { fahrenheit: true }));
  assert.equal(measurement.temperature, 22);
});

test('parseDatapoint does not depend on the column order', () => {
  const body = {
    sensors: ['allpollu', 'co2', 'time'],
    units: ['%', 'ppm', 's'],
    datapoints: [[42, 800, 1733695200]],
  };
  const measurement = parseDatapoint(body);
  assert.equal(measurement.index, 42);
  assert.equal(measurement.co2, 800);
  assert.equal(measurement.pm25, null, 'a missing sensor is null, never 0');
  assert.equal(measurement.time.toISOString(), '2024-12-08T22:00:00.000Z');
});

test('parseDatapoint returns null when the device has no reading', () => {
  assert.equal(parseDatapoint({ sensors: [], datapoints: [] }), null);
  assert.equal(parseDatapoint(null), null);
});

test('the client remembers the calls left today', async () => {
  const cloud = createFakeCloud();
  const client = clientFor(cloud);
  assert.equal(client.remainingCalls, null);
  cloud.remaining = 123;
  await client.listDevices();
  assert.equal(client.remainingCalls, 123);
});

test('HTTP errors are classified', async () => {
  const cloud = createFakeCloud();
  const client = clientFor(cloud);
  for (const [status, kind] of [
    [401, FOOBOT_ERRORS.AUTH],
    [403, FOOBOT_ERRORS.AUTH],
    [429, FOOBOT_ERRORS.QUOTA],
    [404, FOOBOT_ERRORS.NOT_FOUND],
    [500, FOOBOT_ERRORS.UNREACHABLE],
  ]) {
    cloud.status = status;
    await assert.rejects(client.listDevices(), (err) => err.kind === kind && err.status === status);
  }
});

test('a network failure is reported as unreachable, without the API key', async () => {
  const cloud = createFakeCloud();
  cloud.fail = new Error('getaddrinfo ENOTFOUND');
  await assert.rejects(clientFor(cloud).getLatest(UUID), (err) => {
    assert.equal(err.kind, FOOBOT_ERRORS.UNREACHABLE);
    assert.ok(!err.message.includes(API_KEY));
    return true;
  });
});
