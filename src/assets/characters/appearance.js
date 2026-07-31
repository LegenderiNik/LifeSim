/**
 * Appearance model for player and NPC avatars.
 *
 * An appearance is a plain, serialisable description. The {@link AvatarFactory}
 * turns it into SVG markup that is composed exclusively from shapes authored
 * for this project - there is no external character asset anywhere.
 *
 * All palettes follow docs/ART_DIRECTION.md.
 */

/** Skin tones: [base, shade, blush]. */
export const SKIN_TONES = Object.freeze([
  { id: 0, base: '#F4D7C0', shade: '#E3BFA2', line: '#B98F70' },
  { id: 1, base: '#E9C3A2', shade: '#D3A681', line: '#A87A55' },
  { id: 2, base: '#CE9A6E', shade: '#B47E54', line: '#8A5B36' },
  { id: 3, base: '#A96F49', shade: '#8E5936', line: '#6A3F24' },
  { id: 4, base: '#7A4A30', shade: '#653A24', line: '#472616' },
]);

/** Hair colours: [base, shade]. */
export const HAIR_COLORS = Object.freeze([
  { id: 0, base: '#2A2530', shade: '#1B1822' },
  { id: 1, base: '#4E3325', shade: '#3A2419' },
  { id: 2, base: '#7C5230', shade: '#5E3D23' },
  { id: 3, base: '#C09551', shade: '#9E7639' },
  { id: 4, base: '#8E9298', shade: '#71757B' },
  { id: 5, base: '#D8D3CB', shade: '#B4AEA5' },
  { id: 6, base: '#7A4CC6', shade: '#5E37A0' },
]);

export const EYE_COLORS = Object.freeze([
  { id: 0, base: '#4E6C8C' },
  { id: 1, base: '#57855F' },
  { id: 2, base: '#5A4331' },
]);

/** Clothing colours drawn from the UI accent palette. */
export const CLOTHING_COLORS = Object.freeze([
  { id: 0, base: '#3E6DB5', shade: '#31578F' },
  { id: 1, base: '#2E7D74', shade: '#23615A' },
  { id: 2, base: '#3A4453', shade: '#2C343F' },
  { id: 3, base: '#5D7C46', shade: '#496236' },
  { id: 4, base: '#A6603F', shade: '#844C31' },
  { id: 5, base: '#8C4A73', shade: '#6E3A5A' },
  { id: 6, base: '#6E5AA8', shade: '#574788' },
  { id: 7, base: '#B08B3E', shade: '#8C6E30' },
]);

/** Avatar background discs. */
export const AVATAR_BACKGROUNDS = Object.freeze([
  { id: 0, base: '#1F2A3A', glow: '#2C3B51' },
  { id: 1, base: '#22303A', glow: '#2E4250' },
  { id: 2, base: '#262A3C', glow: '#353A53' },
  { id: 3, base: '#2A2735', glow: '#3A374A' },
  { id: 4, base: '#1E3134', glow: '#2A4448' },
  { id: 5, base: '#332A28', glow: '#473A36' },
  { id: 6, base: '#25313A', glow: '#334350' },
  { id: 7, base: '#2C2436', glow: '#3E3350' },
]);

export const HAIR_STYLES = Object.freeze([
  'bald', 'buzz', 'short', 'undercut', 'bob', 'long', 'curly', 'ponytail',
]);

export const CLOTHING_STYLES = Object.freeze(['tee', 'shirt', 'hoodie', 'blazer', 'sweater']);

export const ACCESSORIES = Object.freeze(['none', 'glasses', 'earrings', 'beanie']);

export const FACIAL_HAIR = Object.freeze(['none', 'stubble', 'moustache', 'beard']);

