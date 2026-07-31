/**
 * Base class for full screens.
 *
 * Rules for every screen (enforced by review, documented in CLAUDE.md):
 * - never mutate the game state directly, always call a system method
 * - never contain balancing numbers or content, always read from data/systems
 * - subscribe through `this.subs` so unmounting cannot leak listeners
 */
import { SubscriptionGroup } from '../core/EventBus.js';
import { el } from '../utils/dom.js';

export class Screen {
  /**
   * @param {object} context
   * @param {import('../core/Game.js').Game} context.game
   * @param {import('../core/EventBus.js').EventBus} context.bus
   * @param {import('./UIManager.js').UIManager} context.ui
   */
  constructor({ game, bus, ui }) {
    this.game = game;
    this.bus = bus;
    this.ui = ui;
    this.subs = new SubscriptionGroup(bus);
    /** @type {HTMLElement|null} */
    this.root = null;
  }

  /** Screen id, matching the router key. Must be overridden. */
  static get id() {
    throw new Error('Screen subclasses must define a static id');
  }

  /** Heading shown in the content header. */
  static get title() {
    return '';
  }

  /** Optional sub heading. */
  static get subtitle() {
    return '';
  }

  /**
   * Build the screen DOM. Called once per mount.
   * @returns {HTMLElement}
   */
  render() {
    return el('div', { className: 'screen' });
  }

  /** Called after the screen has been inserted into the document. */
  onMount() {}

  /** Called before the screen is removed. */
  onUnmount() {}

  /** Internal: mount into a container. */
  mount(container) {
    this.root = this.render();
    container.append(this.root);
    this.onMount();
    return this.root;
  }

  /** Internal: unmount and clean up. */
  unmount() {
    this.onUnmount();
    this.subs.dispose();
    this.root?.remove();
    this.root = null;
  }

  /** Shorthand for a system lookup. */
  system(id) {
    return this.game.get(id);
  }
}
