/**
 * Builds character avatars as inline SVG.
 *
 * Everything here is drawn from scratch for this project: head, hair, eyes,
 * clothing and accessories are hand authored vector shapes that follow the
 * semi-flat art direction (soft shading, rounded silhouettes, no outlines
 * other than a subtle contact shade).
 *
 * Coordinate system: 120 x 120, head centred at (60, 54).
 */
import {
  ACCESSORIES,
  AVATAR_BACKGROUNDS,
  CLOTHING_COLORS,
  EYE_COLORS,
  HAIR_COLORS,
  SKIN_TONES,
  normaliseAppearance,
} from './appearance.js';
import { hashString } from '../../utils/rng.js';

const HEAD = { cx: 60, cy: 54, rx: 25, ry: 29 };

/* -------------------------------------------------------------------------- */
/* Hair                                                                        */
/* -------------------------------------------------------------------------- */

/**
 * Hair styles are described as two layers: `back` is drawn behind the head,
 * `front` in front of it.
 * @type {Record<string, (c: {base:string, shade:string}) => {back:string, front:string}>}
 */
const HAIR_RENDERERS = {
  bald: () => ({ back: '', front: '' }),

  buzz: (c) => ({
    back: '',
    front: `
      <path d="M35 53c0-17 11-28 25-28s25 11 25 28c0-6-6-11-25-11s-25 5-25 11z" fill="${c.base}"/>
      <path d="M35 53c0-17 11-28 25-28v6c-15 0-23 9-25 22z" fill="${c.shade}" opacity=".55"/>`,
  }),

  short: (c) => ({
    back: '',
    front: `
      <path d="M33 56c0-20 12-32 27-32s27 12 27 32c0-9-6-15-14-17-5 6-13 8-22 6-9-2-14 1-18 11z" fill="${c.base}"/>
      <path d="M33 56c0-20 12-32 27-32v7c-13 1-21 11-23 25z" fill="${c.shade}" opacity=".5"/>`,
  }),

  undercut: (c) => ({
    back: '',
    front: `
      <path d="M36 44c2-14 12-22 24-22s22 8 24 22c-4-6-12-9-24-9s-20 3-24 9z" fill="${c.base}"/>
      <path d="M36 52c1-4 3-7 6-9 6-4 30-4 36 0 3 2 5 5 6 9-2-3-6-5-11-5H47c-5 0-9 2-11 5z" fill="${c.shade}" opacity=".7"/>`,
  }),

  bob: (c) => ({
    back: `<path d="M31 52c0-19 13-30 29-30s29 11 29 30v22c0 5-4 8-9 7l-4-1c3-8 4-17 3-26H41c-1 9 0 18 3 26l-4 1c-5 1-9-2-9-7z" fill="${c.base}"/>`,
    front: `
      <path d="M33 55c0-20 12-32 27-32s27 12 27 32c-2-11-7-18-14-20-6 6-16 8-26 5-7-2-12 4-14 15z" fill="${c.base}"/>
      <path d="M33 55c0-20 12-32 27-32v7c-13 1-22 10-24 25z" fill="${c.shade}" opacity=".45"/>`,
  }),

  long: (c) => ({
    back: `<path d="M29 54c0-21 14-33 31-33s31 12 31 33v40c0 4-3 7-7 7h-6c4-14 5-31 3-47H39c-2 16-1 33 3 47h-6c-4 0-7-3-7-7z" fill="${c.base}"/>
      <path d="M29 54c0-21 14-33 31-33v8c-16 0-25 11-26 28z" fill="${c.shade}" opacity=".4"/>`,
    front: `
      <path d="M33 56c0-21 12-33 27-33s27 12 27 33c-3-13-8-21-16-23-7 7-19 9-29 5-5-2-8 5-9 18z" fill="${c.base}"/>`,
  }),

  curly: (c) => ({
    back: `<g fill="${c.base}">
        <circle cx="36" cy="40" r="11"/><circle cx="84" cy="40" r="11"/>
        <circle cx="34" cy="56" r="9"/><circle cx="86" cy="56" r="9"/>
      </g>`,
    front: `<g fill="${c.base}">
        <circle cx="45" cy="27" r="12"/><circle cx="60" cy="22" r="13"/><circle cx="75" cy="27" r="12"/>
        <circle cx="37" cy="36" r="10"/><circle cx="83" cy="36" r="10"/>
      </g>
      <path d="M48 20c7-4 17-4 24 0-8-1-16-1-24 0z" fill="${c.shade}" opacity=".6"/>`,
  }),

  ponytail: (c) => ({
    back: `
      <path d="M84 44c9 2 14 10 14 21 0 13-5 22-14 26-4 2-8-1-7-5 4-13 5-27 3-40z" fill="${c.base}"/>
      <path d="M84 44c9 2 14 10 14 21 0 5-1 9-2 13-1-15-5-26-12-34z" fill="${c.shade}" opacity=".55"/>`,
    front: `
      <path d="M33 55c0-20 12-32 27-32s27 12 27 32c-2-12-8-19-16-21-8 5-19 6-28 3-5-2-9 5-10 18z" fill="${c.base}"/>
      <circle cx="84" cy="43" r="7" fill="${c.shade}"/>`,
  }),
};

