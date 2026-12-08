// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), registered by src/integration.js
// with `gladys.onSceneAction(key, ...)`.
//
// The rules that matter:
//   - `fields` arrive RESOLVED (scene variables substituted, validated by the
//     core); a `"source": "devices"` field is the chosen device external_id;
//   - resolve an object of the declared `outputs` (scalars only);
//   - throwing fails THIS action only: the scene logs it and continues;
//   - never fire a scene event as a consequence of a received action: the
//     read below runs with `emitEvents: false`.
//
// Scene TRIGGERS are fired by the periodic reads, see src/service.js.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { uuidFromExternalId } from './devices/foobot.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Read a Foobot now and hand its values to the following actions of the
  // scene ("if CO2 > 1000 then turn on the ventilation"). Costs one API call.
  async refresh_device(gladys, { fields, service }) {
    logger.info(`Scene action refresh_device <- ${fields.device}`);
    const uuid = uuidFromExternalId(gladys, fields.device);
    if (!uuid) {
      throw new Error(`Not a Foobot device: ${fields.device}`);
    }
    if (!service.configured) {
      throw new Error('The Foobot API key or email is missing');
    }
    const { measurement, online, level } = await service.readDevice(uuid, { emitEvents: false });
    return {
      online,
      level: level ?? '',
      index: measurement?.index ?? null,
      pm25: measurement?.pm25 ?? null,
      co2: measurement?.co2 ?? null,
      voc: measurement?.voc ?? null,
      temperature: measurement?.temperature ?? null,
      humidity: measurement?.humidity ?? null,
    };
  },
};
