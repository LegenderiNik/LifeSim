/**
 * Owns `state.relationships`.
 *
 * Version 0.1.0 models friendships only. The data shape already carries a
 * `type` field ('friendship') so romantic relationships can be added in a
 * later version without a save migration of the relationship records
 * themselves (see ROADMAP.md, v0.3.0).
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import {
  RELATIONSHIP_DECAY_PER_DAY,
  RELATIONSHIP_GRACE_DAYS,
  RELATIONSHIP_MAX,
  RELATIONSHIP_MIN,
  RELATIONSHIP_STAGES,
  SOCIALISING_MEET_CHANCE,
} from '../config/balance.js';
import { NPCS, getNpc } from '../data/npcs.js';
import { fail, ok } from '../utils/guards.js';
import { clamp, mapRange } from '../utils/math.js';

/**
 * Resolve the relationship stage for a friendship value.
 * @param {number} value
 */
export function stageForValue(value) {
  let current = RELATIONSHIP_STAGES[0];
  for (const stage of RELATIONSHIP_STAGES) {
    if (value >= stage.min) current = stage;
  }
  return current;
}

export class RelationshipSystem extends System {
  static get id() {
    return 'relationships';
  }

  init() {
    super.init();
    this.subs.on(EVENTS.DAY_CHANGED, (payload) => this._onDayChanged(payload));
  }

  // --------------------------------------------------------------- reading

  /** @param {string} npcId */
  knows(npcId) {
    return Boolean(this.state.relationships.known[npcId]);
  }

  /** @param {string} npcId */
  getValue(npcId) {
    return this.state.relationships.known[npcId]?.value ?? 0;
  }

  /**
   * Full view model of one known NPC.
   * @param {string} npcId
   */
  get(npcId) {
    const record = this.state.relationships.known[npcId];
    const npc = getNpc(npcId);
    if (!record || !npc) return null;
    const stage = stageForValue(record.value);
    return {
      ...npc,
      ...record,
      stage: stage.id,
      stageLabel: stage.label,
      fullName: `${npc.firstName} ${npc.lastName}`,
    };
  }

  /** All known NPCs, strongest relationship first. */
  list() {
    return Object.keys(this.state.relationships.known)
      .map((npcId) => this.get(npcId))
      .filter(Boolean)
      .sort((a, b) => b.value - a.value);
  }

  /** NPCs not met yet. */
  listUnknown() {
    return NPCS.filter((npc) => !this.knows(npc.id));
  }

  /**
   * Number of relationships at or above a stage.
   * @param {string} stageId
   */
  countAtStage(stageId) {
    const target = RELATIONSHIP_STAGES.findIndex((stage) => stage.id === stageId);
    if (target < 0) return 0;
    return this.list().filter((entry) => {
      const index = RELATIONSHIP_STAGES.findIndex((stage) => stage.id === entry.stage);
      return index >= target;
    }).length;
  }

  /** The strongest relationship, or null. */
  getBest() {
    return this.list()[0] ?? null;
  }

  /** The weakest relationship, or null. */
  getWorst() {
    const all = this.list();
    return all.length ? all[all.length - 1] : null;
  }

  // --------------------------------------------------------------- writing

  /**
   * Introduce an NPC to the player.
   * @param {string} npcId
   * @param {number} [startValue]
   * @returns {import('../utils/guards.js').Result}
   */
  meet(npcId, startValue = 8) {
    const npc = getNpc(npcId);
    if (!npc) return fail('Diese Person existiert nicht.', 'unknown_npc');
    if (this.knows(npcId)) return fail('Ihr kennt euch bereits.', 'already_known');

    const time = this.game.get('time');
    const today = time ? time.absoluteDay : 0;
    this.state.relationships.known[npcId] = {
      npcId,
      type: 'friendship',
      value: clamp(startValue, RELATIONSHIP_MIN, RELATIONSHIP_MAX),
      metDay: today,
      lastInteractionDay: today,
      interactions: 0,
    };
    if (!this.state.world.metNpcIds.includes(npcId)) this.state.world.metNpcIds.push(npcId);

    const stats = this.game.get('statistics');
    if (stats) stats.increment('npcsMet', 1);

    this.bus.emit(EVENTS.RELATIONSHIP_MET, { npcId, npc, value: startValue });
    return ok({ npc });
  }

  /**
   * Try to meet somebody new - used by the "Leute kennenlernen" action.
   * @param {object} [options]
   * @param {string} [options.locationId] prefers NPCs that frequent this place
   * @param {boolean} [options.guaranteed] skip the chance roll
   * @returns {object|null} the NPC that was met, or null
   */
  meetSomebodyNew({ locationId = null, guaranteed = false } = {}) {
    const unknown = this.listUnknown();
    if (unknown.length === 0) return null;

    // The very first contact always succeeds: spending an afternoon and money
    // only to be told "nobody today" is a bad first experience.
    const isFirstContact = Object.keys(this.state.relationships.known).length === 0;

    if (!guaranteed && !isFirstContact) {
      const skills = this.game.get('skills');
      const socialLevel = skills?.getLevel('social') ?? 1;
      const chance = clamp(
        SOCIALISING_MEET_CHANCE + mapRange(socialLevel, 1, 10, 0, 0.3),
        0.1,
        0.96,
      );
      if (!this.state.rng.chance(chance)) return null;
    }

    const candidate = this.state.rng.weightedPick(unknown, (npc) => {
      const base = npc.discoveryWeight ?? 5;
      const locationBonus = locationId && npc.meetLocationIds?.includes(locationId) ? 2.5 : 1;
      return base * locationBonus;
    });
    if (!candidate) return null;

    const result = this.meet(candidate.id);
    return result.ok ? candidate : null;
  }

