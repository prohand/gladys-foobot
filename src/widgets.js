// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`), registered by src/integration.js
// with `gladys.onWidgetGet` / `gladys.onWidgetAction`.
//
// `air_quality`: the essentials of one Foobot — the overall index as a gauge,
// the five sensors as live tiles, the air quality level, the age of the last
// reading, the API calls left today, and a "Refresh" button.
//
// The tiles are bound to the device features: they follow the published
// states in real time. The status rows are computed here, served from the
// core cache until the TTL or a nudge (requestWidgetRefresh after each read).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { LEVEL_COLORS, LEVEL_LABELS } from './airQuality.js';
import { deviceIds, FEATURES, uuidFromExternalId } from './devices/foobot.js';
import { MESSAGES, text } from './i18n.js';
import { messageOf } from './service.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field.
export const AIR_QUALITY_WIDGET = 'air_quality';

// Keys of the `button` actions the content declares.
const ACTIONS = { REFRESH: 'refresh' };

// The gauge shows the index up to 150 %: beyond, the air is polluted anyway.
const GAUGE_MAX = 150;

const TILES = [
  { feature: FEATURES.PM25, label: text('PM2.5', 'PM2,5', 'PM2,5', 'PM2,5'), icon: 'wind' },
  { feature: FEATURES.CO2, label: text('CO2', 'CO2', 'CO2', 'CO2'), icon: 'cloud' },
  { feature: FEATURES.VOC, label: text('VOC', 'COV', 'VOC', 'COV'), icon: 'droplet' },
  {
    feature: FEATURES.TEMPERATURE,
    label: text('Temperature', 'Température', 'Temperatur', 'Temperatura'),
    icon: 'thermometer',
  },
  {
    feature: FEATURES.HUMIDITY,
    label: text('Humidity', 'Humidité', 'Luftfeuchte', 'Humedad'),
    icon: 'umbrella',
  },
];

/** "5 min ago", in the four languages. */
export function ageText(date, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - date.getTime()) / 60_000));
  if (minutes < 60) {
    return text(
      `${minutes} min ago`,
      `il y a ${minutes} min`,
      `vor ${minutes} Min.`,
      `hace ${minutes} min`,
    );
  }
  const hours = Math.round(minutes / 60);
  return text(`${hours} h ago`, `il y a ${hours} h`, `vor ${hours} Std.`, `hace ${hours} h`);
}

// The Foobot a widget instance shows: the one chosen in its settings, or the
// first one of the account.
function pickDevice(gladys, service, settings) {
  const chosen = uuidFromExternalId(gladys, settings?.device);
  if (chosen) {
    return chosen;
  }
  return service.knownDevices()[0]?.uuid ?? null;
}

function statusItems(service, uuid) {
  const snapshot = service.snapshot(uuid);
  const items = [];
  if (service.lastError) {
    items.push({
      label: text('Foobot cloud', 'Cloud Foobot', 'Foobot-Cloud', 'Nube Foobot'),
      icon: 'alert-triangle',
      value: text('Error', 'Erreur', 'Fehler', 'Error'),
      color: WIDGET_COLORS.DANGER,
    });
  }
  if (!snapshot) {
    items.push({
      label: text('Air quality', 'Qualité de l’air', 'Luftqualität', 'Calidad del aire'),
      icon: 'activity',
      value: text(
        'Waiting for a reading',
        'En attente de mesure',
        'Warte auf Messung',
        'Esperando lectura',
      ),
      color: WIDGET_COLORS.NEUTRAL,
    });
  } else if (!snapshot.online) {
    items.push({
      label: text('Monitor', 'Capteur', 'Messgerät', 'Monitor'),
      icon: 'wifi-off',
      value: text('Offline', 'Hors ligne', 'Offline', 'Sin conexión'),
      color: WIDGET_COLORS.DANGER,
    });
  } else if (snapshot.level) {
    items.push({
      label: text('Air quality', 'Qualité de l’air', 'Luftqualität', 'Calidad del aire'),
      icon: 'activity',
      value: LEVEL_LABELS[snapshot.level],
      color: LEVEL_COLORS[snapshot.level],
    });
  }
  if (snapshot?.measurement?.time) {
    items.push({
      label: text('Last reading', 'Dernière mesure', 'Letzte Messung', 'Última lectura'),
      icon: 'clock',
      value: ageText(snapshot.measurement.time),
      color: WIDGET_COLORS.NEUTRAL,
    });
  }
  if (service.remainingCalls !== null) {
    items.push({
      label: text(
        'API calls left today',
        'Appels d’API restants',
        'API-Aufrufe übrig',
        'Llamadas API restantes',
      ),
      icon: 'bar-chart-2',
      value: service.remainingCalls,
      color: service.remainingCalls < 20 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.INFO,
    });
  }
  return items;
}

