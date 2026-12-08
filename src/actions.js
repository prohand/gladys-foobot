// -----------------------------------------------------------------------------
// Manifest actions: buttons of the Configuration screen (manifest `actions`).
// Each handler resolves the message displayed under the button.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { MESSAGES, text } from './i18n.js';
import { messageOf } from './service.js';

const logger = createLogger({ name: 'actions' });

function quotaSuffix(service) {
  const calls = service.remainingCalls;
  if (calls === null) {
    return text('', '', '', '');
  }
  return text(
    ` ${calls} API calls left today.`,
    ` Il reste ${calls} appels d’API aujourd’hui.`,
    ` Heute noch ${calls} API-Aufrufe.`,
    ` Quedan ${calls} llamadas a la API hoy.`,
  );
}

export const MANIFEST_ACTIONS = {
  // Check the credentials with a live call and list the devices found.
  async test_connection(gladys, { service }) {
    logger.info('Action test_connection -> listing the Foobot devices');
    if (!service.configured) {
      return MESSAGES.NOT_CONFIGURED;
    }
    let foobots;
    try {
      foobots = await service.refreshDevices();
    } catch (err) {
      return messageOf(err);
    }
    const suffix = quotaSuffix(service);
    if (foobots.length === 0) {
      return text(
        `Connected, but the account has no Foobot.${suffix.en}`,
        `Connecté, mais le compte n’a aucun Foobot.${suffix.fr}`,
        `Verbunden, aber das Konto hat keinen Foobot.${suffix.de}`,
        `Conectado, pero la cuenta no tiene ningún Foobot.${suffix.es}`,
      );
    }
    const names = foobots.map((foobot) => foobot.name).join(', ');
    return text(
      `Connected: ${foobots.length} Foobot found (${names}).${suffix.en}`,
      `Connecté : ${foobots.length} Foobot trouvé(s) (${names}).${suffix.fr}`,
      `Verbunden: ${foobots.length} Foobot gefunden (${names}).${suffix.de}`,
      `Conectado: ${foobots.length} Foobot encontrado(s) (${names}).${suffix.es}`,
    );
  },
};
