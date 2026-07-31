/**
 * Owns `state.actions` and executes every player action in the game.
 *
 * The system is fully generic: an action is a data record from
 * `src/data/activities.js`. Special behaviour is expressed through a named
 * `handler` which is looked up in a registry - there is no switch over action
 * ids anywhere in the codebase.
 *
 * Execution pipeline
 * ------------------
 *   check() -> pay costs -> advance time -> apply effects -> grant XP
 *           -> handler specific work -> cooldown -> events
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import {
  MINUTES_PER_HOUR,
  SLEEP_ENERGY_PER_HOUR,
  SLEEP_STRESS_PER_HOUR,
} from '../config/balance.js';
import { ACTIVITIES, ACTIVITY_BY_ID } from '../data/activities.js';
import { getLocation } from '../data/locations.js';
import { getProduct } from '../data/index.js';
import { fail, ok } from '../utils/guards.js';
import { clamp, roundMoney } from '../utils/math.js';
import { formatMoney } from '../utils/format.js';

export class ActionSystem extends System {
  static get id() {
    return 'actions';
  }

  constructor(context) {
    super(context);
    /** @type {Record<string, (activity: object, ctx: object) => object>} */
    this._handlers = {
      default: (activity, ctx) => this._handleDefault(activity, ctx),
      sleep: (activity, ctx) => this._handleSleep(activity, ctx),
      cook: (activity, ctx) => this._handleCook(activity, ctx),
      work: (activity, ctx) => this._handleWork(activity, ctx),
      workout: (activity, ctx) => this._handleWorkout(activity, ctx),
      study: (activity, ctx) => this._handleStudy(activity, ctx),
      socialize: (activity, ctx) => this._handleSocialize(activity, ctx),
      meetPeople: (activity, ctx) => this._handleMeetPeople(activity, ctx),
      consumeItem: (activity, ctx) => this._handleConsumeItem(activity, ctx),
      education: (activity, ctx) => this._handleEducation(activity, ctx),
    };
    this._busy = false;
  }

  // --------------------------------------------------------------- reading

  /** @param {string} activityId */
  getActivity(activityId) {
    return ACTIVITY_BY_ID[activityId] ?? null;
  }

  /** Remaining cooldown of an action in in-game minutes (0 when ready). */
  getCooldownRemaining(activityId) {
    const time = this.game.get('time');
    const until = this.state.actions.cooldowns[activityId] ?? 0;
    const now = time ? time.totalMinutes : 0;
    return Math.max(0, until - now);
  }

  /** Total time cost including travel. */
  getTotalDuration(activity, context = {}) {
    const location = getLocation(activity.locationId);
    const travel = activity.locationId === 'home' ? 0 : (location?.travelMinutes ?? 0) * 2;
    const base = this._resolveDuration(activity, context);
    return base + travel;
  }

  /** Total money cost including travel. */
  getTotalCost(activity) {
    const location = getLocation(activity.locationId);
    const inventory = this.game.get('inventory');
    const discount = clamp(inventory?.getModifier('transportDiscount') ?? 0, 0, 0.9);
    const travel = activity.locationId === 'home' ? 0 : (location?.travelCost ?? 0) * 2;
    return roundMoney((activity.cost ?? 0) + travel * (1 - discount));
  }

  /**
   * Every action with availability information, for the UI.
   * @param {object} [context]
   */
  getAvailable(context = {}) {
    return ACTIVITIES.map((activity) => {
      const check = this.check(activity.id, context);
      return {
        ...activity,
        durationTotal: this.getTotalDuration(activity, context),
        costTotal: this.getTotalCost(activity),
        cooldownRemaining: this.getCooldownRemaining(activity.id),
        available: check.ok,
        blockedReason: check.ok ? null : check.reason,
        blockedCode: check.ok ? null : check.code,
        hidden: !check.ok && check.code === 'missing_item',
      };
    });
  }

  /**
   * Validate an action without executing it.
   * @param {string} activityId
   * @param {object} [context]
   * @returns {import('../utils/guards.js').Result}
   */
  check(activityId, context = {}) {
    const activity = this.getActivity(activityId);
    if (!activity) return fail('Diese Aktivität existiert nicht.', 'unknown_activity');
    if (this._busy) return fail('Du führst gerade schon etwas aus.', 'busy');
    if (!this.state.player.alive) return fail('Das Spiel ist beendet.', 'game_over');

    const remaining = this.getCooldownRemaining(activityId);
    if (remaining > 0) {
      const hours = Math.ceil(remaining / MINUTES_PER_HOUR);
      return fail(`Erst wieder in etwa ${hours} Stunde(n) möglich.`, 'cooldown');
    }

    const requirements = activity.requirements ?? {};
    const inventory = this.game.get('inventory');
    const needs = this.game.get('needs');
    const finance = this.game.get('finance');
    const career = this.game.get('career');
    const relationships = this.game.get('relationships');
    const time = this.game.get('time');

    // Required durable items.
    for (const itemId of requirements.items ?? []) {
      if (!inventory?.has(itemId)) {
        const product = getProduct(itemId);
        return fail(`Dafür brauchst du: ${product?.name ?? itemId}.`, 'missing_item');
      }
    }

    // Required consumable charges.
    for (const itemId of requirements.consumables ?? []) {
      if (!inventory?.has(itemId)) {
        const product = getProduct(itemId);
        return fail(`${product?.name ?? itemId} ist aufgebraucht.`, 'missing_consumable');
      }
    }

    if (requirements.ingredients && (inventory?.listIngredients().length ?? 0) === 0) {
      return fail('Du hast keine Zutaten im Inventar.', 'missing_ingredients');
    }

    // Need minimums.
    for (const [needId, minimum] of Object.entries(requirements.minNeeds ?? {})) {
      if ((needs?.get(needId) ?? 0) < minimum) {
        return fail(`Dafür fehlt dir die nötige Verfassung (${needId}).`, 'need_too_low');
      }
    }

    // Skill minimums.
    const skills = this.game.get('skills');
    for (const [skillId, level] of Object.entries(requirements.skills ?? {})) {
      if ((skills?.getLevel(skillId) ?? 1) < level) {
        return fail(`Erfordert ${skillId} Level ${level}.`, 'skill_too_low');
      }
    }

    // Money.
    const cost = this.getTotalCost(activity);
    if (cost > 0 && finance && !finance.canAfford(cost)) {
      return fail(`Dafür brauchst du ${formatMoney(cost)}.`, 'insufficient_funds');
    }

    // Career gates.
    if (requirements.hasJob && !career?.isEmployed) {
      return fail('Du hast aktuell keinen Job.', 'no_job');
    }
    if (requirements.workShiftDue) {
      const canWork = career?.canWorkNow(false) ?? fail('Kein Karrieresystem.', 'no_career');
      if (!canWork.ok) return canWork;
    }
    if (requirements.workedToday) {
      const canWork = career?.canWorkNow(true) ?? fail('Kein Karrieresystem.', 'no_career');
      if (!canWork.ok) return canWork;
    }

    // Education gate: the EducationSystem knows every reason a learning unit
    // can be blocked (no enrolment, paused, cooldown, fees, energy) and returns
    // a ready-to-display Result.
    if (requirements.activeEducation) {
      const education = this.game.get('education');
      const canStudy = education?.canStudy() ?? fail('Kein Bildungssystem.', 'no_education');
      if (!canStudy.ok) return canStudy;
    }

    // Social gates.
    if (requirements.knownNpc) {
      const target = context.npcId ? relationships?.get(context.npcId) : relationships?.getBest();
      if (!target) return fail('Du kennst noch niemanden, den du treffen könntest.', 'no_npc');
    }

    // Opening hours of the location.
    const location = getLocation(activity.locationId);
    if (location?.openHours && time) {
      const arrival =
        (time.hour + Math.round((location.travelMinutes ?? 0) / MINUTES_PER_HOUR)) % 24;
      const { from, to } = location.openHours;
      if (arrival < from || arrival >= to) {
        return fail(
          `${location.name} hat nur von ${String(from).padStart(2, '0')}:00 bis ${String(to).padStart(2, '0')}:00 Uhr geöffnet.`,
          'closed',
        );
      }
    }

    return ok({ activity, cost });
  }

  // --------------------------------------------------------------- writing

  /**
   * Execute an action.
   * @param {string} activityId
   * @param {object} [context] e.g. `{ npcId, ingredientId }`
   * @returns {import('../utils/guards.js').Result}
   */
  execute(activityId, context = {}) {
    const check = this.check(activityId, context);
    if (!check.ok) {
      this.bus.emit(EVENTS.ACTION_FAILED, { activityId, reason: check.reason, code: check.code });
      return check;
    }

    const activity = check.value.activity;
    const cost = check.value.cost;
    this._busy = true;

    try {
      this.bus.emit(EVENTS.ACTION_STARTED, {
        activityId,
        activity,
        duration: this.getTotalDuration(activity, context),
      });

      if (cost > 0) {
        const payment = this.game
          .get('finance')
          .charge(cost, { description: activity.name, category: this._costCategory(activity) });
        if (!payment.ok) {
          this.bus.emit(EVENTS.ACTION_FAILED, { activityId, reason: payment.reason });
          return payment;
        }
      }

      const handler = this._handlers[activity.handler ?? 'default'] ?? this._handlers.default;
      const outcome = handler(activity, context) ?? {};

      // Cooldown.
      if (activity.cooldownMinutes > 0) {
        const time = this.game.get('time');
        this.state.actions.cooldowns[activityId] =
          (time ? time.totalMinutes : 0) + activity.cooldownMinutes;
      }
      this.state.actions.lastActionId = activityId;
      this.state.actions.completedCount += 1;

      this.bus.emit(EVENTS.ACTION_COMPLETED, {
        activityId,
        activity,
        cost,
        ...outcome,
      });
      return ok({ activity, cost, ...outcome });
    } finally {
      this._busy = false;
    }
  }

  /**
   * Consume an item from the inventory (eating, hygiene products, …).
   * @param {string} productId
   * @returns {import('../utils/guards.js').Result}
   */
  useItem(productId) {
    const product = getProduct(productId);
    if (!product) return fail('Unbekannter Gegenstand.', 'unknown_product');
    if (this._busy) return fail('Du führst gerade schon etwas aus.', 'busy');

    const inventory = this.game.get('inventory');
    if (!inventory?.has(productId)) {
      return fail(`${product.name} besitzt du nicht.`, 'not_owned');
    }
    if (!product.readyToEat && !product.consumable) {
      return fail(`${product.name} kann nicht verbraucht werden.`, 'not_consumable');
    }

    this._busy = true;
    try {
      const duration = product.useDurationMinutes ?? 10;
      this.bus.emit(EVENTS.ACTION_STARTED, {
        activityId: `use:${productId}`,
        activity: { id: `use:${productId}`, name: product.name },
        duration,
      });

      const time = this.game.get('time');
      if (time) time.advance(duration, { reason: `Benutzen: ${product.name}` });

      const consumed = inventory.consume(productId);
      if (!consumed.ok) return consumed;

      const needs = this.game.get('needs');
      const effects = product.effects ?? {};
      if (needs) {
        needs.applyDeltas(effects.needs ?? {}, product.name);
        if (Number.isFinite(effects.nutrition)) needs.modifyNutrition(effects.nutrition);
        if (Number.isFinite(product.nutrition)) needs.modifyNutrition(product.nutrition);
        if (Number.isFinite(effects.health)) needs.modify('health', effects.health, product.name);
      }

      const stats = this.game.get('statistics');
      if (stats) {
        if (product.category === 'food') stats.increment('mealsEaten', 1);
        if (product.category === 'hygiene') stats.increment('showersTaken', 1);
      }

      this.bus.emit(EVENTS.ACTION_COMPLETED, {
        activityId: `use:${productId}`,
        activity: { id: `use:${productId}`, name: product.name },
        cost: 0,
        product,
      });
      return ok({ product });
    } finally {
      this._busy = false;
    }
  }

  /**
   * Force the character to sleep (collapse, events).
   * @param {number} hours
   * @param {string} reason
   */
  forceSleep(hours, reason = 'Erschöpfung') {
    const time = this.game.get('time');
    const needs = this.game.get('needs');
    if (!time || !needs) return;
    this._sleep(hours, reason);
  }

  // ------------------------------------------------------------- handlers

  /** @private */
  _handleDefault(activity, context) {
    const time = this.game.get('time');
    const needs = this.game.get('needs');
    const skills = this.game.get('skills');

    const minutes = this.getTotalDuration(activity, context);
    if (time) time.advance(minutes, { reason: activity.name });

    const effects = activity.effects ?? {};
    if (needs) {
      needs.applyDeltas(this._scaleLeisure(activity, effects.needs), activity.name);
      if (Number.isFinite(effects.nutrition)) needs.modifyNutrition(effects.nutrition);
      if (Number.isFinite(effects.fitness)) needs.modifyFitness(effects.fitness);
    }
    if (skills) skills.applyXpMap(activity.skillXp, { reason: activity.name });

    if (activity.id === 'shower' || activity.id === 'groom') {
      this.game.get('statistics')?.increment('showersTaken', 1);
    }
    if (activity.id === 'order_food') {
      this.game.get('statistics')?.increment('mealsEaten', 1);
    }
    return { minutes };
  }

  /**
   * Leisure actions get a bonus from owned entertainment items.
   * @private
   */
  _scaleLeisure(activity, deltas) {
    if (!activity.leisure || !deltas) return deltas ?? {};
    const bonus = 1 + (this.game.get('inventory')?.getModifier('leisureBonus') ?? 0);
    const scaled = {};
    for (const [needId, value] of Object.entries(deltas)) {
      // Only amplify the beneficial part of the effect.
      const beneficial = needId === 'stress' ? value < 0 : value > 0;
      scaled[needId] = beneficial ? value * bonus : value;
    }
    return scaled;
  }

  /** @private */
  _handleSleep(activity, context) {
    const hours = activity.sleepHours ?? (activity.durationMinutes ?? 480) / MINUTES_PER_HOUR;
    return this._sleep(hours, activity.name);
  }

  /** @private */
  _sleep(hours, reason) {
    const time = this.game.get('time');
    const needs = this.game.get('needs');
    const housing = this.game.get('housing');
    const stats = this.game.get('statistics');

    const quality = housing ? housing.getSleepQualityFactor() : 1;
    this.state.time.isSleeping = true;
    if (time) time.advance(Math.round(hours * MINUTES_PER_HOUR), { reason, sleeping: true });
    this.state.time.isSleeping = false;

    if (needs) {
      needs.modify('energy', SLEEP_ENERGY_PER_HOUR * hours * quality, reason);
      needs.modify('stress', -SLEEP_STRESS_PER_HOUR * hours * quality, reason);
      needs.modify('mood', 1.1 * hours * quality, reason);
      needs.modify('health', 0.28 * hours * quality, reason);
    }
    if (stats) stats.increment('hoursSlept', hours);
    return { hours, quality };
  }

  /** @private */
  _handleCook(activity, context) {
    const inventory = this.game.get('inventory');
    const needs = this.game.get('needs');
    const skills = this.game.get('skills');
    const time = this.game.get('time');
    const stats = this.game.get('statistics');

    const available = inventory.listIngredients();
    const chosen =
      available.find((entry) => entry.id === context.ingredientId) ??
      available.sort((a, b) => (b.cooking?.nutrition ?? 0) - (a.cooking?.nutrition ?? 0))[0];
    if (!chosen) return { minutes: 0 };

    const minutes = this.getTotalDuration(activity, context);
    if (time) time.advance(minutes, { reason: `Kochen: ${chosen.name}` });

    inventory.consume(chosen.id);

    const level = skills?.getLevel('cooking') ?? 1;
    const itemBonus = inventory.getModifier('cookingBonus');
    const quality = 1 + (level - 1) * 0.06 + itemBonus;

    const recipe = chosen.cooking ?? { hunger: 30, nutrition: 2, mood: 2 };
    if (needs) {
      needs.modify('hunger', recipe.hunger * quality, `Selbst gekocht: ${chosen.name}`);
      needs.modify('mood', (recipe.mood ?? 0) * quality, 'Selbst gekocht');
      needs.modify('energy', -4, 'Kochen');
      needs.modify('hygiene', -3, 'Kochen');
      needs.modifyNutrition((recipe.nutrition ?? 0) * quality);
    }
    if (skills) skills.applyXpMap(activity.skillXp, { reason: 'Kochen' });
    if (stats) stats.increment('mealsEaten', 1);

    return { minutes, meal: chosen, quality };
  }

  /** @private */
  _handleWork(activity, context) {
    const career = this.game.get('career');
    const time = this.game.get('time');
    const overtime = Boolean(activity.overtime);

    const permission = career.canWorkNow(overtime);
    if (!permission.ok) return { blocked: permission.reason };

    const hours = overtime ? activity.overtimeHours ?? 3 : career.getShiftHours();

    const travel = this.getTotalDuration(activity, context) - hours * MINUTES_PER_HOUR;
    if (time) {
      time.advance(hours * MINUTES_PER_HOUR + Math.max(0, travel), {
        reason: overtime ? 'Überstunden' : 'Arbeit',
      });
    }

    const result = career.completeShift(hours, { overtime });
    return { hours, overtime, ...(result.value ?? {}) };
  }

  /** @private */
  _handleWorkout(activity, context) {
    const inventory = this.game.get('inventory');
    const needs = this.game.get('needs');
    const skills = this.game.get('skills');
    const time = this.game.get('time');
    const stats = this.game.get('statistics');

    const minutes = this.getTotalDuration(activity, context);
    if (time) time.advance(minutes, { reason: activity.name });

    const bonus = 1 + (inventory?.getModifier('workoutBonus') ?? 0);
    const effects = activity.effects ?? {};
    if (needs) {
      needs.applyDeltas(effects.needs ?? {}, activity.name);
      if (Number.isFinite(effects.fitness)) needs.modifyFitness(effects.fitness * bonus);
      if (Number.isFinite(effects.nutrition)) needs.modifyNutrition(effects.nutrition);
    }
    if (skills) skills.applyXpMap(activity.skillXp, { multiplier: bonus, reason: activity.name });
    if (stats) stats.increment('workoutsCompleted', 1);

    return { minutes, bonus };
  }

  /** @private */
  _handleStudy(activity, context) {
    const inventory = this.game.get('inventory');
    const needs = this.game.get('needs');
    const skills = this.game.get('skills');
    const time = this.game.get('time');

    const minutes = this.getTotalDuration(activity, context);
    if (time) time.advance(minutes, { reason: activity.name });

    const targetSkill = activity.studySkill;
    const generalBonus = inventory?.getModifier('studyBonus') ?? 0;
    const specificBonus =
      targetSkill && inventory
        ? inventory.getModifier(
            `studyBonus${targetSkill.charAt(0).toUpperCase()}${targetSkill.slice(1)}`,
          )
        : 0;
    // Mood affects how well you take things in.
    const moodFactor = clamp(0.75 + (needs?.get('mood') ?? 60) / 250, 0.6, 1.25);
    const multiplier = (1 + generalBonus + specificBonus) * moodFactor;

    const effects = activity.effects ?? {};
    if (needs) {
      needs.applyDeltas(effects.needs ?? {}, activity.name);
      if (Number.isFinite(effects.nutrition)) needs.modifyNutrition(effects.nutrition);
    }
    if (skills) skills.applyXpMap(activity.skillXp, { multiplier, reason: activity.name });

    return { minutes, multiplier };
  }

  /** @private */
  _handleSocialize(activity, context) {
    const relationships = this.game.get('relationships');
    const target = context.npcId
      ? relationships.get(context.npcId)
      : relationships.getBest();
    if (!target) return { minutes: 0 };

    const outcome = this._handleDefault(activity, context);
    relationships.interact(target.npcId, {
      weight: activity.socialWeight ?? 1,
      activityCategory: activity.category,
    });
    return { ...outcome, npcId: target.npcId };
  }

  /** @private */
  _handleMeetPeople(activity, context) {
    const relationships = this.game.get('relationships');
    const outcome = this._handleDefault(activity, context);
    const met = relationships.meetSomebodyNew({ locationId: activity.locationId });
    if (!met) {
      this.game.get('notifications')?.push({
        title: 'Niemanden kennengelernt',
        message: 'Ein netter Nachmittag - aber heute hat es mit neuen Kontakten nicht geklappt.',
        type: 'info',
        icon: 'nav.social',
      });
    }
    return { ...outcome, metNpcId: met?.id ?? null };
  }

  /** @private */
  _handleConsumeItem(activity, context) {
    const inventory = this.game.get('inventory');
    const outcome = this._handleDefault(activity, context);
    if (activity.consumesItem) inventory.consume(activity.consumesItem);
    return outcome;
  }

  /**
   * One learning unit of the enrolled programme. All education rules (fees,
   * time, need costs, skill XP, progress) live in the EducationSystem - this
   * handler only routes the action to it.
   * @private
   */
  _handleEducation(activity, context) {
    const education = this.game.get('education');
    if (!education) return { blocked: 'Kein Bildungssystem.' };
    const result = education.studyUnit();
    if (!result.ok) return { blocked: result.reason };
    return { ...result.value };
  }

  // ------------------------------------------------------------- internals

  /** @private */
  _resolveDuration(activity, context) {
    if (activity.handler === 'work') {
      const career = this.game.get('career');
      if (activity.overtime) return (activity.overtimeHours ?? 3) * MINUTES_PER_HOUR;
      const hours = career?.getShiftHours();
      if (hours) return hours * MINUTES_PER_HOUR;
    }
    if (activity.handler === 'education') {
      const minutes = this.game.get('education')?.getUnitMinutes();
      if (minutes) return minutes;
    }
    return activity.durationMinutes ?? 30;
  }

  /** @private */
  _costCategory(activity) {
    switch (activity.category) {
      case 'fitness':
        return 'leisure';
      case 'social':
        return 'leisure';
      case 'basic':
        return activity.id === 'order_food' ? 'groceries' : 'leisure';
      case 'learning':
        return 'leisure';
      default:
        return 'leisure';
    }
  }
}