/* -------------------------------------------------------------------------- */
/* Clothing                                                                    */
/* -------------------------------------------------------------------------- */

/** @type {Record<string, (c: {base:string, shade:string}, skin: object) => string>} */
const CLOTHING_RENDERERS = {
  tee: (c) => `
    <path d="M60 88c-8 0-14-3-17-6-13 4-22 13-24 26l-1 12h84l-1-12c-2-13-11-22-24-26-3 3-9 6-17 6z" fill="${c.base}"/>
    <path d="M43 82c4 6 10 9 17 9s13-3 17-9l5 2c-4 8-12 13-22 13s-18-5-22-13z" fill="${c.shade}"/>`,

  shirt: (c, skin) => `
    <path d="M60 88c-8 0-14-3-17-6-13 4-22 13-24 26l-1 12h84l-1-12c-2-13-11-22-24-26-3 3-9 6-17 6z" fill="${c.base}"/>
    <path d="M53 82h14l-7 14z" fill="${skin.shade}"/>
    <path d="M43 82l10 2-8 12-6-11z" fill="#F1F3F7"/>
    <path d="M77 82l-10 2 8 12 6-11z" fill="#F1F3F7"/>
    <rect x="58" y="94" width="4" height="26" rx="2" fill="${c.shade}"/>`,

  hoodie: (c) => `
    <path d="M60 88c-8 0-14-3-17-6-14 4-23 13-25 26l-1 12h86l-1-12c-2-13-11-22-25-26-3 3-9 6-17 6z" fill="${c.base}"/>
    <path d="M42 80c5 8 11 12 18 12s13-4 18-12l6 3c-5 11-14 17-24 17s-19-6-24-17z" fill="${c.shade}"/>
    <rect x="56" y="96" width="3" height="16" rx="1.5" fill="#E7EBF2"/>
    <rect x="61" y="96" width="3" height="16" rx="1.5" fill="#E7EBF2"/>`,

  blazer: (c) => `
    <path d="M60 88c-8 0-14-3-17-6-13 4-22 13-24 26l-1 12h84l-1-12c-2-13-11-22-24-26-3 3-9 6-17 6z" fill="${c.shade}"/>
    <path d="M43 82l17 10 17-10 6 3-13 35h-20l-13-35z" fill="#E9EDF4"/>
    <path d="M43 82c6 3 11 8 15 15l-9 23-14-35z" fill="${c.base}"/>
    <path d="M77 82c-6 3-11 8-15 15l9 23 14-35z" fill="${c.base}"/>
    <rect x="57" y="100" width="6" height="20" rx="3" fill="${c.shade}"/>`,

  sweater: (c) => `
    <path d="M60 86c-9 0-15-3-18-7-13 4-22 13-24 27l-1 14h86l-1-14c-2-14-11-23-24-27-3 4-9 7-18 7z" fill="${c.base}"/>
    <path d="M42 79c5 7 11 10 18 10s13-3 18-10l4 3c-5 9-13 14-22 14s-17-5-22-14z" fill="${c.shade}"/>
    <path d="M24 106h72" stroke="${c.shade}" stroke-width="2" opacity=".5" fill="none"/>`,
};

/* -------------------------------------------------------------------------- */
/* Accessories & facial hair                                                   */
/* -------------------------------------------------------------------------- */

const ACCESSORY_RENDERERS = {
  none: () => '',
  glasses: () => `
    <g fill="none" stroke="#D6DDE8" stroke-width="2.2" opacity=".92">
      <rect x="42" y="47" width="15" height="12" rx="5"/>
      <rect x="63" y="47" width="15" height="12" rx="5"/>
      <path d="M57 53h6M42 51l-6 2M78 51l6 2" stroke-linecap="round"/>
    </g>`,
  earrings: () => `
    <g fill="#D8B65C"><circle cx="35" cy="60" r="3"/><circle cx="85" cy="60" r="3"/></g>`,
  beanie: () => `
    <path d="M34 44c0-16 11-26 26-26s26 10 26 26c0 3-2 5-5 5H39c-3 0-5-2-5-5z" fill="#3C4A63"/>
    <rect x="32" y="41" width="56" height="10" rx="5" fill="#4A5B78"/>
    <circle cx="60" cy="16" r="5" fill="#4A5B78"/>`,
};

const FACIAL_HAIR_RENDERERS = {
  none: () => '',
  stubble: (hair) => `
    <path d="M40 62c1 12 9 21 20 21s19-9 20-21c1 14-7 25-20 25s-21-11-20-25z" fill="${hair.base}" opacity=".28"/>`,
  moustache: (hair) => `
    <path d="M52 70c3-2 5-2 8-1 3-1 5-1 8 1-2 3-5 4-8 4s-6-1-8-4z" fill="${hair.base}"/>`,
  beard: (hair) => `
    <path d="M39 58c0 16 9 28 21 28s21-12 21-28c2 18-6 32-21 32S37 76 39 58z" fill="${hair.base}"/>
    <path d="M52 70c3-2 5-2 8-1 3-1 5-1 8 1-2 3-5 4-8 4s-6-1-8-4z" fill="${hair.shade}"/>`,
};

