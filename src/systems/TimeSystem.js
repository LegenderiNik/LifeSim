/**
 * The single clock of the game.
 *
 * Nothing else in the codebase is allowed to keep its own notion of elapsed
 * time. Systems either react to {@link EVENTS.TIME_TICK} (per simulation step)
 * or to the calendar boundary events.
 *
 * Time advances in two ways:
 * 1. Free running - a real-time interval driven by the selected speed.
 * 2. Action driven - {@link ActionSystem} calls {@link TimeSystem#advance}
 *    with the duration of the executed action.
 *
 * Both paths funnel through `advance()` so the simulation is identical.
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import {
  CALENDAR_START,
  CLOCK_INTERVAL_MS,
  DAYS_PER_WEEK,
  DAYS_PER_YEAR,
  MINUTES_PER_DAY,
  MINUTES_PER_HOUR,
  MONTH_LENGTHS,
  MONTH_NAMES,
  TICK_MINUTES,
  TIME_SPEEDS,
  WEEKDAY_NAMES,
  WEEKDAY_SHORT,
} from '../config/balance.js';
import { clamp } from '../utils/math.js';

/** Day-of-year index (0 based) of the configured calendar start. */
const START_DAY_OF_YEAR = MONTH_LENGTHS.slice(0, CALENDAR_START.monthIndex).reduce(
  (sum, days) => sum + days,
  0,
) + (CALENDAR_START.day - 1);

export class TimeSystem extends System {
  static get id() {
    return 'time';
  }

  constructor(context) {
    super(context);
    this._intervalId = null;
    this._lastRealTime = 0;
    this._advancing = false;
    /** @type {number[]} nested advance requests, flushed after the current one */
    this._queued = [];
  }

  init() {
    super.init();
    this.subs.on(EVENTS.SETTINGS_CHANGED, () => {
      // Nothing to recompute - speed is applied on the next interval callback.
    });
  }

  // -------------------------------------------------------------- calendar

  /** Absolute minutes since the calendar start. */
  get totalMinutes() {
    return this.state.time.totalMinutes;
  }

  /** Absolute day index since the calendar start (day 0 = first day). */
  get absoluteDay() {
    return Math.floor(this.state.time.totalMinutes / MINUTES_PER_DAY);
  }

  /** Minutes since midnight. */
  get minuteOfDay() {
    return this.state.time.totalMinutes % MINUTES_PER_DAY;
  }

  get hour() {
    return Math.floor(this.minuteOfDay / MINUTES_PER_HOUR);
  }

  /** 0 = Monday … 6 = Sunday. */
  get weekdayIndex() {
    return this.absoluteDay % DAYS_PER_WEEK;
  }

  /** Week index since the start of the game. */
  get weekIndex() {
    return Math.floor(this.absoluteDay / DAYS_PER_WEEK);
  }

  /**
   * Full calendar breakdown of the current moment.
   * @returns {{
   *   year:number, monthIndex:number, monthName:string, day:number,
   *   weekdayIndex:number, weekdayName:string, weekdayShort:string,
   *   hour:number, minute:number, minuteOfDay:number, absoluteDay:number,
   *   dayOfYear:number, weekIndex:number
   * }}
   */
  getDate(atAbsoluteMinutes = this.state.time.totalMinutes) {
    const absoluteDay = Math.floor(atAbsoluteMinutes / MINUTES_PER_DAY);
    const minuteOfDay = atAbsoluteMinutes % MINUTES_PER_DAY;
    const rawDayOfYear = START_DAY_OF_YEAR + absoluteDay;
    const yearsPassed = Math.floor(rawDayOfYear / DAYS_PER_YEAR);
    const dayOfYear = rawDayOfYear % DAYS_PER_YEAR;

    let monthIndex = 0;
    let remaining = dayOfYear;
    while (monthIndex < MONTH_LENGTHS.length && remaining >= MONTH_LENGTHS[monthIndex]) {
      remaining -= MONTH_LENGTHS[monthIndex];
      monthIndex += 1;
    }

    const weekdayIndex = absoluteDay % DAYS_PER_WEEK;
    return {
      year: CALENDAR_START.year + yearsPassed,
      monthIndex,
      monthName: MONTH_NAMES[monthIndex],
      day: remaining + 1,
      weekdayIndex,
      weekdayName: WEEKDAY_NAMES[weekdayIndex],
      weekdayShort: WEEKDAY_SHORT[weekdayIndex],
      hour: Math.floor(minuteOfDay / MINUTES_PER_HOUR),
      minute: minuteOfDay % MINUTES_PER_HOUR,
      minuteOfDay,
      absoluteDay,
      dayOfYear,
      weekIndex: Math.floor(absoluteDay / DAYS_PER_WEEK),
    };
  }

  /** "Montag, 1. März 2031" */
  formatDate(date = this.getDate()) {
    return `${date.weekdayName}, ${date.day}. ${date.monthName} ${date.year}`;
  }

  /** "Mo, 01.03.2031" */
  formatDateShort(date = this.getDate()) {
    const day = String(date.day).padStart(2, '0');
    const month = String(date.monthIndex + 1).padStart(2, '0');
    return `${date.weekdayShort}, ${day}.${month}.${date.year}`;
  }

  // ------------------------------------------------------------ simulation

