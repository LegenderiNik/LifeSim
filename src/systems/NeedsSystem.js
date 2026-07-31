/**
 * Owns `state.needs` and `state.body`.
 *
 * Responsibilities:
 * - passive decay driven by {@link EVENTS.TIME_TICK}
 * - cross-need interactions (hunger drags mood down, stress harms health, …)
 * - long term body values: fitness and nutrition
 * - collapse handling when energy is fully depleted
 *
 * Every write to a need goes through {@link NeedsSystem#modify} so that
 * clamping, statistics and change events stay in one place.
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import { NEED_IDS } from '../core/GameState.js';
import {
  COLLAPSE_HEALTH_PENALTY,
  COLLAPSE_SLEEP_HOURS,
  FITNESS_DECAY_PER_DAY,
  HEALTH_REGEN_PER_HOUR,
  MINUTES_PER_HOUR,
  MOOD_BASELINE_PULL_PER_HOUR,
  NEED_CRITICAL_THRESHOLD,
  NEED_DECAY_PER_HOUR,
  NEED_INTERACTIONS,
  NEED_LOW_THRESHOLD,
  NEED_MAX,
  NEED_MIN,
  NUTRITION_DECAY_PER_DAY,
  SLEEP_DECAY_MULTIPLIER,
  STRESS_CRITICAL_THRESHOLD,
  STRESS_HEALTH_DAMAGE_PER_HOUR,
  STRESS_HIGH_THRESHOLD,
  AGE_MODIFIERS,
} from '../config/balance.js';
import { clamp, clamp100, mapRange } from '../utils/math.js';

/** Mood is pulled towards this value when nothing else acts on it. */
const MOOD_BASELINE = 62;

export class NeedsSystem extends System {
  static get id() {
    return 'needs';
  }

  constructor(context) {
    super(context);
    this._collapsePending = false;
  }

  init() {
    super.init();
    this.subs.on(EVENTS.TIME_TICK, (payload) => this._onTick(payload));
    this.subs.on(EVENTS.TIME_ADVANCED, () => this._resolveCollapse());
    this.subs.on(EVENTS.DAY_CHANGED, () => this._onDayChanged());
  }

  // --------------------------------------------------------------- reading

  /** @param {string} needId */
  get(needId) {
    return this.state.needs[needId] ?? 0;
  }

  /** All needs as a shallow copy. */
  snapshot() {
    return { ...this.state.needs };
  }

  get fitness() {
    return this.state.body.fitness;
  }

  get nutrition() {
    return this.state.body.nutrition;
  }

  /**
   * Overall wellbeing 0-100 used by the dashboard and by performance maths.
   */
  get wellbeing() {
    const n = this.state.needs;
    const positive = (n.hunger + n.energy + n.hygiene + n.mood + n.health + n.social) / 6;
    const stressPenalty = mapRange(n.stress, 0, 100, 0, 22);
    return clamp100(positive - stressPenalty);
  }

  /** Needs currently below their warning threshold. */
  getCriticalNeeds() {
    const critical = [];
    for (const id of NEED_IDS) {
      const value = this.state.needs[id];
      if (id === 'stress') {
        if (value >= STRESS_CRITICAL_THRESHOLD) critical.push({ id, value, level: 'critical' });
        else if (value >= STRESS_HIGH_THRESHOLD) critical.push({ id, value, level: 'low' });
      } else if (value <= NEED_CRITICAL_THRESHOLD) {
        critical.push({ id, value, level: 'critical' });
      } else if (value <= NEED_LOW_THRESHOLD) {
        critical.push({ id, value, level: 'low' });
      }
    }
    return critical;
  }

  // --------------------------------------------------------------- writing

  /**
   * Change a single need.
   * @param {string} needId
   * @param {number} delta
   * @param {string} [reason]
   * @returns {number} the applied delta after clamping
   */
  modify(needId, delta, reason = 'unbekannt') {
    if (!NEED_IDS.includes(needId) || !Number.isFinite(delta) || delta === 0) return 0;
    const before = this.state.needs[needId];
    const after = clamp(before + delta, NEED_MIN, NEED_MAX);
    if (after === before) return 0;

    this.state.needs[needId] = after;
    this.bus.emit(EVENTS.PLAYER_NEED_CHANGED, {
      needId,
      value: after,
      previous: before,
      delta: after - before,
      reason,
    });

    this._checkThreshold(needId, before, after, reason);
    return after - before;
  }

  /**
   * Apply a map of need deltas at once.
   * @param {Record<string, number>} deltas
   * @param {string} [reason]
   */
  applyDeltas(deltas, reason = 'unbekannt') {
    if (!deltas) return;
    for (const [needId, delta] of Object.entries(deltas)) {
      this.modify(needId, delta, reason);
    }
  }

  /**
   * Change the long term fitness value.
   * @param {number} delta
   */
  modifyFitness(delta) {
    if (!Number.isFinite(delta) || delta === 0) return;
    const ceiling = this._ageModifier().fitnessCeiling;
    this.state.body.fitness = clamp(this.state.body.fitness + delta, 0, ceiling);
  }

