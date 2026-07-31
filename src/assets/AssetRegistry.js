/**
 * Central registry for every visual asset of the game.
 *
 * All assets are `.svg` files that live under `src/assets/` and were authored
 * for this project. They are bundled at build time via `import.meta.glob`, so
 * the game never performs a network request for a graphic and works fully
 * offline.
 *
 * Key derivation
 * --------------
 *   src/assets/icons/nav/dashboard.svg -> "nav.dashboard"
 *   src/assets/items/laptop.svg        -> "items.laptop"
 *   src/assets/housing/studio.svg      -> "housing.studio"
 *
 * The `icons/` folder is dropped from the key because it is an organisational
 * detail, not a namespace.
 *
 * Usage:
 *   AssetRegistry.markup('needs.hunger')     -> SVG string
 *   AssetRegistry.icon('nav.career', {size: 20}) -> HTMLElement
 */

/** @type {Record<string, string>} raw SVG markup keyed by file path */
const modules = import.meta.glob('./**/*.svg', { query: '?raw', import: 'default', eager: true });

/**
 * Aliases let several logical keys share one authored asset where the meaning
 * is identical. This is a deliberate design decision (visual consistency),
 * never a stand-in for a missing asset.
 * @type {Record<string, string>}
 */
const ALIASES = Object.freeze({
  'goals.job': 'nav.career',
  'goals.home': 'nav.housing',
  'goals.savings': 'ui.money',
  'goals.wealth': 'nav.finance',
  'goals.skill': 'nav.skills',
  'goals.allrounder': 'ui.sparkle',
  'goals.work': 'actions.work',
  'goals.promotion': 'events.promotion',
  'goals.income': 'ui.arrow_up',
  'goals.fitness': 'skills.fitness',
  'goals.friends': 'nav.social',
  'goals.health': 'needs.health',
  'goals.luxury': 'ui.star',
  'goals.network': 'skills.social',
  'goals.degree': 'education.certificate',
  'goals.qualified': 'education.type_vocational',
  'goals.academic': 'education.type_degree',
  'goals.learning': 'nav.education',
});

/**
 * Convert a glob path into a registry key.
 * @param {string} path e.g. "./icons/nav/dashboard.svg"
 */
function pathToKey(path) {
  return path
    .replace(/^\.\//, '')
    .replace(/\.svg$/, '')
    .replace(/^icons\//, '')
    .split('/')
    .join('.');
}

/** @type {Map<string, string>} */
const registry = new Map();
for (const [path, markup] of Object.entries(modules)) {
  registry.set(pathToKey(path), markup);
}

/** Keys that were requested but do not exist - reported once each. */
const missingReported = new Set();

function reportMissing(key) {
  if (missingReported.has(key)) return;
  missingReported.add(key);
  // eslint-disable-next-line no-console
  console.error(
    `[AssetRegistry] Unbekannter Asset-Key "${key}". ` +
      'Lege die Datei unter src/assets/ an (siehe docs/ART_DIRECTION.md).',
  );
}

/** Rendered when a key is missing, so the layout never collapses silently. */
const FALLBACK_MARKUP =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" ' +
  'stroke="currentColor" stroke-width="1.6" stroke-linecap="round">' +
  '<circle cx="12" cy="12" r="8.6" opacity=".5"/><path d="M12 8v5M12 16h.01"/></svg>';

export const AssetRegistry = {
  /**
   * @param {string} key
   * @returns {boolean}
   */
  has(key) {
    return registry.has(ALIASES[key] ?? key);
  },

  /**
   * Raw SVG markup for a key.
   * @param {string} key
   * @returns {string}
   */
  markup(key) {
    const resolved = ALIASES[key] ?? key;
    const found = registry.get(resolved);
    if (!found) {
      reportMissing(key);
      return FALLBACK_MARKUP;
    }
    return found;
  },

  /**
   * Build an inline icon element.
   * @param {string} key
   * @param {object} [options]
   * @param {number} [options.size] pixel size (square)
   * @param {string} [options.className] extra classes on the wrapper
   * @param {string} [options.title] accessible label; omit for decorative icons
   * @returns {HTMLElement}
   */
  icon(key, { size = 20, className = '', title = '' } = {}) {
    const host = document.createElement('span');
    host.className = ['icon', className].filter(Boolean).join(' ');
    host.style.setProperty('--icon-size', `${size}px`);
    host.innerHTML = this.markup(key);
    if (title) {
      host.setAttribute('role', 'img');
      host.setAttribute('aria-label', title);
    } else {
      host.setAttribute('aria-hidden', 'true');
    }
    return host;
  },

  /**
   * Build an illustration element (housing, branding, larger art).
   * @param {string} key
   * @param {object} [options]
   * @param {string} [options.className]
   * @param {string} [options.title]
   */
  illustration(key, { className = '', title = '' } = {}) {
    const host = document.createElement('div');
    host.className = ['illustration', className].filter(Boolean).join(' ');
    host.innerHTML = this.markup(key);
    if (title) {
      host.setAttribute('role', 'img');
      host.setAttribute('aria-label', title);
    } else {
      host.setAttribute('aria-hidden', 'true');
    }
    return host;
  },

  /** All registered keys, sorted. */
  keys() {
    return [...registry.keys(), ...Object.keys(ALIASES)].sort();
  },

  /** Number of authored asset files (aliases excluded). */
  get size() {
    return registry.size;
  },

  /** Keys grouped by their namespace - used by the debug overlay. */
  byNamespace() {
    /** @type {Record<string, string[]>} */
    const groups = {};
    for (const key of registry.keys()) {
      const namespace = key.split('.')[0];
      (groups[namespace] ??= []).push(key);
    }
    return groups;
  },
};

export default AssetRegistry;
