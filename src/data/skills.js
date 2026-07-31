/**
 * Skill catalogue.
 *
 * Skills are pure progression tracks: actions grant XP, jobs require levels.
 * Level curve and caps live in `src/config/balance.js`.
 */
export const SKILLS = Object.freeze([
  {
    id: 'cooking',
    label: 'Kochen',
    icon: 'skills.cooking',
    description:
      'Selbst kochen ist günstiger und gesünder als Fertiggerichte. Höhere Level verbessern Sättigung und Nährwert deiner Mahlzeiten.',
    category: 'Alltag',
    accent: '--accent-amber',
  },
  {
    id: 'fitness',
    label: 'Fitness',
    icon: 'skills.fitness',
    description:
      'Körperliche Leistungsfähigkeit. Wirkt auf Gesundheit, Energiehaushalt und Trainingsertrag.',
    category: 'Körper',
    accent: '--accent-green',
  },
  {
    id: 'social',
    label: 'Sozial',
    icon: 'skills.social',
    description:
      'Kommunikation und Auftreten. Erleichtert neue Kontakte, Bewerbungen und Freundschaften.',
    category: 'Mensch',
    accent: '--accent-pink',
  },
  {
    id: 'technology',
    label: 'Technik',
    icon: 'skills.technology',
    description:
      'IT- und Technikkenntnisse. Voraussetzung für die bestbezahlten Berufe im Spiel.',
    category: 'Beruf',
    accent: '--accent-blue',
  },
  {
    id: 'education',
    label: 'Bildung',
    icon: 'skills.education',
    description:
      'Allgemeinbildung und Fachwissen. Öffnet qualifizierte Berufe und beschleunigt Lernen.',
    category: 'Beruf',
    accent: '--accent-violet',
  },
  {
    id: 'creativity',
    label: 'Kreativität',
    icon: 'skills.creativity',
    description:
      'Ideen und Ausdruck. Hebt die Stimmung, senkt Stress und hilft in gestaltenden Berufen.',
    category: 'Mensch',
    accent: '--accent-teal',
  },
]);

/** @type {Record<string, typeof SKILLS[number]>} */
export const SKILL_BY_ID = Object.freeze(
  Object.fromEntries(SKILLS.map((skill) => [skill.id, skill])),
);

export const SKILL_IDS = Object.freeze(SKILLS.map((skill) => skill.id));

/** @param {string} id */
export function getSkill(id) {
  return SKILL_BY_ID[id];
}
