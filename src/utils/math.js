/** Pure numeric helpers. No game knowledge, no side effects. */

/**
 * Clamp a number into [min, max].
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return value < min ? min : value > max ? max : value;
}

/** Clamp into the 0-100 range used by needs and most stats. */
export function clamp100(value) {
  return clamp(value, 0, 100);
}

/**
 * Round to a fixed number of decimals without floating point noise.
 * @param {number} value
 * @param {number} [decimals]
 */
export function round(value, decimals = 0) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/** Round money to whole cents. */
export function roundMoney(value) {
  return round(value, 2);
}

/** Linear interpolation. */
export function lerp(a, b, t) {
  return a + (b - a) * clamp(t, 0, 1);
}

/**
 * Map a value from one range to another, clamped to the output range.
 */
export function mapRange(value, inMin, inMax, outMin, outMax) {
  if (inMax === inMin) return outMin;
  const t = (value - inMin) / (inMax - inMin);
  return clamp(outMin + t * (outMax - outMin), Math.min(outMin, outMax), Math.max(outMin, outMax));
}

/** Sum of an array, optionally via a selector. */
export function sum(list, selector = (x) => x) {
  return list.reduce((total, entry) => total + (selector(entry) || 0), 0);
}

/** Average of an array, 0 for empty input. */
export function average(list, selector = (x) => x) {
  if (!list.length) return 0;
  return sum(list, selector) / list.length;
}

/** Percentage of `value` within [0, max], clamped to 0-100. */
export function percent(value, max) {
  if (!max) return 0;
  return clamp((value / max) * 100, 0, 100);
}
