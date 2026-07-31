/**
 * Need definitions - metadata only. The numeric behaviour lives in
 * `src/config/balance.js`, the runtime values in `GameState.needs`.
 *
 * `inverted: true` means a *high* value is bad (stress).
 */
export const NEED_DEFINITIONS = Object.freeze([
  {
    id: 'hunger',
    label: 'Sättigung',
    shortLabel: 'Hunger',
    description: 'Wie satt du bist. Fällt der Wert, sinken Stimmung und Gesundheit.',
    icon: 'needs.hunger',
    colorVar: '--need-hunger',
    inverted: false,
    lowLabel: 'Hungrig',
  },
  {
    id: 'energy',
    label: 'Energie',
    shortLabel: 'Energie',
    description: 'Deine Wachheit. Ohne Energie sinkt deine Arbeitsleistung deutlich.',
    icon: 'needs.energy',
    colorVar: '--need-energy',
    inverted: false,
    lowLabel: 'Erschöpft',
  },
  {
    id: 'hygiene',
    label: 'Hygiene',
    shortLabel: 'Hygiene',
    description: 'Körperpflege. Wirkt sich auf Stimmung, Gesundheit und soziale Kontakte aus.',
    icon: 'needs.hygiene',
    colorVar: '--need-hygiene',
    inverted: false,
    lowLabel: 'Ungepflegt',
  },
  {
    id: 'mood',
    label: 'Stimmung',
    shortLabel: 'Stimmung',
    description: 'Dein psychisches Wohlbefinden. Beeinflusst Arbeitsleistung und Lernerfolg.',
    icon: 'needs.mood',
    colorVar: '--need-mood',
    inverted: false,
    lowLabel: 'Niedergeschlagen',
  },
  {
    id: 'health',
    label: 'Gesundheit',
    shortLabel: 'Gesundheit',
    description: 'Deine körperliche Verfassung. Verändert sich langsam und langfristig.',
    icon: 'needs.health',
    colorVar: '--need-health',
    inverted: false,
    lowLabel: 'Angeschlagen',
  },
  {
    id: 'stress',
    label: 'Stress',
    shortLabel: 'Stress',
    description: 'Anspannung. Dauerhaft hoher Stress schadet deiner Gesundheit.',
    icon: 'needs.stress',
    colorVar: '--need-stress',
    inverted: true,
    lowLabel: 'Überlastet',
  },
  {
    id: 'social',
    label: 'Soziales',
    shortLabel: 'Sozial',
    description: 'Dein Bedürfnis nach Kontakt. Einsamkeit drückt die Stimmung.',
    icon: 'needs.social',
    colorVar: '--need-social',
    inverted: false,
    lowLabel: 'Einsam',
  },
]);

/** @type {Record<string, typeof NEED_DEFINITIONS[number]>} */
export const NEED_BY_ID = Object.freeze(
  Object.fromEntries(NEED_DEFINITIONS.map((need) => [need.id, need])),
);

/**
 * @param {string} id
 * @returns {typeof NEED_DEFINITIONS[number]|undefined}
 */
export function getNeedDefinition(id) {
  return NEED_BY_ID[id];
}
