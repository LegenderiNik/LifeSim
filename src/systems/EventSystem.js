/**
 * Owns `state.events`.
 *
 * Rolls once per in-game day for a random life event. Events are pure data
 * (`src/data/events.js`); their consequences are applied by the shared
 * {@link EffectApplier}. Events with `choices` block until the player decides -
 * the UI opens a modal, the system never touches the DOM.
 *
 * Events flagged `manual: true` never roll randomly. They are triggered by a
 * system with a context object (currently the job interview of the
 * CareerSystem) and may use `{placeholder}` markers in their texts, which are
 * filled from that context. This keeps the game at exactly one event and one
 * modal infrastructure - see DECISIONS.md D-016.
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import {
  EVENT_DAILY_ROLL_CHANCE,
  EVENT_DEFAULT_COOLDOWN_DAYS,
  EVENT_MIN_DAYS_BETWEEN,
} from '../config/balance.js';
import { LIFE_EVENTS, getLifeEvent } from '../data/events.js';
import { EffectApplier } from './EffectApplier.js';
import { fail, ok } from '../utils/guards.js';

export class EventSystem extends System {
  static get id() {
    return 'events';
  }

  constructor(context) {
    super(context);
    this.effects = new EffectApplier(context.game);
  }

  init() {
    super.init();
    this.subs.on(EVENTS.DAY_CHANGED, (payload) => this._onDayChanged(payload));
  }

  // --------------------------------------------------------------- reading

  /** The event currently waiting for a decision, or null. */
  get pending() {
    return this.state.events.pending;
  }

  /** Resolved events, newest first. */
  getLog(limit = 30) {
    return this.state.events.log.slice(0, limit);
  }

  /**
   * All events that could currently fire.
   * @returns {object[]}
   */
  getCandidates() {
    const today = this.game.get('time')?.absoluteDay ?? 0;
    return LIFE_EVENTS.filter((event) => !event.manual && this._matches(event, today));
  }

  // --------------------------------------------------------------- writing

  /**
   * Trigger a specific event immediately (systems, tests and the debug panel).
   * @param {string} eventId
   * @param {object} [options]
   * @param {object} [options.context] values for `{placeholder}` markers
   */
  trigger(eventId, { context = null } = {}) {
    const event = getLifeEvent(eventId);
    if (!event) return fail('Dieses Ereignis existiert nicht.', 'unknown_event');
    if (this.state.events.pending) return fail('Es wartet bereits ein Ereignis.', 'event_pending');
    return this._fire(event, context);
  }

  /**
   * Resolve the pending event by choosing one of its options.
   * @param {string} choiceId
   */
  resolveChoice(choiceId) {
    const pending = this.state.events.pending;
    if (!pending) return fail('Es wartet kein Ereignis auf eine Entscheidung.', 'no_pending_event');

    const definition = getLifeEvent(pending.eventId);
    const choice = definition?.choices?.find((entry) => entry.id === choiceId);
    if (!choice) return fail('Diese Option gibt es nicht.', 'unknown_choice');
    if (!this.effects.meetsRequirements(choice.requirements)) {
      return fail('Die Voraussetzungen für diese Option sind nicht erfüllt.', 'requirements_failed');
    }

    const context = pending.context ?? null;
    let effects = choice.effects ?? {};
    let resultMessage = choice.resultMessage ?? definition.resultMessage ?? '';

    if (Array.isArray(choice.outcomes) && choice.outcomes.length > 0) {
      const outcome = this.state.rng.weightedPick(choice.outcomes, (entry) =>
        this._resolveWeight(entry.weight),
      );
      if (outcome) {
        effects = outcome.effects ?? {};
        resultMessage = outcome.resultMessage ?? resultMessage;
      }
    }

    this.effects.apply(effects, this._interpolate(definition.title, context));
    return this._complete(definition, {
      choiceId,
      choiceLabel: choice.label,
      resultMessage: this._interpolate(resultMessage, context),
      navigateTo: choice.navigateTo ?? null,
      context,
    });
  }

  // ------------------------------------------------------------- internals

  /** @private */
  _onDayChanged({ absoluteDay }) {
    if (this.state.events.pending) return;
    if (absoluteDay - this.state.events.lastEventDay < EVENT_MIN_DAYS_BETWEEN) return;
    if (!this.state.rng.chance(EVENT_DAILY_ROLL_CHANCE)) return;

    const candidates = this.getCandidates();
    if (candidates.length === 0) return;

    const event = this.state.rng.weightedPick(candidates, (entry) => entry.weight ?? 1);
    if (event) this._fire(event);
  }

  /** @private */
  _fire(event, context = null) {
    const time = this.game.get('time');
    const today = time ? time.absoluteDay : 0;

    // Manual events are consequences of a player decision, not random noise.
    // They must not block the random roll or consume its cooldown budget.
    if (!event.manual) {
      this.state.events.lastEventDay = today;
      this.state.events.cooldowns[event.id] =
        today + (event.cooldownDays ?? EVENT_DEFAULT_COOLDOWN_DAYS);
    }
    this.state.events.triggeredCount += 1;

    const fill = (text) => this._interpolate(text, context);

    if (Array.isArray(event.choices) && event.choices.length > 0) {
      this.state.events.pending = {
        eventId: event.id,
        title: fill(event.title),
        body: fill(event.body),
        icon: event.icon,
        severity: event.severity,
        triggeredDay: today,
        context: context ?? null,
        choices: event.choices.map((choice) => ({
          id: choice.id,
          label: fill(choice.label),
          description: fill(choice.description ?? ''),
          available: this.effects.meetsRequirements(choice.requirements),
        })),
      };
      this.bus.emit(EVENTS.EVENT_TRIGGERED, {
        eventId: event.id,
        event,
        pending: this.state.events.pending,
      });
      return ok({ event, pending: true });
    }

    this.bus.emit(EVENTS.EVENT_TRIGGERED, { eventId: event.id, event, pending: null });
    this.effects.apply(event.autoEffects ?? {}, fill(event.title));
    this._complete(event, { resultMessage: fill(event.resultMessage ?? ''), context });
    return ok({ event, pending: false });
  }

  /**
   * Replace `{key}` markers with values from a context object.
   * @private
   */
  _interpolate(text, context) {
    if (typeof text !== 'string' || !context) return text;
    return text.replace(/\{(\w+)\}/g, (match, key) =>
      context[key] === undefined ? match : String(context[key]),
    );
  }

  /** @private */
  _complete(
    event,
    { choiceId = null, choiceLabel = null, resultMessage = '', navigateTo = null, context = null },
  ) {
    const time = this.game.get('time');
    const title = this._interpolate(event.title, context);
    const entry = {
      eventId: event.id,
      title,
      severity: event.severity,
      icon: event.icon,
      choiceId,
      choiceLabel,
      resultMessage,
      absoluteDay: time ? time.absoluteDay : 0,
      dateLabel: time ? time.formatDateShort() : '',
    };

    this.state.events.log.unshift(entry);
    if (this.state.events.log.length > 60) this.state.events.log.length = 60;
    this.state.events.pending = null;

    this.game.get('notifications')?.push({
      title,
      message: resultMessage || this._interpolate(event.body, context),
      type: this._notificationType(event.severity),
      icon: event.icon,
    });

    this.bus.emit(EVENTS.EVENT_RESOLVED, { eventId: event.id, entry, navigateTo });
    return ok({ entry });
  }

  /** @private */
  _matches(event, today) {
    const cooldownUntil = this.state.events.cooldowns[event.id] ?? -Infinity;
    if (today < cooldownUntil) return false;

    const conditions = event.conditions ?? {};
    const state = this.state;
    const needs = this.game.get('needs');
    const career = this.game.get('career');
    const finance = this.game.get('finance');
    const relationships = this.game.get('relationships');
    const inventory = this.game.get('inventory');
    const time = this.game.get('time');

    if (conditions.minAge !== undefined && state.player.age < conditions.minAge) return false;
    if (conditions.maxAge !== undefined && state.player.age > conditions.maxAge) return false;
    if (conditions.hasJob !== undefined && Boolean(career?.isEmployed) !== conditions.hasJob) {
      return false;
    }
    if (conditions.hasHousing && !state.housing.apartmentId) return false;
    if (conditions.minMoney !== undefined && (finance?.balance ?? 0) < conditions.minMoney) {
      return false;
    }
    if (conditions.maxMoney !== undefined && (finance?.balance ?? 0) > conditions.maxMoney) {
      return false;
    }
    if (conditions.minHealth !== undefined && (needs?.get('health') ?? 0) < conditions.minHealth) {
      return false;
    }
    if (conditions.maxHealth !== undefined && (needs?.get('health') ?? 0) > conditions.maxHealth) {
      return false;
    }
    if (conditions.minStress !== undefined && (needs?.get('stress') ?? 0) < conditions.minStress) {
      return false;
    }
    if (
      conditions.minFriends !== undefined &&
      (relationships?.list().length ?? 0) < conditions.minFriends
    ) {
      return false;
    }
    if (conditions.minDaysPlayed !== undefined && today < conditions.minDaysPlayed) return false;
    if (
      conditions.minPerformance !== undefined &&
      (state.career.performance ?? 0) < conditions.minPerformance
    ) {
      return false;
    }
    if (
      conditions.minShiftsAtLevel !== undefined &&
      (state.career.shiftsAtLevel ?? 0) < conditions.minShiftsAtLevel
    ) {
      return false;
    }
    if (conditions.housingIds && !conditions.housingIds.includes(state.housing.apartmentId)) {
      return false;
    }
    if (conditions.ownsCategory && !inventory?.ownsAnyOfCategory(conditions.ownsCategory)) {
      return false;
    }
    if (conditions.months && time) {
      if (!conditions.months.includes(time.getDate().monthIndex)) return false;
    }
    return true;
  }

  /** @private */
  _resolveWeight(weight) {
    if (Number.isFinite(weight)) return weight;
    if (typeof weight !== 'string') return 1;

    const skills = this.game.get('skills');

    if (weight.startsWith('skill:')) {
      const skillId = weight.slice('skill:'.length);
      return Math.max(5, (skills?.getLevel(skillId) ?? 1) * 12);
    }
    if (weight.startsWith('inverse:')) {
      const skillId = weight.slice('inverse:'.length);
      return Math.max(5, 100 - (skills?.getLevel(skillId) ?? 1) * 12);
    }
    if (weight === 'performance') return Math.max(5, this.state.career.performance);
    if (weight === 'inversePerformance') return Math.max(5, 100 - this.state.career.performance);
    return 1;
  }

  /** @private */
  _notificationType(severity) {
    switch (severity) {
      case 'positive':
        return 'success';
      case 'warning':
        return 'warning';
      case 'danger':
        return 'danger';
      default:
        return 'info';
    }
  }
}
