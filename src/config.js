// -----------------------------------------------------------------------------
// Integration configuration.
//
// The configuration is filled in by the user in Gladys, from the `config_schema`
// declared in `gladys-assistant-integration.json`. The SDK fetches it for you
// (`gladys.getConfig()`) and notifies you of every change through
// `gladys.onConfigUpdated()`.
//
// This module only provides defaults and normalizes the received object, so the
// rest of the code never has to deal with `undefined`.
// -----------------------------------------------------------------------------

// Bounds of the refresh interval, in seconds. A Foobot API key is allowed 200
// calls a day: one device read every 10 minutes already uses 144 of them.
export const MIN_POLL_FREQUENCY = 600;
export const MAX_POLL_FREQUENCY = 3600;

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  api_key: '',
  username: '',
  // Seconds between two reads of a device. Gladys polls at most once a
  // minute: slower intervals are applied by skipping polls (see createPoller
  // in src/devices/index.js).
  poll_frequency: 600,
};

function clampPollFrequency(value) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds)) {
    return DEFAULT_CONFIG.poll_frequency;
  }
  return Math.min(MAX_POLL_FREQUENCY, Math.max(MIN_POLL_FREQUENCY, seconds));
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    api_key: String(raw.api_key ?? '').trim(),
    username: String(raw.username ?? '').trim(),
    // Config may arrive as strings from a form; a value below the quota-safe
    // minimum would exhaust the daily API calls.
    poll_frequency: clampPollFrequency(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency),
  };
}

/** True when the integration has what it needs to call the Foobot cloud. */
export function isConfigured(config) {
  return config.api_key !== '' && config.username !== '';
}