/** Human readable labels for the character creator. */
export const APPEARANCE_LABELS = Object.freeze({
  hair: {
    bald: 'Glatze', buzz: 'Kurzhaarschnitt', short: 'Kurz', undercut: 'Undercut',
    bob: 'Bob', long: 'Lang', curly: 'Lockig', ponytail: 'Zopf',
  },
  clothing: {
    tee: 'T-Shirt', shirt: 'Hemd', hoodie: 'Hoodie', blazer: 'Sakko', sweater: 'Pullover',
  },
  accessory: {
    none: 'Keins', glasses: 'Brille', earrings: 'Ohrringe', beanie: 'Mütze',
  },
  facialHair: {
    none: 'Keiner', stubble: 'Dreitagebart', moustache: 'Schnurrbart', beard: 'Vollbart',
  },
});

const DEFAULT_APPEARANCE = Object.freeze({
  skin: 1,
  hair: 'short',
  hairColor: 1,
  eyes: 0,
  clothing: 'tee',
  clothingColor: 0,
  accessory: 'none',
  facialHair: 'none',
  background: 0,
});

/**
 * Clamp an index into a palette.
 * @param {unknown} value
 * @param {ReadonlyArray<unknown>} palette
 * @param {number} fallback
 */
function paletteIndex(value, palette, fallback) {
  const index = Number(value);
  if (!Number.isInteger(index) || index < 0 || index >= palette.length) return fallback;
  return index;
}

/**
 * Repair an appearance object coming from a save file or user input.
 * @param {object} appearance
 * @returns {object}
 */
export function normaliseAppearance(appearance) {
  const source = appearance && typeof appearance === 'object' ? appearance : {};
  return {
    skin: paletteIndex(source.skin, SKIN_TONES, DEFAULT_APPEARANCE.skin),
    hair: HAIR_STYLES.includes(source.hair) ? source.hair : DEFAULT_APPEARANCE.hair,
    hairColor: paletteIndex(source.hairColor, HAIR_COLORS, DEFAULT_APPEARANCE.hairColor),
    eyes: paletteIndex(source.eyes, EYE_COLORS, DEFAULT_APPEARANCE.eyes),
    clothing: CLOTHING_STYLES.includes(source.clothing)
      ? source.clothing
      : DEFAULT_APPEARANCE.clothing,
    clothingColor: paletteIndex(
      source.clothingColor,
      CLOTHING_COLORS,
      DEFAULT_APPEARANCE.clothingColor,
    ),
    accessory: ACCESSORIES.includes(source.accessory)
      ? source.accessory
      : DEFAULT_APPEARANCE.accessory,
    facialHair: FACIAL_HAIR.includes(source.facialHair)
      ? source.facialHair
      : DEFAULT_APPEARANCE.facialHair,
    background: paletteIndex(source.background, AVATAR_BACKGROUNDS, DEFAULT_APPEARANCE.background),
  };
}

/**
 * Roll a random appearance.
 * @param {import('../../utils/rng.js').RNG} rng
 * @param {string} [gender] biases hair and facial hair, never restricts
 */
export function createRandomAppearance(rng, gender = 'diverse') {
  const feminineHair = ['bob', 'long', 'curly', 'ponytail', 'short'];
  const masculineHair = ['buzz', 'short', 'undercut', 'curly', 'bald'];
  const pool =
    gender === 'female' ? feminineHair : gender === 'male' ? masculineHair : HAIR_STYLES;

  return normaliseAppearance({
    skin: rng.int(0, SKIN_TONES.length - 1),
    hair: rng.pick(pool),
    hairColor: rng.int(0, HAIR_COLORS.length - 1),
    eyes: rng.int(0, EYE_COLORS.length - 1),
    clothing: rng.pick(CLOTHING_STYLES),
    clothingColor: rng.int(0, CLOTHING_COLORS.length - 1),
    accessory: rng.chance(0.35) ? rng.pick(['glasses', 'earrings', 'beanie']) : 'none',
    facialHair:
      gender === 'male' && rng.chance(0.5)
        ? rng.pick(['stubble', 'moustache', 'beard'])
        : rng.chance(0.08)
          ? 'stubble'
          : 'none',
    background: rng.int(0, AVATAR_BACKGROUNDS.length - 1),
  });
}