  /**
   * Advance the simulation.
   *
   * @param {number} minutes must be > 0
   * @param {object} [options]
   * @param {string} [options.reason] free text used by the debug overlay
   * @param {boolean} [options.sleeping] applies the sleep decay profile
   * @returns {number} minutes actually advanced
   */
  advance(minutes, options = {}) {
    const amount = Math.max(0, Math.round(minutes));
    if (amount === 0) return 0;

    if (this._advancing) {
      // A listener triggered another advance (e.g. an event effect).
      // Defer it so the current stepping loop stays consistent.
      this._queued.push({ minutes: amount, options });
      return amount;
    }

    this._advancing = true;
    try {
      this._advanceInternal(amount, options);
      while (this._queued.length > 0) {
        const next = this._queued.shift();
        this._advanceInternal(next.minutes, next.options);
      }
    } finally {
      this._advancing = false;
    }
    return amount;
  }

  /** @private */
  _advanceInternal(minutes, options) {
    const time = this.state.time;
    let remaining = minutes;

    while (remaining > 0) {
      const before = time.totalMinutes;
      const step = Math.min(TICK_MINUTES, remaining);

      // Never step across a midnight boundary in one chunk: day handlers must
      // see a clean 00:00 state.
      const untilMidnight = MINUTES_PER_DAY - (before % MINUTES_PER_DAY);
      const effectiveStep = Math.min(step, untilMidnight);

      time.totalMinutes = before + effectiveStep;
      remaining -= effectiveStep;

      this.bus.emit(EVENTS.TIME_TICK, {
        minutes: effectiveStep,
        totalMinutes: time.totalMinutes,
        sleeping: Boolean(options.sleeping),
        reason: options.reason ?? null,
      });

      this._emitBoundaries(before, time.totalMinutes);
    }

    this.bus.emit(EVENTS.TIME_ADVANCED, {
      minutes,
      totalMinutes: time.totalMinutes,
      reason: options.reason ?? null,
    });
  }

  /**
   * Emit day/week/month/year boundary events crossed between two timestamps.
   * @private
   */
  _emitBoundaries(fromMinutes, toMinutes) {
    const fromDay = Math.floor(fromMinutes / MINUTES_PER_DAY);
    const toDay = Math.floor(toMinutes / MINUTES_PER_DAY);
    if (toDay === fromDay) return;

    for (let day = fromDay + 1; day <= toDay; day += 1) {
      const date = this.getDate(day * MINUTES_PER_DAY);
      const previous = this.getDate((day - 1) * MINUTES_PER_DAY);

      this.bus.emit(EVENTS.DAY_CHANGED, { absoluteDay: day, date, previous });

      if (day % DAYS_PER_WEEK === 0) {
        this.bus.emit(EVENTS.WEEK_CHANGED, { weekIndex: day / DAYS_PER_WEEK, date });
      }
      if (date.monthIndex !== previous.monthIndex) {
        this.bus.emit(EVENTS.MONTH_CHANGED, {
          monthIndex: date.monthIndex,
          year: date.year,
          date,
          previous,
        });
      }
      if (date.year !== previous.year) {
        this.bus.emit(EVENTS.YEAR_CHANGED, { year: date.year, date });
      }
    }
  }

  // ----------------------------------------------------------- real clock

  /** @returns {typeof TIME_SPEEDS[number]} */
  get speed() {
    return TIME_SPEEDS.find((entry) => entry.id === this.state.time.speedId) ?? TIME_SPEEDS[1];
  }

  get isRunning() {
    return Boolean(this.state.time.running) && this.speed.gameMinutesPerSecond > 0;
  }

  /**
   * @param {string} speedId one of TIME_SPEEDS
   */
  setSpeed(speedId) {
    const target = TIME_SPEEDS.find((entry) => entry.id === speedId);
    if (!target) return false;
    this.state.time.speedId = target.id;
    const shouldRun = target.gameMinutesPerSecond > 0;
    this.state.time.running = shouldRun;
    this.bus.emit(EVENTS.TIME_SPEED_CHANGED, { speedId: target.id, running: shouldRun });
    if (shouldRun) this.start();
    else this.stop();
    return true;
  }

  /** Pause the free running clock without changing the selected speed. */
  pause() {
    if (!this.state.time.running) return;
    this.state.time.running = false;
    this.stop();
    this.bus.emit(EVENTS.GAME_PAUSED, {});
  }

  /** Resume the free running clock. */
  resume() {
    if (this.speed.gameMinutesPerSecond <= 0) {
      this.setSpeed('normal');
      return;
    }
    this.state.time.running = true;
    this.start();
    this.bus.emit(EVENTS.GAME_RESUMED, {});
  }

  togglePause() {
    if (this.state.time.running) this.pause();
    else this.resume();
  }

  /** Start the real-time interval. Idempotent. */
  start() {
    if (this._intervalId !== null) return;
    if (typeof globalThis.setInterval !== 'function') return;
    this._lastRealTime = Date.now();
    this._intervalId = globalThis.setInterval(() => this._onClockTick(), CLOCK_INTERVAL_MS);
  }

  /** Stop the real-time interval. Idempotent. */
  stop() {
    if (this._intervalId === null) return;
    globalThis.clearInterval(this._intervalId);
    this._intervalId = null;
  }

  /** @private */
  _onClockTick() {
    if (!this.isRunning) return;
    const now = Date.now();
    const elapsedSeconds = clamp((now - this._lastRealTime) / 1000, 0, 2);
    this._lastRealTime = now;

    const minutes = elapsedSeconds * this.speed.gameMinutesPerSecond;
    this._carry = (this._carry ?? 0) + minutes;
    const whole = Math.floor(this._carry);
    if (whole <= 0) return;
    this._carry -= whole;
    this.advance(whole, { reason: 'clock' });
  }

  onStateReplaced() {
    this._carry = 0;
    this.stop();
    if (this.state.time.running && this.speed.gameMinutesPerSecond > 0) this.start();
  }

  dispose() {
    this.stop();
    super.dispose();
  }
}