  /**
   * Change the long term nutrition score.
   * @param {number} delta
   */
  modifyNutrition(delta) {
    if (!Number.isFinite(delta) || delta === 0) return;
    this.state.body.nutrition = clamp100(this.state.body.nutrition + delta);
  }

  // ------------------------------------------------------------ simulation

  /** @private */
  _onTick({ minutes, sleeping }) {
    const hours = minutes / MINUTES_PER_HOUR;
    if (hours <= 0) return;

    this._applyDecay(hours, sleeping);
    this._applyInteractions(hours);
    this._applyHealthDrift(hours);
  }

  /** @private */
  _applyDecay(hours, sleeping) {
    const ageFactor = this._ageModifier().energyFactor;
    for (const needId of NEED_IDS) {
      const base = NEED_DECAY_PER_HOUR[needId] ?? 0;
      if (base === 0) continue;
      const multiplier = sleeping ? (SLEEP_DECAY_MULTIPLIER[needId] ?? 1) : 1;
      let amount = base * multiplier * hours;
      // Older characters lose energy slightly faster.
      if (needId === 'energy' && ageFactor < 1) amount /= ageFactor;
      if (amount !== 0) this.modify(needId, -amount, 'Zeitverlauf');
    }

    // Mood drifts back to the baseline instead of decaying forever.
    const mood = this.state.needs.mood;
    if (Math.abs(mood - MOOD_BASELINE) > 0.5) {
      const direction = mood < MOOD_BASELINE ? 1 : -1;
      this.modify(
        'mood',
        direction * MOOD_BASELINE_PULL_PER_HOUR * hours,
        'Grundstimmung',
      );
    }
  }

  /** @private */
  _applyInteractions(hours) {
    for (const rule of NEED_INTERACTIONS) {
      const sourceValue = this.state.needs[rule.source];
      if (sourceValue === undefined) continue;
      if (sourceValue >= rule.below) continue;
      // Effect scales with how far below the threshold the need is.
      const severity = mapRange(sourceValue, rule.below, 0, 0.4, 1);
      this.modify(rule.target, rule.amount * severity * hours, rule.reason);
    }

    const stress = this.state.needs.stress;
    if (stress > STRESS_HIGH_THRESHOLD) {
      const severity = mapRange(stress, STRESS_HIGH_THRESHOLD, 100, 0.4, 1.4);
      this.modify('health', -STRESS_HEALTH_DAMAGE_PER_HOUR * severity * hours, 'Dauerstress');
    }
  }

  /** @private */
  _applyHealthDrift(hours) {
    const { fitness, nutrition } = this.state.body;
    // Health slowly regenerates when fitness and nutrition are good.
    const quality = (fitness * 0.45 + nutrition * 0.55) / 100; // 0-1
    const drift = (quality - 0.45) * HEALTH_REGEN_PER_HOUR * 2 * hours;
    if (drift !== 0) this.modify('health', drift, 'Lebensstil');
  }

  /** @private */
  _onDayChanged() {
    this.modifyFitness(-FITNESS_DECAY_PER_DAY);
    this.modifyNutrition(-NUTRITION_DECAY_PER_DAY);
  }

  /** @private */
  _checkThreshold(needId, before, after, reason) {
    const inverted = needId === 'stress';
    const crossedDown = inverted
      ? before < STRESS_CRITICAL_THRESHOLD && after >= STRESS_CRITICAL_THRESHOLD
      : before > NEED_CRITICAL_THRESHOLD && after <= NEED_CRITICAL_THRESHOLD;
    const crossedLow = inverted
      ? before < STRESS_HIGH_THRESHOLD && after >= STRESS_HIGH_THRESHOLD
      : before > NEED_LOW_THRESHOLD && after <= NEED_LOW_THRESHOLD;

    if (crossedDown || crossedLow) {
      this.bus.emit(EVENTS.PLAYER_NEED_CRITICAL, {
        needId,
        value: after,
        level: crossedDown ? 'critical' : 'low',
        reason,
      });
    }

    if (needId === 'energy' && after <= NEED_MIN && before > NEED_MIN) {
      this._collapsePending = true;
    }
  }

  /**
   * Called once per completed advance: if energy bottomed out the character
   * collapses and is forced into sleep.
   * @private
   */
  _resolveCollapse() {
    if (!this._collapsePending) return;
    this._collapsePending = false;
    if (this.state.needs.energy > NEED_MIN) return;

    this.modify('health', -COLLAPSE_HEALTH_PENALTY, 'Zusammenbruch');
    this.bus.emit(EVENTS.PLAYER_COLLAPSED, { hours: COLLAPSE_SLEEP_HOURS });

    const actions = this.game.get('actions');
    if (actions) actions.forceSleep(COLLAPSE_SLEEP_HOURS, 'Zusammenbruch');
  }

  /** @private */
  _ageModifier() {
    const age = this.state.player.age;
    let current = AGE_MODIFIERS[0];
    for (const bracket of AGE_MODIFIERS) {
      if (age >= bracket.from) current = bracket;
    }
    return current;
  }
}
