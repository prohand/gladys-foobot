// -----------------------------------------------------------------------------
// Air quality levels derived from the Foobot overall index ("allpollu", the
// Global Pollution Index, in %): the higher, the more polluted. Foobot reads
// below 50 % as good air and from 100 % as polluted air.
//
// The level keys are stored by the scenes (filter of the
// `air_quality_changed` trigger): they are forever.
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { text } from './i18n.js';

export const LEVELS = {
  GOOD: 'good',
  MODERATE: 'moderate',
  POOR: 'poor',
};

// Lower bound of each level, in % of the overall index.
const MODERATE_FROM = 50;
const POOR_FROM = 100;

export const LEVEL_LABELS = {
  [LEVELS.GOOD]: text('Good', 'Bonne', 'Gut', 'Buena'),
  [LEVELS.MODERATE]: text('Moderate', 'Moyenne', 'Mäßig', 'Moderada'),
  [LEVELS.POOR]: text('Poor', 'Mauvaise', 'Schlecht', 'Mala'),
};

export const LEVEL_COLORS = {
  [LEVELS.GOOD]: WIDGET_COLORS.SUCCESS,
  [LEVELS.MODERATE]: WIDGET_COLORS.WARNING,
  [LEVELS.POOR]: WIDGET_COLORS.DANGER,
};

/**
 * Level of an overall index, or null when there is no index.
 * @param {number | null | undefined} index
 */
export function levelOf(index) {
  if (!Number.isFinite(index)) {
    return null;
  }
  if (index >= POOR_FROM) {
    return LEVELS.POOR;
  }
  if (index >= MODERATE_FROM) {
    return LEVELS.MODERATE;
  }
  return LEVELS.GOOD;
}
