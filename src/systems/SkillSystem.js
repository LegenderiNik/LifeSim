/**
 * Owns `state.skills`.
 *
 * Skills start at level 1 and cap at {@link SKILL_MAX_LEVEL}. The XP needed to
 * reach the next level grows geometrically, so late levels are a real
 * investment. Items can grant a multiplier on incoming XP (`studyBonus`).
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import { SKILL_MAX_LEVEL, SKILL_XP_BASE, SKILL_XP_GROWTH } from '../config/balance.js';
import { SKILLS, SKILL_BY_ID, SKILL_IDS } from '../data/skills.js';
import { clamp } from '../utils/math.js';

/**
 * XP required to advance from `level` to `level + 1`.
 * @param {number} level
 */
export function xpForNextLevel(level) {
  const safeLevel = clamp(level, 1, SKILL_MAX_LEVEL);
  return Math.round(SKILL_XP_BASE * SKILL_XP_GROWTH ** (safeLevel - 1));
}

export class SkillSystem extends System {
  static get id() {
    return 'skills';
  }

  init() {
    super.init();
    this.ensureSkills();
  }

  onStateReplaced() {
    this.ensureSkills();
  }

  /** Make sure every catalogue skill exists in the state (also after loads). */
  ensureSkills() {
    const levels = this.state.skills.levels;
    for (const id of SKILL_IDS) {
      if (!levels[id] || typeof levels[id] !== 'object') {
        levels[id] = { level: 1, xp: 0 };
      } else {
        levels[id].level = clamp(Math.floor(levels[id].level ?? 1), 1, SKILL_MAX_LEVEL);
        levels[id].xp = Math.max(0, levels[id].xp ?? 0);
      }
    }
  }

  // --------------------------------------------------------------- reading

  /** @param {string} skillId */
  getLevel(skillId) {
    return this.state.skills.levels[skillId]?.level ?? 1;
  }

  /** @param {string} skillId */
  getXp(skillId) {
    return this.state.skills.levels[skillId]?.xp ?? 0;
  }

  /**
   * Full view model for one skill.
   * @param {string} skillId
   */
  getSkill(skillId) {
    const definition = SKILL_BY_ID[skillId];
    if (!definition) return null;
    const entry = this.state.skills.levels[skillId] ?? { level: 1, xp: 0 };
    const required = xpForNextLevel(entry.level);
    const maxed = entry.level >= SKILL_MAX_LEVEL;
    return {
      ...definition,
      level: entry.level,
      xp: entry.xp,
      xpForNext: maxed ? 0 : required,
      progress: maxed ? 100 : clamp((entry.xp / required) * 100, 0, 100),
      maxed,
    };
  }

  /** View models for all skills, catalogue order. */
  getAll() {
    return SKILLS.map((skill) => this.getSkill(skill.id)).filter(Boolean);
  }

  /** Highest level reached across all skills. */
  getHighestLevel() {
    return SKILL_IDS.reduce((max, id) => Math.max(max, this.getLevel(id)), 1);
  }

  /** Number of skills at or above a level. */
  countAtLeast(level) {
    return SKILL_IDS.filter((id) => this.getLevel(id) >= level).length;
  }

  /**
   * Weighted average level, used for job application chances.
   * @param {Record<string, number>} weights skillId -> weight
   */
  weightedLevel(weights) {
    const entries = Object.entries(weights ?? {});
    if (!entries.length) return 0;
    const totalWeight = entries.reduce((sum, [, weight]) => sum + weight, 0);
    if (totalWeight <= 0) return 0;
    return entries.reduce((sum, [id, weight]) => sum + this.getLevel(id) * weight, 0) / totalWeight;
  }

  // --------------------------------------------------------------- writing

  /**
   * Grant XP to a skill.
   * @param {string} skillId
   * @param {number} amount raw XP before modifiers
   * @param {object} [options]
   * @param {number} [options.multiplier] extra multiplier (items, mood, …)
   * @param {string} [options.reason]
   * @returns {{gained:number, levelsGained:number, level:number}}
   */
  addXp(skillId, amount, { multiplier = 1, reason = 'Aktivität' } = {}) {
    const entry = this.state.skills.levels[skillId];
    if (!entry || !Number.isFinite(amount) || amount <= 0) {
      return { gained: 0, levelsGained: 0, level: this.getLevel(skillId) };
    }
    if (entry.level >= SKILL_MAX_LEVEL) {
      return { gained: 0, levelsGained: 0, level: entry.level };
    }

    const gained = Math.max(1, Math.round(amount * Math.max(0.1, multiplier)));
    entry.xp += gained;

    let levelsGained = 0;
    while (entry.level < SKILL_MAX_LEVEL && entry.xp >= xpForNextLevel(entry.level)) {
      entry.xp -= xpForNextLevel(entry.level);
      entry.level += 1;
      levelsGained += 1;
      this.bus.emit(EVENTS.SKILL_LEVEL_UP, {
        skillId,
        level: entry.level,
        label: SKILL_BY_ID[skillId]?.label ?? skillId,
      });
      const stats = this.game.get('statistics');
      if (stats) stats.increment('skillLevelsGained', 1);
    }
    if (entry.level >= SKILL_MAX_LEVEL) entry.xp = 0;

    this.bus.emit(EVENTS.SKILL_XP_GAINED, {
      skillId,
      gained,
      xp: entry.xp,
      level: entry.level,
      reason,
    });

    return { gained, levelsGained, level: entry.level };
  }

  /**
   * Apply a map of skill XP at once.
   * @param {Record<string, number>} map
   * @param {object} [options]
   */
  applyXpMap(map, options = {}) {
    if (!map) return;
    for (const [skillId, amount] of Object.entries(map)) {
      this.addXp(skillId, amount, options);
    }
  }
}
