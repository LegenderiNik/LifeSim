/**
 * Persistence layer.
 *
 * Storage: `localStorage` (see DECISIONS.md for why not IndexedDB).
 * Payload shape:
 *   { saveVersion, gameVersion, savedAt, summary, state }
 *
 * Guarantees
 * ----------
 * - A damaged, foreign or future save never crashes the game: it is rejected
 *   with a readable reason and the existing session stays intact.
 * - Loaded states are migrated and then merged onto a fresh default state, so
 *   keys introduced by newer versions always exist.
 */
import { EVENTS } from '../core/events.js';
import { GAME_VERSION, SAVE_VERSION, STORAGE_KEYS } from '../config/version.js';
import { AUTOSAVE_INTERVAL_MINUTES } from '../config/balance.js';
import { Storage } from './storage.js';
import { migrate, reconcileWithDefaults } from './migrations.js';
import { fail, isPlainObject, ok } from '../utils/guards.js';

/** Top level slices a valid save must contain. */
const REQUIRED_SLICES = Object.freeze([
  'meta', 'player', 'time', 'needs', 'body', 'finance', 'career', 'housing',
  'inventory', 'skills', 'education', 'relationships', 'events', 'actions',
  'notifications', 'statistics', 'goals', 'world', 'settings',
]);

/**
 * Structural validation of a (already migrated) state object.
 * @param {unknown} state
 * @returns {import('../utils/guards.js').Result}
 */
export function validateSaveState(state) {
  if (!isPlainObject(state)) return fail('Spielstand ist kein Objekt.', 'invalid');

  for (const slice of REQUIRED_SLICES) {
    if (!isPlainObject(state[slice])) {
      return fail(`Im Spielstand fehlt der Bereich "${slice}".`, 'missing_slice');
    }
  }
  if (typeof state.player.firstName !== 'string') {
    return fail('Der Charakter im Spielstand ist unvollständig.', 'invalid_player');
  }
  if (!Number.isFinite(state.time.totalMinutes) || state.time.totalMinutes < 0) {
    return fail('Die Zeitangabe im Spielstand ist ungültig.', 'invalid_time');
  }
  if (!Number.isFinite(state.finance.balance)) {
    return fail('Der Kontostand im Spielstand ist ungültig.', 'invalid_balance');
  }
  for (const [needId, value] of Object.entries(state.needs)) {
    if (!Number.isFinite(value)) {
      return fail(`Der Bedürfniswert "${needId}" ist ungültig.`, 'invalid_need');
    }
  }
  if (!Array.isArray(state.education.qualifications)) {
    return fail('Die Abschlussliste im Spielstand ist ungültig.', 'invalid_education');
  }
  if (state.education.current !== null && !isPlainObject(state.education.current)) {
    return fail('Das laufende Bildungsangebot im Spielstand ist ungültig.', 'invalid_education');
  }
  return ok({ state });
}

export class SaveService {
  /**
   * @param {object} context
   * @param {import('../core/Game.js').Game} context.game
   * @param {import('../core/EventBus.js').EventBus} context.bus
   */
  constructor({ game, bus }) {
    this.game = game;
    this.bus = bus;
    this._lastAutosaveMinute = 0;
    this._unsubscribers = [];
  }

  /** Wire up autosave triggers. */
  init() {
    const register = (event, handler) => this._unsubscribers.push(this.bus.on(event, handler));

    register(EVENTS.DAY_CHANGED, () => this.autosave('Tageswechsel'));
    register(EVENTS.CAREER_JOB_STARTED, () => this.autosave('Jobwechsel'));
    register(EVENTS.CAREER_JOB_ENDED, () => this.autosave('Jobende'));
    register(EVENTS.HOUSING_CHANGED, () => this.autosave('Umzug'));
    register(EVENTS.EVENT_RESOLVED, () => this.autosave('Ereignis'));
    register(EVENTS.GOAL_COMPLETED, () => this.autosave('Lebensziel'));
    register(EVENTS.EDUCATION_GRADUATED, () => this.autosave('Abschluss'));
    register(EVENTS.EDUCATION_ENROLLED, () => this.autosave('Einschreibung'));
    register(EVENTS.TIME_ADVANCED, () => this._maybeIntervalAutosave());
  }

  dispose() {
    for (const off of this._unsubscribers) off();
    this._unsubscribers.length = 0;
  }

  // --------------------------------------------------------------- reading

