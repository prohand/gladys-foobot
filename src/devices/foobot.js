// -----------------------------------------------------------------------------
// Device type: FOOBOT air quality monitor.
//
// One Gladys device per Foobot of the account, with six read-only sensors:
// PM2.5, CO2, VOC, temperature, humidity and the overall pollution index. The
// readings come from the Foobot cloud (see src/foobot.js) through polling.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

// External ids are forever: `foobot:<uuid>`, the uuid being the id the Foobot
// cloud gives the device.
export const DEVICE_TYPE = 'foobot';

// Feature keys (the last part of the feature external ids): forever too.
export const FEATURES = {
  PM25: 'pm25',
  CO2: 'co2',
  VOC: 'voc',
  TEMPERATURE: 'temperature',
  HUMIDITY: 'humidity',
  INDEX: 'index',
};

// One entry per feature: the key of the measurement (see parseDatapoint) it
// publishes, and its Gladys description. Ranges follow the sensor ranges of
// the Foobot hardware.
export const FEATURE_SPECS = [
  {
    key: FEATURES.INDEX,
    name: 'Air quality index',
    category: DEVICE_FEATURE_CATEGORIES.AIRQUALITY_SENSOR,
    type: DEVICE_FEATURE_TYPES.AIRQUALITY_SENSOR.AQI,
    unit: DEVICE_FEATURE_UNITS.PERCENT,
    min: 0,
    max: 500,
  },
  {
    key: FEATURES.PM25,
    name: 'PM2.5',
    category: DEVICE_FEATURE_CATEGORIES.PM25_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
    unit: DEVICE_FEATURE_UNITS.MICROGRAM_PER_CUBIC_METER,
    min: 0,
    max: 1000,
  },
  {
    key: FEATURES.CO2,
    name: 'CO2',
    category: DEVICE_FEATURE_CATEGORIES.CO2_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
    unit: DEVICE_FEATURE_UNITS.PPM,
    min: 0,
    max: 10000,
  },
  {
    key: FEATURES.VOC,
    name: 'VOC',
    category: DEVICE_FEATURE_CATEGORIES.VOC_SENSOR,
    type: DEVICE_FEATURE_TYPES.VOC_SENSOR.DECIMAL,
    unit: DEVICE_FEATURE_UNITS.PPB,
    min: 0,
    max: 5000,
  },
  {
    key: FEATURES.TEMPERATURE,
    name: 'Temperature',
    category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
    unit: DEVICE_FEATURE_UNITS.CELSIUS,
    min: -40,
    max: 85,
  },
  {
    key: FEATURES.HUMIDITY,
    name: 'Humidity',
    category: DEVICE_FEATURE_CATEGORIES.HUMIDITY_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
    unit: DEVICE_FEATURE_UNITS.PERCENT,
    min: 0,
    max: 100,
  },
];

/** External ids of one Foobot. */
export function deviceIds(gladys, uuid) {
  return gladys.externalIds(DEVICE_TYPE, uuid);
}

/**
 * The Foobot uuid behind a device external_id, or null for an id this
 * integration did not build.
 */
export function uuidFromExternalId(gladys, externalId) {
  const prefix = gladys.externalId(`${DEVICE_TYPE}:`);
  if (typeof externalId !== 'string' || !externalId.startsWith(prefix)) {
    return null;
  }
  const uuid = externalId.slice(prefix.length);
  return uuid === '' || uuid.includes(':') ? null : uuid;
}

/**
 * Discovery payload of one Foobot.
 * @param {{ uuid: string, name: string }} foobot device listed by the cloud
 */
export function buildDevice(gladys, { uuid, name }) {
  const ids = deviceIds(gladys, uuid);
  return {
    name,
    external_id: ids.device,
    // Gladys calls onPoll once a minute at most; the user's refresh interval
    // (10 minutes by default, for the API quota) is applied by the poller.
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: FEATURE_SPECS.map((spec) => ({
      name: spec.name,
      external_id: ids.feature(spec.key),
      category: spec.category,
      type: spec.type,
      unit: spec.unit,
      min: spec.min,
      max: spec.max,
      read_only: true,
      has_feedback: false,
      keep_history: true,
    })),
  };
}

/**
 * States of a measurement, in the publishStates format. Values Foobot did
 * not send are skipped rather than published as 0.
 */
export function statesOf(gladys, uuid, measurement) {
  const ids = deviceIds(gladys, uuid);
  return FEATURE_SPECS.filter((spec) => Number.isFinite(measurement?.[spec.key])).map((spec) => ({
    device_feature_external_id: ids.feature(spec.key),
    state: measurement[spec.key],
  }));
}
