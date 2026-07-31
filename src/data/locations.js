/**
 * Places in the game world.
 *
 * Locations group activities and give the UI something concrete to show.
 * `travelMinutes` is added to the duration of every action performed there,
 * `travelCost` to its price (halved when the player owns a bicycle).
 */
export const LOCATIONS = Object.freeze([
  {
    id: 'home',
    name: 'Zuhause',
    icon: 'locations.home',
    description: 'Deine Wohnung. Hier schläfst, duschst, kochst und entspannst du.',
    travelMinutes: 0,
    travelCost: 0,
    openHours: null,
  },
  {
    id: 'gym',
    name: 'Pulsraum Fitness',
    icon: 'locations.gym',
    description: 'Gut ausgestattetes Studio im Hafenviertel. Tageskarte oder Mitgliedschaft.',
    travelMinutes: 15,
    travelCost: 1.8,
    openHours: { from: 6, to: 23 },
  },
  {
    id: 'park',
    name: 'Stadtpark Rosental',
    icon: 'locations.park',
    description: 'Weitläufige Grünanlage mit Laufstrecke und Bänken.',
    travelMinutes: 10,
    travelCost: 0,
    openHours: null,
  },
  {
    id: 'city',
    name: 'Innenstadt',
    icon: 'locations.city',
    description: 'Fußgängerzone mit Geschäften, Cafés und viel Betrieb.',
    travelMinutes: 15,
    travelCost: 1.8,
    openHours: null,
  },
  {
    id: 'library',
    name: 'Stadtbibliothek',
    icon: 'locations.library',
    description: 'Ruhige Lernplätze und ein großer Bestand an Fachliteratur.',
    travelMinutes: 15,
    travelCost: 1.8,
    openHours: { from: 9, to: 20 },
  },
  {
    id: 'cafe',
    name: 'Café Morgenrot',
    icon: 'locations.cafe',
    description: 'Kleines Café mit gutem Kaffee - ein guter Ort, um Leute zu treffen.',
    travelMinutes: 12,
    travelCost: 1.8,
    openHours: { from: 8, to: 20 },
  },
  {
    id: 'workplace',
    name: 'Arbeitsplatz',
    icon: 'locations.work',
    description: 'Dort, wo du deine Schichten ableistest.',
    travelMinutes: 20,
    travelCost: 2.6,
    openHours: null,
  },
]);

/** @type {Record<string, typeof LOCATIONS[number]>} */
export const LOCATION_BY_ID = Object.freeze(
  Object.fromEntries(LOCATIONS.map((location) => [location.id, location])),
);

/** @param {string} id */
export function getLocation(id) {
  return LOCATION_BY_ID[id];
}
