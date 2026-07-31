/**
 * Owns `state.statistics`.
 *
 * A passive book-keeping system: other systems call {@link increment} /
 * {@link setMax}; this system additionally derives a few counters from events
 * so that no gameplay system needs to know about statistics at all.
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import { round } from '../utils/math.js';

/** Human readable labels and formatting hints for the statistics screen. */
export const STATISTIC_GROUPS = Object.freeze([
  {
    id: 'life',
    label: 'Leben',
    entries: [
      { key: 'daysLived', label: 'Gelebte Tage', format: 'number' },
      { key: 'hoursSlept', label: 'Geschlafene Stunden', format: 'hours' },
      { key: 'mealsEaten', label: 'Mahlzeiten', format: 'number' },
      { key: 'showersTaken', label: 'Körperpflege', format: 'number' },
      { key: 'movesCompleted', label: 'Umzüge', format: 'number' },
    ],
  },
  {
    id: 'work',
    label: 'Arbeit',
    entries: [
      { key: 'hoursWorked', label: 'Gearbeitete Stunden', format: 'hours' },
      { key: 'jobsHeld', label: 'Angenommene Jobs', format: 'number' },
      { key: 'promotions', label: 'Beförderungen', format: 'number' },
      { key: 'timesFired', label: 'Kündigungen erhalten', format: 'number' },
      { key: 'applicationsSent', label: 'Bewerbungen', format: 'number' },
      { key: 'applicationsAccepted', label: 'Zusagen', format: 'number' },
      { key: 'interviewsAttended', label: 'Bewerbungsgespräche', format: 'number' },
      { key: 'probationsPassed', label: 'Bestandene Probezeiten', format: 'number' },
      { key: 'referencesEarned', label: 'Arbeitszeugnisse', format: 'number' },
    ],
  },
  {
    id: 'education',
    label: 'Bildung',
    entries: [
      { key: 'programmesStarted', label: 'Begonnene Bildungsangebote', format: 'number' },
      { key: 'learningUnitsCompleted', label: 'Absolvierte Lerneinheiten', format: 'number' },
      { key: 'examsPassed', label: 'Bestandene Prüfungen', format: 'number' },
      { key: 'examsFailed', label: 'Nicht bestandene Prüfungen', format: 'number' },
      { key: 'degreesEarned', label: 'Erworbene Abschlüsse', format: 'number' },
      { key: 'educationSpending', label: 'Bildungsausgaben', format: 'money' },
    ],
  },
  {
    id: 'money',
    label: 'Finanzen',
    entries: [
      { key: 'moneyEarned', label: 'Verdient', format: 'money' },
      { key: 'moneySpent', label: 'Ausgegeben', format: 'money' },
      { key: 'highestBalance', label: 'Höchststand Konto', format: 'money' },
      { key: 'itemsBought', label: 'Gekaufte Artikel', format: 'number' },
    ],
  },
  {
    id: 'growth',
    label: 'Entwicklung',
    entries: [
      { key: 'workoutsCompleted', label: 'Trainingseinheiten', format: 'number' },
      { key: 'skillLevelsGained', label: 'Skill-Level erreicht', format: 'number' },
      { key: 'goalsCompleted', label: 'Lebensziele erreicht', format: 'number' },
      { key: 'eventsResolved', label: 'Ereignisse erlebt', format: 'number' },
    ],
  },
  {
    id: 'social',
    label: 'Soziales',
    entries: [
      { key: 'npcsMet', label: 'Kennengelernte Personen', format: 'number' },
      { key: 'socialInteractions', label: 'Soziale Aktivitäten', format: 'number' },
    ],
  },
]);

export class StatisticsSystem extends System {
  static get id() {
    return 'statistics';
  }

  init() {
    super.init();
    this.subs.on(EVENTS.DAY_CHANGED, () => this.increment('daysLived', 1));
    this.subs.on(EVENTS.EVENT_RESOLVED, () => this.increment('eventsResolved', 1));
    this.subs.on(EVENTS.GOAL_COMPLETED, () => this.increment('goalsCompleted', 1));
  }

  /**
   * @param {string} key
   * @param {number} amount
   */
  increment(key, amount = 1) {
    if (!Number.isFinite(amount)) return;
    const stats = this.state.statistics;
    const before = stats[key] ?? 0;
    stats[key] = round(before + amount, 2);
    this.bus.emit(EVENTS.STATISTIC_CHANGED, { key, value: stats[key], delta: amount });
  }

  /**
   * Store a value only if it is larger than the current one.
   * @param {string} key
   * @param {number} value
   */
  setMax(key, value) {
    if (!Number.isFinite(value)) return;
    const stats = this.state.statistics;
    if ((stats[key] ?? -Infinity) >= value) return;
    stats[key] = round(value, 2);
    this.bus.emit(EVENTS.STATISTIC_CHANGED, { key, value: stats[key], delta: 0 });
  }

  /** @param {string} key */
  get(key) {
    return this.state.statistics[key] ?? 0;
  }

  /** Everything, as a shallow copy. */
  getAll() {
    return { ...this.state.statistics };
  }
}
