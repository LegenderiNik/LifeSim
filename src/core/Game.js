/**
 * Game orchestrator.
 *
 * Owns the {@link EventBus}, the {@link GameState} and the lifecycle of every
 * system. It is deliberately thin: it wires things together and exposes the
 * few operations that span all systems (new game, load, save, reset).
 *
 * The orchestrator never contains gameplay rules.
 */
import { EventBus } from './EventBus.js';
import { GameState, createInitialState } from './GameState.js';
import { EVENTS } from './events.js';
import { GAME_VERSION } from '../config/version.js';

import { TimeSystem } from '../systems/TimeSystem.js';
import { PlayerSystem } from '../systems/PlayerSystem.js';
import { NeedsSystem } from '../systems/NeedsSystem.js';
import { SkillSystem } from '../systems/SkillSystem.js';
import { EducationSystem } from '../systems/EducationSystem.js';
import { FinanceSystem } from '../systems/FinanceSystem.js';
import { InventorySystem } from '../systems/InventorySystem.js';
import { HousingSystem } from '../systems/HousingSystem.js';
import { CareerSystem } from '../systems/CareerSystem.js';
import { RelationshipSystem } from '../systems/RelationshipSystem.js';
import { ActionSystem } from '../systems/ActionSystem.js';
import { ShopSystem } from '../systems/ShopSystem.js';
import { EventSystem } from '../systems/EventSystem.js';
import { StatisticsSystem } from '../systems/StatisticsSystem.js';
import { GoalSystem } from '../systems/GoalSystem.js';
import { NotificationSystem } from '../systems/NotificationSystem.js';

import { SaveService } from '../services/SaveService.js';
import { SettingsService } from '../services/SettingsService.js';
import { fail, ok } from '../utils/guards.js';

/**
 * Systems in construction order. Construction must not depend on other
 * systems - cross-system wiring happens in `init()`.
 */
const SYSTEM_CLASSES = Object.freeze([
  TimeSystem,
  StatisticsSystem,
  NotificationSystem,
  NeedsSystem,
  SkillSystem,
  FinanceSystem,
  InventorySystem,
  HousingSystem,
  EducationSystem,
  CareerSystem,
  RelationshipSystem,
  ShopSystem,
  ActionSystem,
  EventSystem,
  GoalSystem,
  PlayerSystem,
]);

export class Game {
  /**
   * @param {object} [options]
   * @param {boolean} [options.debug] enable EventBus history
   */
  constructor({ debug = false } = {}) {
    /** @type {EventBus} */
    this.bus = new EventBus({ debug });
    /** @type {GameState} */
    this.state = new GameState();
    /** @type {Map<string, import('./System.js').System>} */
    this.systems = new Map();
    /** True once a character exists and the simulation may run. */
    this.isRunning = false;
    this.version = GAME_VERSION;

    for (const SystemClass of SYSTEM_CLASSES) {
      const instance = new SystemClass({ state: this.state, bus: this.bus, game: this });
      this.systems.set(SystemClass.id, instance);
    }

    /** @type {SettingsService} */
    this.settings = new SettingsService({ game: this, bus: this.bus });
    /** @type {SaveService} */
    this.saves = new SaveService({ game: this, bus: this.bus });
  }

  /**
   * Initialise all systems and services. Call once after construction.
   */
  init() {
    for (const system of this.systems.values()) system.init();
    this.settings.init();
    this.saves.init();
    return this;
  }

  /**
   * Access a system by its id.
   * @param {string} id
   * @returns {any}
   */
  get(id) {
    return this.systems.get(id) ?? null;
  }

  // ------------------------------------------------------------- lifecycle

  /**
   * Start a brand new game.
   * @param {object} characterInput see PlayerSystem.createCharacter
   * @returns {import('../utils/guards.js').Result}
   */
  newGame(characterInput) {
    this._resetState();

    const player = this.get('player');
    const result = player.createCharacter(characterInput);
    if (!result.ok) {
      this.isRunning = false;
      return result;
    }

    this.isRunning = true;
    this.get('goals').evaluate();
    this.bus.emit(EVENTS.GAME_STARTED, {
      player: { ...this.state.player },
      isNew: true,
    });

    this.get('notifications').push({
      title: `Willkommen, ${this.state.player.firstName}!`,
      message:
        'Dein Leben beginnt. Achte auf deine Bedürfnisse, such dir einen Job und bau dir etwas auf.',
      type: 'info',
      icon: 'branding.logo',
    });

    this.saves.save({ auto: true, reason: 'Neues Spiel' });
    this.resume();
    return ok({ player: this.state.player });
  }

  /**
   * Load the stored save game.
   * @returns {import('../utils/guards.js').Result}
   */
  loadGame() {
    const loaded = this.saves.load();
    if (!loaded.ok) return loaded;

    this.get('time').pause();
    this.state.replace(loaded.value.state);
    for (const system of this.systems.values()) system.onStateReplaced();
    this.settings.init();

    this.isRunning = Boolean(this.state.player.firstName) && this.state.player.alive !== false;
    if (!this.isRunning) {
      return fail('Der Spielstand enthält keinen spielbaren Charakter.', 'no_character');
    }

    this.get('goals').evaluate();
    this.bus.emit(EVENTS.GAME_LOADED, {
      player: { ...this.state.player },
      savedAt: loaded.value.savedAt,
      appliedMigrations: loaded.value.appliedMigrations,
    });
    this.bus.emit(EVENTS.GAME_STARTED, { player: { ...this.state.player }, isNew: false });
    return ok({ player: this.state.player, savedAt: loaded.value.savedAt });
  }

  /** Save the running game. */
  saveGame() {
    if (!this.isRunning) return fail('Es läuft kein Spiel.', 'no_game');
    return this.saves.save({ auto: false, reason: 'Manuell' });
  }

  /** Stop the simulation and drop the current character (back to main menu). */
  reset() {
    this.get('time').pause();
    this._resetState();
    this.isRunning = false;
    this.bus.emit(EVENTS.GAME_RESET, {});
  }

  /** Resume the clock at the configured default speed. */
  resume() {
    const time = this.get('time');
    const speed = this.state.settings.defaultSpeed ?? 'normal';
    time.setSpeed(speed === 'paused' ? 'normal' : speed);
  }

  /** Pause the clock. */
  pause() {
    this.get('time').pause();
  }

  /** Tear everything down (tests, hot reload). */
  destroy() {
    for (const system of this.systems.values()) system.dispose();
    this.saves.dispose();
    this.bus.clear();
    this.isRunning = false;
  }

  // ------------------------------------------------------------- internals

  /** @private */
  _resetState() {
    const preservedSettings = { ...this.state.settings };
    this.state.replace(createInitialState());
    Object.assign(this.state.settings, preservedSettings);
    for (const system of this.systems.values()) system.onStateReplaced();
  }
}
