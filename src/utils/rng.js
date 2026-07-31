/**
 * Deterministic, seedable pseudo random number generator (mulberry32).
 *
 * The whole simulation draws randomness from a single seeded RNG stored in the
 * game state. This makes runs reproducible, saves round-trippable and tests
 * stable - `Math.random()` must not be used inside systems.
 */
export class RNG {
  /** @param {number} [seed] */
  constructor(seed = Date.now() >>> 0) {
    this.seed = seed >>> 0;
    this._state = this.seed;
    this.calls = 0;
  }

  /** @returns {number} float in [0, 1) */
  next() {
    this.calls += 1;
    this._state = (this._state + 0x6d2b79f5) >>> 0;
    let t = this._state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** @returns {number} float in [min, max) */
  float(min, max) {
    return min + this.next() * (max - min);
  }

  /** @returns {number} integer in [min, max] (inclusive) */
  int(min, max) {
    return Math.floor(this.float(min, max + 1));
  }

  /** @param {number} probability 0-1 */
  chance(probability) {
    return this.next() < probability;
  }

  /**
   * Pick a random element.
   * @template T
   * @param {T[]} list
   * @returns {T|undefined}
   */
  pick(list) {
    if (!Array.isArray(list) || list.length === 0) return undefined;
    return list[this.int(0, list.length - 1)];
  }

  /**
   * Weighted pick.
   * @template T
   * @param {T[]} list
   * @param {(item: T) => number} weightOf
   * @returns {T|undefined}
   */
  weightedPick(list, weightOf) {
    const weights = list.map((item) => Math.max(0, weightOf(item) || 0));
    const total = weights.reduce((a, b) => a + b, 0);
    if (total <= 0) return undefined;
    let roll = this.next() * total;
    for (let i = 0; i < list.length; i += 1) {
      roll -= weights[i];
      if (roll <= 0) return list[i];
    }
    return list[list.length - 1];
  }

  /**
   * Fisher-Yates shuffle returning a new array.
   * @template T
   * @param {T[]} list
   * @returns {T[]}
   */
  shuffle(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = this.int(0, i);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /** Serialise for the save game. */
  toJSON() {
    return { seed: this.seed, state: this._state, calls: this.calls };
  }

  /** @param {{seed:number,state:number,calls:number}} data */
  static fromJSON(data) {
    const rng = new RNG(data?.seed ?? Date.now());
    if (Number.isFinite(data?.state)) rng._state = data.state >>> 0;
    if (Number.isFinite(data?.calls)) rng.calls = data.calls;
    return rng;
  }
}

/**
 * Create a stable 32 bit hash from a string. Used to derive per-entity seeds
 * (e.g. deterministic NPC avatars).
 * @param {string} text
 */
export function hashString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
