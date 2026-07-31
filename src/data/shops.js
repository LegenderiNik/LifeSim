/**
 * Shops.
 *
 * A shop never lists its products itself - it declares which item categories
 * it sells and the ShopSystem resolves the catalogue from `items.js` /
 * `foods.js` via each product's `shopIds`. This keeps the UI free of content.
 */
export const SHOPS = Object.freeze([
  {
    id: 'supermarket',
    name: 'NordMarkt',
    tagline: 'Lebensmittel & Alltag',
    logo: 'branding.nordmarkt',
    icon: 'locations.shop_supermarket',
    description:
      'Der Supermarkt um die Ecke. Frische Lebensmittel, Zutaten und alles für den täglichen Bedarf.',
    locationId: 'city',
    openHours: { from: 7, to: 21 },
    accentVar: '--accent-green',
    categories: ['food'],
  },
  {
    id: 'diner',
    name: 'Bistro Anker',
    tagline: 'Fertig zubereitet',
    logo: 'branding.anker',
    icon: 'locations.shop_diner',
    description:
      'Schnelle Küche und hochwertige To-go-Gerichte. Teurer als selbst kochen, dafür sofort verfügbar.',
    locationId: 'city',
    openHours: { from: 10, to: 23 },
    accentVar: '--accent-amber',
    categories: ['food'],
  },
  {
    id: 'drugstore',
    name: 'Vitalis Drogerie',
    tagline: 'Pflege & Gesundheit',
    logo: 'branding.vitalis',
    icon: 'locations.shop_drugstore',
    description: 'Körperpflege, Hygieneartikel und alles rund um die eigene Gesundheit.',
    locationId: 'city',
    openHours: { from: 8, to: 20 },
    accentVar: '--accent-teal',
    categories: ['hygiene'],
  },
  {
    id: 'clothing',
    name: 'Fadenwerk Mode',
    tagline: 'Kleidung für jeden Anlass',
    logo: 'branding.fadenwerk',
    icon: 'locations.shop_clothing',
    description: 'Vom Alltagsoutfit bis zum Business-Anzug. Gutes Auftreten öffnet Türen.',
    locationId: 'city',
    openHours: { from: 10, to: 20 },
    accentVar: '--accent-violet',
    categories: ['clothing'],
  },
  {
    id: 'electronics',
    name: 'Voltstadt Elektronik',
    tagline: 'Technik & Unterhaltung',
    logo: 'branding.voltstadt',
    icon: 'locations.shop_electronics',
    description: 'Rechner, Fernseher, Audio. Teure Anschaffungen mit langfristigem Nutzen.',
    locationId: 'city',
    openHours: { from: 10, to: 20 },
    accentVar: '--accent-blue',
    categories: ['electronics'],
  },
  {
    id: 'sports',
    name: 'Aktivum Sport',
    tagline: 'Ausrüstung & Bewegung',
    logo: 'branding.aktivum',
    icon: 'locations.shop_sports',
    description: 'Sportbekleidung, Trainingsgeräte und Fahrräder für ein aktives Leben.',
    locationId: 'city',
    openHours: { from: 10, to: 20 },
    accentVar: '--accent-green',
    categories: ['clothing', 'lifestyle'],
  },
  {
    id: 'leisure',
    name: 'Kulturkiosk',
    tagline: 'Bücher, Spiele & Wohnen',
    logo: 'branding.kulturkiosk',
    icon: 'locations.shop_leisure',
    description: 'Fachbücher, Romane, Brettspiele und kleine Dinge, die eine Wohnung wohnlich machen.',
    locationId: 'city',
    openHours: { from: 9, to: 19 },
    accentVar: '--accent-pink',
    categories: ['books', 'lifestyle'],
  },
]);

/** @type {Record<string, typeof SHOPS[number]>} */
export const SHOP_BY_ID = Object.freeze(Object.fromEntries(SHOPS.map((shop) => [shop.id, shop])));

/** @param {string} id */
export function getShop(id) {
  return SHOP_BY_ID[id];
}