  /**
   * Spend time with somebody.
   * @param {string} npcId
   * @param {object} [options]
   * @param {number} [options.weight] scales the gain (1 = full interaction)
   * @param {string} [options.activityCategory] shared interest bonus
   * @returns {import('../utils/guards.js').Result}
   */
  interact(npcId, { weight = 1, activityCategory = 'social' } = {}) {
    const record = this.state.relationships.known[npcId];
    const npc = getNpc(npcId);
    if (!record || !npc) return fail('Diese Person kennst du noch nicht.', 'unknown_npc');

    const skills = this.game.get('skills');
    const needs = this.game.get('needs');
    const inventory = this.game.get('inventory');
    const time = this.game.get('time');

    const socialLevel = skills?.getLevel('social') ?? 1;
    const moodFactor = mapRange(needs?.get('mood') ?? 60, 0, 100, 0.7, 1.25);
    const hygieneFactor = mapRange(needs?.get('hygiene') ?? 70, 0, 100, 0.6, 1.1);
    const sharedInterest = npc.interests?.includes(activityCategory) ? 1.3 : 1;
    const itemBonus = 1 + (inventory?.getModifier('socialBonus') ?? 0);
    const warmth = mapRange(npc.personality?.warmth ?? 60, 0, 100, 0.8, 1.2);

    // Diminishing returns: the closer you already are, the harder it gets.
    const closenessPenalty = mapRange(record.value, 0, RELATIONSHIP_MAX, 1.15, 0.45);

    const base = 6 + socialLevel * 0.9;
    const gain =
      base * weight * moodFactor * hygieneFactor * sharedInterest * itemBonus * warmth *
      closenessPenalty;

    return this.modify(npcId, gain, 'Gemeinsame Zeit', {
      countsAsInteraction: true,
      today: time ? time.absoluteDay : 0,
    });
  }

  /**
   * Change a relationship value.
   * @param {string} npcId
   * @param {number} delta
   * @param {string} [reason]
   * @param {object} [options]
   */
  modify(npcId, delta, reason = 'Ereignis', { countsAsInteraction = false, today = null } = {}) {
    const record = this.state.relationships.known[npcId];
    if (!record) return fail('Diese Person kennst du noch nicht.', 'unknown_npc');
    if (!Number.isFinite(delta) || delta === 0) return ok({ value: record.value });

    const before = record.value;
    const beforeStage = stageForValue(before);
    record.value = clamp(before + delta, RELATIONSHIP_MIN, RELATIONSHIP_MAX);
    const afterStage = stageForValue(record.value);

    if (countsAsInteraction) {
      record.interactions += 1;
      const time = this.game.get('time');
      record.lastInteractionDay = today ?? (time ? time.absoluteDay : record.lastInteractionDay);
      const stats = this.game.get('statistics');
      if (stats) stats.increment('socialInteractions', 1);
    }

    this.bus.emit(EVENTS.RELATIONSHIP_CHANGED, {
      npcId,
      value: record.value,
      delta: record.value - before,
      reason,
    });

    if (afterStage.id !== beforeStage.id) {
      this.bus.emit(EVENTS.RELATIONSHIP_STAGE_CHANGED, {
        npcId,
        stage: afterStage.id,
        stageLabel: afterStage.label,
        improved: record.value > before,
        npc: getNpc(npcId),
      });
    }

    return ok({ value: record.value, gained: record.value - before, stage: afterStage.id });
  }

  /**
   * Apply a relationship change to a target selected by role.
   * @param {'best'|'worst'|'random'} target
   * @param {number} delta
   */
  modifyTarget(target, delta, reason = 'Ereignis') {
    const all = this.list();
    if (!all.length) return fail('Du kennst noch niemanden.', 'no_relationships');
    let chosen = null;
    if (target === 'best') chosen = all[0];
    else if (target === 'worst') chosen = all[all.length - 1];
    else chosen = this.state.rng.pick(all);
    if (!chosen) return fail('Keine Person gefunden.', 'no_relationships');
    return this.modify(chosen.npcId, delta, reason);
  }

  // ------------------------------------------------------------ simulation

  /** @private */
  _onDayChanged({ absoluteDay }) {
    for (const record of Object.values(this.state.relationships.known)) {
      const idleDays = absoluteDay - (record.lastInteractionDay ?? absoluteDay);
      if (idleDays <= RELATIONSHIP_GRACE_DAYS) continue;
      const before = record.value;
      record.value = clamp(
        record.value - RELATIONSHIP_DECAY_PER_DAY,
        RELATIONSHIP_MIN,
        RELATIONSHIP_MAX,
      );
      if (record.value !== before) {
        this.bus.emit(EVENTS.RELATIONSHIP_CHANGED, {
          npcId: record.npcId,
          value: record.value,
          delta: record.value - before,
          reason: 'Kein Kontakt',
        });
      }
    }
  }
}