/* -------------------------------------------------------------------------- */
/* Factory                                                                     */
/* -------------------------------------------------------------------------- */

export class AvatarFactory {
  /**
   * Render an avatar.
   * @param {object} appearance
   * @param {object} [options]
   * @param {number} [options.size] rendered pixel size
   * @param {boolean} [options.background] draw the circular background disc
   * @param {string} [options.title] accessible title
   * @returns {string} SVG markup
   */
  static render(appearance, { size = 96, background = true, title = 'Charakter' } = {}) {
    const look = normaliseAppearance(appearance);
    const skin = SKIN_TONES[look.skin];
    const hair = HAIR_COLORS[look.hairColor];
    const eye = EYE_COLORS[look.eyes];
    const cloth = CLOTHING_COLORS[look.clothingColor];
    const bg = AVATAR_BACKGROUNDS[look.background];

    const hairRenderer = HAIR_RENDERERS[look.hair] ?? HAIR_RENDERERS.short;
    const hairLayers = hairRenderer(hair);
    const clothing = (CLOTHING_RENDERERS[look.clothing] ?? CLOTHING_RENDERERS.tee)(cloth, skin);
    const accessory = (ACCESSORY_RENDERERS[look.accessory] ?? ACCESSORY_RENDERERS.none)(hair);
    const facialHair = (FACIAL_HAIR_RENDERERS[look.facialHair] ?? FACIAL_HAIR_RENDERERS.none)(hair);
    const clipId = `av-clip-${Math.abs(hashString(JSON.stringify(look))).toString(36)}`;

    return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="${escapeAttribute(title)}" class="avatar-svg" xmlns="http://www.w3.org/2000/svg">
  <title>${escapeAttribute(title)}</title>
  <defs>
    <clipPath id="${clipId}"><circle cx="60" cy="60" r="60"/></clipPath>
  </defs>
  <g clip-path="url(#${clipId})">
    ${background ? `<rect width="120" height="120" fill="${bg.base}"/>
    <circle cx="60" cy="44" r="46" fill="${bg.glow}" opacity=".55"/>` : ''}
    ${hairLayers.back}
    ${clothing}
    <path d="M52 74h16v18c0 4-3 7-8 7s-8-3-8-7z" fill="${skin.shade}"/>
    <ellipse cx="${HEAD.cx}" cy="${HEAD.cy}" rx="${HEAD.rx}" ry="${HEAD.ry}" fill="${skin.base}"/>
    <path d="M60 25c14 0 25 13 25 29s-11 29-25 29c-4 0-8-1-11-3 10-1 18-13 18-27S70 27 60 25z" fill="${skin.shade}" opacity=".55"/>
    <ellipse cx="35" cy="58" rx="4.5" ry="6" fill="${skin.base}"/>
    <ellipse cx="85" cy="58" rx="4.5" ry="6" fill="${skin.base}"/>
    ${hairLayers.front}
    <g>
      <path d="M45 46c3-2 8-2 11 0" stroke="${hair.shade}" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      <path d="M64 46c3-2 8-2 11 0" stroke="${hair.shade}" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      <ellipse cx="50" cy="55" rx="4.6" ry="5" fill="#FFFFFF"/>
      <ellipse cx="70" cy="55" rx="4.6" ry="5" fill="#FFFFFF"/>
      <circle cx="50.5" cy="55.5" r="2.7" fill="${eye.base}"/>
      <circle cx="70.5" cy="55.5" r="2.7" fill="${eye.base}"/>
      <circle cx="51.4" cy="54.4" r="0.9" fill="#FFFFFF" opacity=".9"/>
      <circle cx="71.4" cy="54.4" r="0.9" fill="#FFFFFF" opacity=".9"/>
    </g>
    <path d="M60 58c-1 4-2 6-4 7 2 1 3 1 4 1" stroke="${skin.line}" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M53 71c4 3 10 3 14 0" stroke="${skin.line}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <ellipse cx="42" cy="64" rx="5" ry="3" fill="${skin.line}" opacity=".16"/>
    <ellipse cx="78" cy="64" rx="5" ry="3" fill="${skin.line}" opacity=".16"/>
    ${facialHair}
    ${accessory}
  </g>
</svg>`;
  }

  /**
   * Deterministic avatar for an NPC: uses the NPC's authored appearance.
   * @param {object} npc
   * @param {object} [options]
   */
  static renderNpc(npc, options = {}) {
    return AvatarFactory.render(npc?.avatar, {
      title: `${npc?.firstName ?? ''} ${npc?.lastName ?? ''}`.trim() || 'Person',
      ...options,
    });
  }
}

/** @param {string} value */
function escapeAttribute(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
