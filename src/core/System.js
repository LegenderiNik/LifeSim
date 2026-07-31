/**
 * Base class for every gameplay system.
 *
 * A system owns exactly one slice of the {@link GameState}, exposes an
 * intention-revealing API to the rest of the game and communicates outward
 * only through the {@link EventBus}. Systems may *read* other systems through
 * `this.game.get(id)` but must never write foreign state slices.
 */
import { SubscriptionGroup } from './EventBus.js';

export class System {
  /**
   * @param {object} context
   * @param {import('./GameState.js').GameState} context.state
   * @param {import('./EventBus.js').EventBus} context.bus
   * @param {import('./Game.js').Game} context.game
   */
  constructor({ state, bus, game }) {
    /** @type {import('./GameState.js').GameState} */
    this.state = state;
    /** @type {import('./EventBus.js').EventBus} */
    this.bus = bus;
    /** @type {import('./Game.js').Game} */
    this.game = game;
    /** @type {SubscriptionGroup} */
    this.subs = new SubscriptionGroup(bus);
    this._initialised = false;
  }

  /** Unique system id. Must be overridden. */
  static get id() {
    throw new Error('System subclasses must define a static id');
  }

  /** Convenience instance accessor for the static id. */
  get id() {
    return /** @type {typeof System} */ (this.constructor).id;
  }

  /**
   * Register event subscriptions and derive cached values.
   * Called once, after every system has been constructed, so cross-system
   * lookups are safe here.
   */
  init() {
    this._initialised = true;
  }

  /**
   * Called after a save game has been loaded or a new game was created, so the
   * system can rebuild derived state from the (possibly replaced) state object.
   */
  onStateReplaced() {}

  /** Drop all subscriptions. Called on hard reset / teardown. */
  dispose() {
    this.subs.dispose();
    this._initialised = false;
  }
}
