import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG, isConfigured } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values and trims the credentials', () => {
  const config = normalizeConfig({ api_key: ' key ', username: ' me@example.com ' });
  assert.equal(config.api_key, 'key');
  assert.equal(config.username, 'me@example.com');
});

test('normalizeConfig coerces a numeric string coming from a form', () => {
  const config = normalizeConfig({ poll_frequency: '900' });
  assert.equal(config.poll_frequency, 900);
});

test('normalizeConfig keeps the refresh interval within the quota-safe bounds', () => {
  assert.equal(normalizeConfig({ poll_frequency: 60 }).poll_frequency, 600);
  assert.equal(normalizeConfig({ poll_frequency: 99999 }).poll_frequency, 3600);
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 600);
  assert.equal(normalizeConfig({ poll_frequency: null }).poll_frequency, 600);
});

test('isConfigured needs both the API key and the email', () => {
  assert.equal(isConfigured(normalizeConfig()), false);
  assert.equal(isConfigured(normalizeConfig({ api_key: 'k' })), false);
  assert.equal(isConfigured(normalizeConfig({ api_key: 'k', username: 'u' })), true);
});
