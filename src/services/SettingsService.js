/**
 * Settings persistence.
 *
 * Settings live in `state.settings` (so they travel with a save) *and* in a
 * separate localStorage key, so preferences survive "new game" and are applied
 * before a save is loaded.
 */
import { EVENTS } from '../core/events.js';
import { DEFAULT_SETTINGS, UI_SCALE_OPTIONS } from '../config/gameConfig.js';
import { STORAGE_KEYS } from '../config/version.js';
import { Storage } from './storage.js';
import { clamp } from '../utils/math.js';
import { isPlainObject, ok, toBoolean } from '../utils/guards.js';

export class SettingsService {
  /**
   * @param {object} context
   * @param {import('../core/Game.js').Game} context.game
   * @param {import('../core/EventBus.js').EventBus} context.bus
   */
  constructor({ game, bus }) {
    this.game = game;
    this.bus = bus;
  }

  /** Load persisted settings into the current state. */
  init() {
    const stored = this.read();
    Object.assign(this.game.state.settings, stored);
    this.bus.emit(EVENTS.SETTINGS_CHANGED, { settings: { ...this.game.state.settings } });
  }

  /** Read settings from storage, falling back to defaults. */
  read() {
    const result = Storage.readJson(STORAGE_KEYS.SETTINGS);
    if (!result.ok || !isPlainObject(result.value)) return { ...DEFAULT_SETTINGS };
    return this.sanitize(result.value);
  }

  /** Current settings. */
  get all() {
    return { ...this.game.state.settings };
  }

  /**
   * @param {string} key
   */
  get(key) {
    return this.game.state.settings[key];
  }

  /**
   * Update one setting.
   * @param {string} key
   * @param {unknown} value
   */
  set(key, value) {
    const next = this.sanitize({ ...this.game.state.settings, [key]: value });
    Object.assign(this.game.state.settings, next);
    this.persist();
    this.bus.emit(EVENTS.SETTINGS_CHANGED, { key, value: next[key], settings: { ...next } });
    return ok({ settings: next });
  }

  /** Restore factory defaults. */
  reset() {
    Object.assign(this.game.state.settings, { ...DEFAULT_SETTINGS });
    this.persist();
    this.bus.emit(EVENTS.SETTINGS_CHANGED, { settings: { ...DEFAULT_SETTINGS }, reset: true });
    return ok({ settings: { ...DEFAULT_SETTINGS } });
  }

  /** Write the current settings to storage. */
  persist() {
    return Storage.writeJson(STORAGE_KEYS.SETTINGS, { ...this.game.state.settings });
  }

  /**
   * Coerce arbitrary input into a valid settings object.
   * @param {object} input
   */
  sanitize(input) {
    const source = isPlainObject(input) ? input : {};
    const scale = Number(source.uiScale);
    return {
      autosave: toBoolean(source.autosave, DEFAULT_SETTINGS.autosave),
      animations: toBoolean(source.animations, DEFAULT_SETTINGS.animations),
      uiScale: UI_SCALE_OPTIONS.includes(scale)
        ? scale
        : clamp(Number.isFinite(scale) ? scale : DEFAULT_SETTINGS.uiScale, 85, 125),
      defaultSpeed: ['paused', 'normal', 'fast', 'ultra'].includes(source.defaultSpeed)
        ? source.defaultSpeed
        : DEFAULT_SETTINGS.defaultSpeed,
      showTutorialHints: toBoolean(source.showTutorialHints, DEFAULT_SETTINGS.showTutorialHints),
      compactNumbers: toBoolean(source.compactNumbers, DEFAULT_SETTINGS.compactNumbers),
      confirmRiskyActions: toBoolean(
        source.confirmRiskyActions,
        DEFAULT_SETTINGS.confirmRiskyActions,
      ),
    };
  }
}
