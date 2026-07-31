/**
 * Housing catalogue.
 *
 * `comfort` (0-100) drives sleep quality, the daily mood bonus and how well
 * the player recovers at home. `requirements.minWeeklyIncome` is checked
 * against the player's current contract before a lease is granted.
 */
export const APARTMENTS = Object.freeze([
  {
    id: 'shared_room',
    name: 'WG-Zimmer Lindenhof',
    type: 'WG-Zimmer',
    illustration: 'housing.shared_room',
    district: 'Lindenhof',
    districtQuality: 'Einfach, aber gut angebunden',
    rent: 340,
    utilities: 80,
    sizeSqm: 14,
    rooms: 1,
    comfort: 32,
    description:
      'Ein möbliertes Zimmer in einer Dreier-WG. Küche und Bad werden geteilt, dafür ist die Miete unschlagbar günstig.',
    features: ['Möbliert', 'Küche geteilt', 'Bad geteilt', 'Internet inklusive'],
    requirements: { minWeeklyIncome: 0 },
    isStarter: true,
  },
  {
    id: 'micro_flat',
    name: 'Mikroapartment Hafenkante',
    type: 'Mikroapartment',
    illustration: 'housing.micro_flat',
    district: 'Hafenkante',
    districtQuality: 'Lebendig, viele Geschäfte',
    rent: 470,
    utilities: 105,
    sizeSqm: 21,
    rooms: 1,
    comfort: 48,
    description:
      'Kompaktes Einzimmerapartment mit eigener Küchenzeile und Bad. Klein, aber vollständig für dich allein.',
    features: ['Eigenes Bad', 'Küchenzeile', 'Einbauschrank', 'Aufzug'],
    requirements: { minWeeklyIncome: 240 },
    isStarter: false,
  },
  {
    id: 'studio',
    name: 'Altbaustudio Rosental',
    type: 'Kleines Apartment',
    illustration: 'housing.studio',
    district: 'Rosental',
    districtQuality: 'Ruhig, viel Grün',
    rent: 640,
    utilities: 135,
    sizeSqm: 36,
    rooms: 2,
    comfort: 62,
    description:
      'Helles Altbaustudio mit hohen Decken und einem separaten Schlafbereich. Gute Erholung nach langen Tagen.',
    features: ['Altbau', 'Balkon', 'Separater Schlafbereich', 'Kellerabteil'],
    requirements: { minWeeklyIncome: 380 },
    isStarter: false,
  },
  {
    id: 'family_flat',
    name: 'Stadtwohnung Parkallee',
    type: 'Normale Wohnung',
    illustration: 'housing.family_flat',
    district: 'Parkallee',
    districtQuality: 'Gepflegt, familiär',
    rent: 880,
    utilities: 175,
    sizeSqm: 62,
    rooms: 3,
    comfort: 76,
    description:
      'Klassische Dreizimmerwohnung mit Wohnzimmer, Schlafzimmer und Arbeitsraum. Viel Platz zum Leben und Lernen.',
    features: ['3 Zimmer', 'Arbeitszimmer', 'Einbauküche', 'Fahrradkeller'],
    requirements: { minWeeklyIncome: 540 },
    isStarter: false,
  },
  {
    id: 'penthouse',
    name: 'Dachloft Skyline 12',
    type: 'Gehobene Wohnung',
    illustration: 'housing.penthouse',
    district: 'Skyline',
    districtQuality: 'Exklusiv, zentral',
    rent: 1390,
    utilities: 245,
    sizeSqm: 88,
    rooms: 3,
    comfort: 93,
    description:
      'Dachgeschossloft mit Dachterrasse und Blick über die Stadt. Hoher Komfort, hoher Preis - und exzellente Erholung.',
    features: ['Dachterrasse', 'Fußbodenheizung', 'Concierge', 'Fitnessraum im Haus'],
    requirements: { minWeeklyIncome: 820 },
    isStarter: false,
  },
]);

/** @type {Record<string, typeof APARTMENTS[number]>} */
export const APARTMENT_BY_ID = Object.freeze(
  Object.fromEntries(APARTMENTS.map((apartment) => [apartment.id, apartment])),
);

/** @param {string} id */
export function getApartment(id) {
  return APARTMENT_BY_ID[id];
}

/** The apartment a new character starts in. */
export const STARTER_APARTMENT_ID = APARTMENTS.find((a) => a.isStarter)?.id ?? APARTMENTS[0].id;

/** Total monthly housing cost. */
export function monthlyHousingCost(apartment) {
  if (!apartment) return 0;
  return apartment.rent + apartment.utilities;
}
