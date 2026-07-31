/**
 * Character backgrounds chosen during character creation.
 *
 * A background is a small, permanent starting bonus - it must never make a run
 * trivial. Each grants a little money, some skill XP and one flavour perk.
 */
export const BACKGROUNDS = Object.freeze([
  {
    id: 'graduate',
    label: 'Frisch von der Schule',
    icon: 'backgrounds.graduate',
    description:
      'Abschluss in der Tasche, keine Erfahrung. Du startest mit solidem Grundwissen und etwas Rücklage von der Familie.',
    startMoneyBonus: 250,
    startSkillXp: { education: 160 },
    startNeeds: { mood: 6 },
    personality: { intellect: 8 },
  },
  {
    id: 'self_taught',
    label: 'Autodidakt:in',
    icon: 'backgrounds.self_taught',
    description:
      'Du hast dir alles selbst beigebracht - vor allem am Rechner. Wenig Geld, dafür ein echter Technikvorsprung.',
    startMoneyBonus: -100,
    startSkillXp: { technology: 260 },
    startNeeds: { social: -8 },
    personality: { intellect: 10, charisma: -4 },
  },
  {
    id: 'athlete',
    label: 'Vereinssportler:in',
    icon: 'backgrounds.athlete',
    description:
      'Jahrelanges Training hat sich ausgezahlt. Du bist fit, belastbar und kommst mit Stress gut zurecht.',
    startMoneyBonus: 0,
    startSkillXp: { fitness: 240 },
    startFitness: 22,
    startNeeds: { health: 6, energy: 5 },
    personality: { resilience: 10 },
  },
  {
    id: 'worker',
    label: 'Schon gejobbt',
    icon: 'backgrounds.worker',
    description:
      'Du hast neben der Schule gearbeitet. Etwas Erspartes, erste Berufserfahrung und ein realistischer Blick.',
    startMoneyBonus: 600,
    startSkillXp: { social: 120 },
    startShiftsExperience: 12,
    personality: { discipline: 8 },
  },
  {
    id: 'creative',
    label: 'Kreativkopf',
    icon: 'backgrounds.creative',
    description:
      'Musik, Zeichnen, Schreiben - du hast immer etwas gestaltet. Gute Ideen, weniger gute Kontoführung.',
    startMoneyBonus: -150,
    startSkillXp: { creativity: 250 },
    startNeeds: { mood: 8 },
    personality: { charisma: 6, discipline: -4 },
  },
  {
    id: 'caretaker',
    label: 'Familienmensch',
    icon: 'backgrounds.caretaker',
    description:
      'Du hast früh Verantwortung übernommen. Du kochst gut, kommst mit Menschen klar und bist belastbar.',
    startMoneyBonus: 100,
    startSkillXp: { cooking: 200, social: 90 },
    startNeeds: { social: 8 },
    personality: { resilience: 6, charisma: 5 },
  },
]);

/** @type {Record<string, typeof BACKGROUNDS[number]>} */
export const BACKGROUND_BY_ID = Object.freeze(
  Object.fromEntries(BACKGROUNDS.map((background) => [background.id, background])),
);

/** @param {string} id */
export function getBackground(id) {
  return BACKGROUND_BY_ID[id];
}

/** Gender options offered by the character creator. */
export const GENDER_OPTIONS = Object.freeze([
  { id: 'female', label: 'Weiblich' },
  { id: 'male', label: 'Männlich' },
  { id: 'diverse', label: 'Divers' },
]);
