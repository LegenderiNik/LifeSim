/**
 * Screen router.
 *
 * Screens are constructed on navigation and disposed on leave. Only one screen
 * is mounted at a time, so there is exactly one set of live subscriptions -
 * this keeps the update cost of the running simulation predictable.
 */
import { EVENTS } from '../core/events.js';
import { clear } from '../utils/dom.js';

export class Router {
  /**
   * @param {object} context
   * @param {HTMLElement} context.container
   * @param {import('../core/Game.js').Game} context.game
   * @param {import('../core/EventBus.js').EventBus} context.bus
   * @param {import('./UIManager.js').UIManager} context.ui
   */
  constructor({ container, game, bus, ui }) {
    this.container = container;
    this.game = game;
    this.bus = bus;
    this.ui = ui;
    /** @type {Map<string, typeof import('./Screen.js').Screen>} */
    this.routes = new Map();
    /** @type {import('./Screen.js').Screen|null} */
    this.current = null;
    this.currentId = null;
  }

  /**
   * @param {typeof import('./Screen.js').Screen} ScreenClass
   */
  register(ScreenClass) {
    this.routes.set(ScreenClass.id, ScreenClass);
    return this;
  }

  /** @param {string} id */
  has(id) {
    return this.routes.has(id);
  }

  /**
   * Navigate to a screen.
   * @param {string} id
   * @param {object} [params]
   */
  navigate(id, params = {}) {
    const ScreenClass = this.routes.get(id);
    if (!ScreenClass) {
      // eslint-disable-next-line no-console
      console.warn(`[Router] Unbekannter Screen "${id}"`);
      return false;
    }
    if (this.currentId === id && !params.force) {
      return true;
    }

    if (this.current) this.current.unmount();
    clear(this.container);

    const screen = new ScreenClass({ game: this.game, bus: this.bus, ui: this.ui });
    screen.params = params;
    screen.mount(this.container);

    this.current = screen;
    this.currentId = id;
    this.container.scrollTop = 0;

    this.bus.emit(EVENTS.UI_SCREEN_CHANGED, {
      screenId: id,
      title: ScreenClass.title,
      subtitle: ScreenClass.subtitle,
      params,
    });
    return true;
  }

  /** Re-render the current screen (after a state replacement). */
  refresh() {
    if (this.currentId) this.navigate(this.currentId, { force: true });
  }

  /** Unmount everything. */
  destroy() {
    if (this.current) this.current.unmount();
    this.current = null;
    this.currentId = null;
    clear(this.container);
  }
}