export const WIDGETS = {
  [AIR_QUALITY_WIDGET]: {
    async get(gladys, { settings, service }) {
      logger.debug(`onWidgetGet <- ${AIR_QUALITY_WIDGET}`);
      if (!service.configured) {
        return { ttl_seconds: 300, components: [{ type: 'text', text: MESSAGES.NOT_CONFIGURED }] };
      }
      const uuid = pickDevice(gladys, service, settings);
      if (!uuid) {
        return {
          ttl_seconds: 300,
          components: [
            {
              type: 'text',
              text: service.lastError
                ? messageOf(service.lastError)
                : text(
                    'No Foobot yet: add your monitor from the Discovery tab.',
                    'Aucun Foobot pour l’instant : ajoutez-le depuis l’onglet Découverte.',
                    'Noch kein Foobot: Fügen Sie ihn im Tab „Entdeckung“ hinzu.',
                    'Aún no hay Foobot: añádalo desde la pestaña Descubrimiento.',
                  ),
            },
          ],
        };
      }
      const ids = deviceIds(gladys, uuid);
      const items = statusItems(service, uuid);
      return {
        // The rows below change with each read, and each read nudges the
        // widget: the TTL is a safety net that keeps "x min ago" fresh.
        ttl_seconds: 300,
        components: [
          {
            type: 'gauge',
            label: text(
              'Pollution index',
              'Indice de pollution',
              'Belastungsindex',
              'Índice de contaminación',
            ),
            device_feature: ids.feature(FEATURES.INDEX),
            min: 0,
            max: GAUGE_MAX,
          },
          ...TILES.map((tile) => ({
            type: 'value',
            label: tile.label,
            icon: tile.icon,
            device_feature: ids.feature(tile.feature),
          })),
          // A status list needs at least one row.
          ...(items.length > 0 ? [{ type: 'status', items }] : []),
          // `params` are declared HERE and sent back as-is: the handler never
          // receives user input.
          {
            type: 'button',
            label: text('Refresh', 'Actualiser', 'Aktualisieren', 'Actualizar'),
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH, params: { device: ids.device } },
          },
        ],
      };
    },

    // Resolve a short toast. After a successful action the core drops the
    // cached content and every open dashboard refetches it.
    async action(gladys, { actionKey, params, service }) {
      logger.info(`onWidgetAction <- ${AIR_QUALITY_WIDGET}.${actionKey}`);
      if (actionKey !== ACTIONS.REFRESH) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      const uuid = uuidFromExternalId(gladys, params.device);
      if (!uuid) {
        throw new Error(`Not a Foobot device: ${params.device}`);
      }
      if (!service.configured) {
        return MESSAGES.NOT_CONFIGURED;
      }
      try {
        // A tap is a user command, not a periodic read: no scene event.
        await service.readDevice(uuid, { emitEvents: false });
      } catch (err) {
        return messageOf(err);
      }
      return text(
        'Reading updated',
        'Mesure actualisée',
        'Messung aktualisiert',
        'Lectura actualizada',
      );
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget now (after a read, a
 * configuration change, a reconnection). Rate-limited core-side to 1 per 10 s
 * per widget, dropped silently while disconnected.
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
