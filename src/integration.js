// -----------------------------------------------------------------------------
// SDK wiring: every handler of the integration, registered on a Gladys client
// before connect(). Kept out of index.js so the tests can run the whole
// integration against the SDK's fake Gladys.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './config.js';
import { buildDiscoveredDevices, createPoller } from './devices/index.js';
import { uuidFromExternalId } from './devices/foobot.js';
import { FoobotService } from './service.js';
import { MANIFEST_ACTIONS } from './actions.js';
import { SCENE_ACTIONS } from './scenes.js';
import { WIDGETS, refreshWidgets } from './widgets.js';
import { MESSAGES } from './i18n.js';

const logger = createLogger({ name: 'integration' });

/**
 * Register the handlers of the integration on a Gladys client.
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {{ fetch?: typeof fetch }} [options] `fetch` replaces the global one (tests)
 * @returns {FoobotService}
 */
export function registerIntegration(gladys, { fetch } = {}) {
  const service = new FoobotService(gladys, { fetch });
  const pace = createPoller();

  // List the account's devices and publish them in the Discovery tab, then
  // report the connection status.
  async function syncDevices() {
    if (!service.configured) {
      await gladys.setConnectionStatus(false, MESSAGES.NOT_CONFIGURED);
      refreshWidgets(gladys);
      return;
    }
    try {
      const foobots = await service.refreshDevices();
      await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, foobots));
      await gladys.setConnectionStatus(true);
    } catch (err) {
      // The status is already set by the service; the devices the user
      // created keep being polled once the cloud answers again.
      logger.warn(`Device synchronization failed: ${err.message}`);
    }
    refreshWidgets(gladys);
  }

  async function applyConfig(raw) {
    service.configure(normalizeConfig(raw));
    await syncDevices();
  }

  // --- Discovery: Gladys asks for the list of devices ------------------------
  gladys.onScanRequest(syncDevices);

  // --- Polling: Gladys polls each created Foobot once a minute ---------------
  // The poller reads it at the interval the user chose (10 minutes by
  // default, for the 200 calls/day API quota).
  gladys.onPoll(async (device) => {
    const uuid = uuidFromExternalId(gladys, device.external_id);
    if (!uuid || !service.configured || service.paused) {
      return;
    }
    await pace(device.external_id, service.config.poll_frequency, async () => {
      await service.readDevice(uuid, { emitEvents: true });
      refreshWidgets(gladys);
    });
  });

  // --- Manifest actions: buttons in the Configuration screen -----------------
  for (const [key, handler] of Object.entries(MANIFEST_ACTIONS)) {
    gladys.onAction(key, (fields) => handler(gladys, { fields, service }));
  }

  // --- Scene actions ----------------------------------------------------------
  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(key, (fields) => handler(gladys, { fields, service }));
  }

  // --- Dashboard widgets ------------------------------------------------------
  for (const [key, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(key, (request) => widget.get(gladys, { ...request, service }));
    gladys.onWidgetAction(key, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, service }),
    );
  }

  // --- Configuration updated by the user --------------------------------------
  gladys.onConfigUpdated(async (newConfig) => {
    logger.info('onConfigUpdated -> new configuration received');
    await applyConfig(newConfig);
  });

  // --- Connection lifecycle ---------------------------------------------------
  // On every (re)connection: fetch the config, then list and publish the
  // devices (the widget nudges sent while disconnected were dropped).
  gladys.on('connected', async () => {
    try {
      await applyConfig(await gladys.getConfig());
    } catch (err) {
      logger.error('Post-connection initialization failed', err);
    }
  });

  return service;
}
