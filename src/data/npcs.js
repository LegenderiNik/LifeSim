/**
 * NPC catalogue.
 *
 * Every NPC carries a fully specified `avatar` description. The
 * {@link AvatarFactory} turns that description into project-owned SVG markup -
 * no NPC is ever represented by initials or an emoji.
 *
 * `interests` are matched against activity categories: spending time on a
 * shared interest yields a relationship bonus.
 */
export const NPCS = Object.freeze([
  {
    id: 'npc_mila',
    firstName: 'Mila',
    lastName: 'Brandt',
    age: 24,
    gender: 'female',
    occupation: 'Studentin, jobbt im Café',
    bio: 'Aufgeweckt, redet gern und kennt jeden im Viertel. Trifft man fast immer im Café Morgenrot.',
    personality: { openness: 82, warmth: 78, reliability: 55, energy: 84 },
    interests: ['social', 'learning'],
    meetLocationIds: ['cafe', 'city'],
    discoveryWeight: 12,
    avatar: {
      skin: 1, hair: 'long', hairColor: 3, eyes: 1, clothing: 'tee',
      clothingColor: 5, accessory: 'earrings', facialHair: 'none', background: 0,
    },
  },
  {
    id: 'npc_jonas',
    firstName: 'Jonas',
    lastName: 'Keller',
    age: 27,
    gender: 'male',
    occupation: 'Lagerlogistiker',
    bio: 'Ruhig, verlässlich, packt immer mit an. Trainiert fünfmal die Woche im Pulsraum.',
    personality: { openness: 45, warmth: 66, reliability: 88, energy: 72 },
    interests: ['fitness', 'home'],
    meetLocationIds: ['gym', 'park'],
    discoveryWeight: 11,
    avatar: {
      skin: 2, hair: 'buzz', hairColor: 0, eyes: 2, clothing: 'hoodie',
      clothingColor: 1, accessory: 'none', facialHair: 'stubble', background: 1,
    },
  },
  {
    id: 'npc_aylin',
    firstName: 'Aylin',
    lastName: 'Demir',
    age: 31,
    gender: 'female',
    occupation: 'Softwareentwicklerin',
    bio: 'Analytisch und trocken-humorvoll. Kennt jede Abkürzung im Technikbereich.',
    personality: { openness: 70, warmth: 52, reliability: 84, energy: 58 },
    interests: ['learning', 'home'],
    meetLocationIds: ['library', 'cafe'],
    discoveryWeight: 9,
    avatar: {
      skin: 3, hair: 'bob', hairColor: 0, eyes: 2, clothing: 'shirt',
      clothingColor: 0, accessory: 'glasses', facialHair: 'none', background: 2,
    },
  },
  {
    id: 'npc_tobias',
    firstName: 'Tobias',
    lastName: 'Reinhardt',
    age: 42,
    gender: 'male',
    occupation: 'Abteilungsleiter',
    bio: 'Erfahren, direkt und gut vernetzt. Ein Kontakt, der beruflich Türen öffnen kann.',
    personality: { openness: 40, warmth: 48, reliability: 92, energy: 55 },
    interests: ['work', 'learning'],
    meetLocationIds: ['city', 'cafe'],
    discoveryWeight: 6,
    avatar: {
      skin: 1, hair: 'short', hairColor: 4, eyes: 0, clothing: 'blazer',
      clothingColor: 2, accessory: 'glasses', facialHair: 'moustache', background: 3,
    },
  },
  {
    id: 'npc_noor',
    firstName: 'Noor',
    lastName: 'Haddad',
    age: 23,
    gender: 'female',
    occupation: 'Grafikdesignerin',
    bio: 'Kreativ, spontan und immer auf der Suche nach der nächsten Idee. Zeichnet ständig.',
    personality: { openness: 91, warmth: 74, reliability: 48, energy: 76 },
    interests: ['learning', 'social'],
    meetLocationIds: ['cafe', 'city', 'park'],
    discoveryWeight: 10,
    avatar: {
      skin: 3, hair: 'curly', hairColor: 1, eyes: 2, clothing: 'sweater',
      clothingColor: 4, accessory: 'none', facialHair: 'none', background: 4,
    },
  },
  {
    id: 'npc_erik',
    firstName: 'Erik',
    lastName: 'Sandberg',
    age: 35,
    gender: 'male',
    occupation: 'Physiotherapeut',
    bio: 'Sportlich, geduldig, hört gut zu. Empfiehlt bei jedem Problem erst mal Bewegung.',
    personality: { openness: 62, warmth: 85, reliability: 79, energy: 80 },
    interests: ['fitness', 'social'],
    meetLocationIds: ['gym', 'park'],
    discoveryWeight: 9,
    avatar: {
      skin: 0, hair: 'undercut', hairColor: 2, eyes: 1, clothing: 'tee',
      clothingColor: 3, accessory: 'none', facialHair: 'beard', background: 5,
    },
  },
  {
    id: 'npc_hanna',
    firstName: 'Hanna',
    lastName: 'Voß',
    age: 58,
    gender: 'female',
    occupation: 'Bibliothekarin',
    bio: 'Belesen und herzlich. Weiß zu jedem Thema, welches Buch weiterhilft.',
    personality: { openness: 68, warmth: 88, reliability: 90, energy: 44 },
    interests: ['learning', 'home'],
    meetLocationIds: ['library'],
    discoveryWeight: 7,
    avatar: {
      skin: 0, hair: 'ponytail', hairColor: 5, eyes: 0, clothing: 'sweater',
      clothingColor: 6, accessory: 'glasses', facialHair: 'none', background: 6,
    },
  },
  {
    id: 'npc_deniz',
    firstName: 'Deniz',
    lastName: 'Özkan',
    age: 29,
    gender: 'diverse',
    occupation: 'Barkeeper:in & Musiker:in',
    bio: 'Nachtaktiv, humorvoll, kennt jede Band der Stadt. Immer für spontane Pläne zu haben.',
    personality: { openness: 88, warmth: 80, reliability: 42, energy: 90 },
    interests: ['social', 'home'],
    meetLocationIds: ['city', 'cafe'],
    discoveryWeight: 10,
    avatar: {
      skin: 2, hair: 'undercut', hairColor: 6, eyes: 2, clothing: 'shirt',
      clothingColor: 7, accessory: 'earrings', facialHair: 'stubble', background: 7,
    },
  },
]);

/** @type {Record<string, typeof NPCS[number]>} */
export const NPC_BY_ID = Object.freeze(Object.fromEntries(NPCS.map((npc) => [npc.id, npc])));

/** @param {string} id */
export function getNpc(id) {
  return NPC_BY_ID[id];
}
