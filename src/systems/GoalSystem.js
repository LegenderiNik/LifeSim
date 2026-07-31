/**
 * Owns `state.goals`.
 *
 * Life goals are evaluated from the live game state - progress is never
 * written by other systems, only derived here. That keeps the goal catalogue
 * fully data driven and impossible to desync.
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import { LIFE_GOALS, GOAL_BY_ID } from '../data/lifeGoals.js';
import { clamp } from '../utils/math.js';

export class GoalSystem extends System {
  static get id() {
    return 'goals';
  }

  init() {
    super.init();
    this.ensureGoals();

    const reevaluate = () => this.evaluate();
    this.subs.on(EVENTS.DAY_CHANGED, reevaluate);
    this.subs.on(EVENTS.PLAYER_MONEY_CHANGED, reevaluate);
    this.subs.on(EVENTS.SKILL_LEVEL_UP, reevaluate);
    this.subs.on(EVENTS.CAREER_SHIFT_COMPLETED, reevaluate);
    this.subs.on(EVENTS.CAREER_JOB_STARTED, reevaluate);
    this.subs.on(EVENTS.CAREER_PROMOTED, reevaluate);
    this.subs.on(EVENTS.HOUSING_CHANGED, reevaluate);
    this.subs.on(EVENTS.RELATIONSHIP_CHANGED, reevaluate);
    this.subs.on(EVENTS.RELATIONSHIP_MET, reevaluate);
    this.subs.on(EVENTS.ACTION_COMPLETED, reevaluate);
    this.subs.on(EVENTS.EDUCATION_GRADUATED, reevaluate);
    this.subs.on(EVENTS.EDUCATION_UNIT_COMPLETED, reevaluate);
    this.subs.on(EVENTS.CAREER_PROBATION_PASSED, reevaluate);
  }

  onStateReplaced() {
    this.ensureGoals();
  }

  /** Create missing goal records (also covers content added in later versions). */
  ensureGoals() {
    const entries = this.state.goals.entries;
    for (const goal of LIFE_GOALS) {
      if (!entries[goal.id]) {
        entries[goal.id] = { progress: 0, completed: false, completedDay: null };
      }
    }
  }

  // --------------------------------------------------------------- reading

  /**
   * Current raw value of a goal metric.
   * @param {object} goal
   * @returns {number}
   */
  measure(goal) {
    const metric = goal.metric ?? {};
    switch (metric.type) {
      case 'statistic':
        return this.game.get('statistics')?.get(metric.key) ?? 0;
      case 'career':
        return this.state.career[metric.key] ?? 0;
      case 'balance':
        return this.game.get('finance')?.balance ?? 0;
      case 'weeklyIncome':
        return this.game.get('career')?.getWeeklyWageEstimate() ?? 0;
      case 'skillLevelAny':
        return this.game.get('skills')?.getHighestLevel() ?? 0;
      case 'skillCount':
        return this.game.get('skills')?.countAtLeast(metric.level ?? 3) ?? 0;
      case 'friends':
        return this.game.get('relationships')?.countAtStage(metric.stage ?? 'friend') ?? 0;
      case 'housingComfort':
        return this.game.get('housing')?.getComfort() ?? 0;
      case 'wellbeing': {
        const needs = this.game.get('needs');
        if (!needs) return 0;
        return Math.min(needs.get('health'), needs.fitness);
      }
      case 'qualifications': {
        const education = this.game.get('education');
        if (!education) return 0;
        const minTier = metric.tier ?? 1;
        return education.getQualifications().filter((entry) => (entry.tier ?? 0) >= minTier).length;
      }
      default:
        return 0;
    }
  }

  /**
   * View model for one goal.
   * @param {string} goalId
   */
  getGoal(goalId) {
    const definition = GOAL_BY_ID[goalId];
    if (!definition) return null;
    const record = this.state.goals.entries[goalId] ?? {
      progress: 0,
      completed: false,
      completedDay: null,
    };
    const value = this.measure(definition);
    return {
      ...definition,
      value,
      completed: record.completed,
      completedDay: record.completedDay,
      progress: clamp((value / definition.target) * 100, 0, 100),
    };
  }

  /** All goals: open ones first (highest progress on top), completed last. */
  getAll() {
    return LIFE_GOALS.map((goal) => this.getGoal(goal.id))
      .filter(Boolean)
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return b.progress - a.progress;
      });
  }

  /** The goals closest to completion, for the dashboard widget. */
  getFocus(count = 3) {
    return this.getAll()
      .filter((goal) => !goal.completed)
      .slice(0, count);
  }

  get completedCount() {
    return Object.values(this.state.goals.entries).filter((entry) => entry.completed).length;
  }

  // --------------------------------------------------------------- writing

  /** Re-check every goal and complete the ones that reached their target. */
  evaluate() {
    const time = this.game.get('time');
    const entries = this.state.goals.entries;

    for (const definition of LIFE_GOALS) {
      const record = entries[definition.id];
      if (!record || record.completed) continue;

      const value = this.measure(definition);
      const progress = clamp((value / definition.target) * 100, 0, 100);
      if (Math.abs(progress - record.progress) > 0.01) {
        record.progress = progress;
        this.bus.emit(EVENTS.GOAL_PROGRESS, { goalId: definition.id, progress, value });
      }

      if (value >= definition.target) {
        record.completed = true;
        record.completedDay = time ? time.absoluteDay : 0;
        record.progress = 100;

        const needs = this.game.get('needs');
        if (needs && definition.reward?.mood) {
          needs.modify('mood', definition.reward.mood, 'Lebensziel erreicht');
        }
        this.bus.emit(EVENTS.GOAL_COMPLETED, { goalId: definition.id, goal: definition });
      }
    }
  }
}
