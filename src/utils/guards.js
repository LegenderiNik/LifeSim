/**
 * Validation and defensive helpers.
 *
 * Systems use these instead of throwing on player-facing failures: gameplay
 * rules return a {@link Result} so the UI can show a reason, while genuine
 * programming errors still throw.
 */

/**
 * @typedef {{ok: true, value?: any}|{ok: false, reason: string, code?: string}} Result
 */

/**
 * @param {any} [value]
 * @returns {Result}
 */
export function ok(value = undefined) {
  return { ok: true, value };
}

/**
 * @param {string} reason Human readable, German, shown in the UI.
 * @param {string} [code] Stable machine code for tests.
 * @returns {Result}
 */
export function fail(reason, code = 'failed') {
  return { ok: false, reason, code };
}

/** @param {unknown} value */
export function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** @param {unknown} value */
export function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

/** @param {unknown} value */
export function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Read a number from untrusted data (e.g. a save file).
 * @param {unknown} value
 * @param {number} fallback
 */
export function toNumber(value, fallback = 0) {
  const parsed = typeof value === 'string' ? Number(value) : value;
  return isFiniteNumber(parsed) ? parsed : fallback;
}

/**
 * Read a string from untrusted data.
 * @param {unknown} value
 * @param {string} fallback
 */
export function toStringSafe(value, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

/** Read an array from untrusted data. */
export function toArray(value, fallback = []) {
  return Array.isArray(value) ? value : fallback;
}

/** Read a boolean from untrusted data. */
export function toBoolean(value, fallback = false) {
  return typeof value === 'boolean' ? value : fallback;
}

/**
 * Assert a genuine programming invariant. Throws - never use for game rules.
 * @param {unknown} condition
 * @param {string} message
 */
export function invariant(condition, message) {
  if (!condition) throw new Error(`[LifeSim] Invariant violated: ${message}`);
}

/**
 * Sanitise a free text field coming from the character creator.
 * @param {unknown} value
 * @param {number} maxLength
 */
export function sanitizeName(value, maxLength = 24) {
  return toStringSafe(value, '')
    .replace(/[<>{}[\]\\/]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}