  /** Is there a save game in storage? */
  hasSave() {
    return Storage.exists(STORAGE_KEYS.SAVE);
  }

  /**
   * Short summary of the stored save for the main menu.
   * @returns {object|null}
   */
  getSummary() {
    const read = Storage.readJson(STORAGE_KEYS.SAVE);
    if (!read.ok) return null;
    const payload = read.value;
    if (!isPlainObject(payload)) return null;
    return {
      ...(payload.summary ?? {}),
      savedAt: payload.savedAt ?? null,
      saveVersion: payload.saveVersion ?? null,
      gameVersion: payload.gameVersion ?? null,
    };
  }

  // --------------------------------------------------------------- writing

  /**
   * Write the current game state to storage.
   * @param {object} [options]
   * @param {boolean} [options.auto]
   * @param {string} [options.reason]
   * @returns {import('../utils/guards.js').Result}
   */
  save({ auto = false, reason = 'Manuell' } = {}) {
    const state = this.game.state.toJSON();
    const validation = validateSaveState(state);
    if (!validation.ok) {
      this.bus.emit(EVENTS.SAVE_FAILED, { reason: validation.reason, auto });
      return validation;
    }

    const payload = {
      saveVersion: SAVE_VERSION,
      gameVersion: GAME_VERSION,
      savedAt: Date.now(),
      summary: this._buildSummary(state),
      state,
    };

    const write = Storage.writeJson(STORAGE_KEYS.SAVE, payload);
    if (!write.ok) {
      this.bus.emit(EVENTS.SAVE_FAILED, { reason: write.reason, auto });
      return write;
    }

    const time = this.game.get('time');
    this._lastAutosaveMinute = time ? time.totalMinutes : this._lastAutosaveMinute;
    this.bus.emit(EVENTS.SAVE_WRITTEN, { auto, reason, savedAt: payload.savedAt });
    return ok({ savedAt: payload.savedAt, bytes: write.value.bytes });
  }

  /**
   * Autosave, honouring the player's setting.
   * @param {string} reason
   */
  autosave(reason) {
    if (!this.game.state.settings.autosave) return fail('Autosave ist deaktiviert.', 'disabled');
    if (!this.game.isRunning) return fail('Kein aktives Spiel.', 'no_game');
    return this.save({ auto: true, reason });
  }

  /**
   * Load and validate the stored save.
   * @returns {import('../utils/guards.js').Result} value: reconciled state object
   */
  load() {
    const read = Storage.readJson(STORAGE_KEYS.SAVE);
    if (!read.ok) return read;

    const payload = read.value;
    if (!isPlainObject(payload)) return fail('Der Spielstand ist beschädigt.', 'corrupt');

    const migrated = migrate(payload);
    if (!migrated.ok) return migrated;

    const rawState = migrated.value.data?.state;
    if (!isPlainObject(rawState)) {
      return fail('Der Spielstand enthält keine Spieldaten.', 'missing_state');
    }

    const reconciled = reconcileWithDefaults(rawState);
    const validation = validateSaveState(reconciled);
    if (!validation.ok) return validation;

    reconciled.meta.saveVersion = SAVE_VERSION;
    reconciled.meta.gameVersion = GAME_VERSION;

    return ok({
      state: reconciled,
      appliedMigrations: migrated.value.appliedMigrations,
      savedAt: payload.savedAt ?? null,
    });
  }

  /** Delete the stored save. */
  deleteSave() {
    const result = Storage.remove(STORAGE_KEYS.SAVE);
    if (result.ok) this.bus.emit(EVENTS.SAVE_DELETED, {});
    return result;
  }

  // ------------------------------------------------------------- internals

  /** @private */
  _maybeIntervalAutosave() {
    if (!this.game.state.settings.autosave) return;
    const time = this.game.get('time');
    if (!time) return;
    if (time.totalMinutes - this._lastAutosaveMinute < AUTOSAVE_INTERVAL_MINUTES) return;
    this.autosave('Intervall');
  }

  /** @private */
  _buildSummary(state) {
    const time = this.game.get('time');
    const career = this.game.get('career');
    const date = time ? time.getDate() : null;
    return {
      name: `${state.player.firstName} ${state.player.lastName}`.trim(),
      age: state.player.age,
      balance: state.finance.balance,
      job: career?.getJobTitle() ?? 'Arbeitslos',
      dateLabel: date ? time.formatDate(date) : '',
      absoluteDay: date?.absoluteDay ?? 0,
    };
  }
}
