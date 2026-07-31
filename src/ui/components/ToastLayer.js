/**
 * Transient notification toasts.
 *
 * Listens to {@link EVENTS.NOTIFICATION_PUSHED} and renders at most
 * {@link TOAST_MAX_VISIBLE} toasts. Respects the "animations" setting: with
 * animations disabled toasts appear and disappear instantly.
 */
import { EVENTS } from '../../core/events.js';
import { TOAST_DURATION_MS, TOAST_MAX_VISIBLE } from '../../config/balance.js';
import { SubscriptionGroup } from '../../core/EventBus.js';
import { el } from '../../utils/dom.js';
import { icon } from './primitives.js';

export class ToastLayer {
  /**
   * @param {object} context
   * @param {import('../../core/Game.js').Game} context.game
   * @param {import('../../core/EventBus.js').EventBus} context.bus
   */
  constructor({ game, bus }) {
    this.game = game;
    this.bus = bus;
    this.subs = new SubscriptionGroup(bus);
    /** @type {Array<{node: HTMLElement, timer: number}>} */
    this.active = [];
    this.root = el('div', {
      className: 'toast-layer',
      attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'false' },
    });
    this.subs.on(EVENTS.NOTIFICATION_PUSHED, ({ notification, toast }) => {
      if (toast !== false) this.show(notification);
    });
  }

  /**
   * @param {object} notification
   */
  show(notification) {
    const node = el('div', {
      className: ['toast', `toast--${notification.type}`],
      children: [
        icon(notification.icon ?? 'ui.info', { size: 20, className: 'toast__icon' }),
        el('div', {
          className: 'toast__content',
          children: [
            el('strong', { className: 'toast__title', text: notification.title }),
            notification.message
              ? el('p', { className: 'toast__message', text: notification.message })
              : null,
          ],
        }),
        el('button', {
          className: 'toast__close',
          attrs: { type: 'button', 'aria-label': 'Schließen' },
          children: [icon('ui.close', { size: 14 })],
          on: { click: () => this._dismiss(node) },
        }),
      ],
    });

    if (!this.game.state.settings.animations) node.classList.add('toast--no-anim');

    this.root.append(node);
    const timer = globalThis.setTimeout(() => this._dismiss(node), TOAST_DURATION_MS);
    this.active.push({ node, timer });

    while (this.active.length > TOAST_MAX_VISIBLE) {
      const oldest = this.active.shift();
      if (oldest) this._dismiss(oldest.node, true);
    }
    return node;
  }

  /** @private */
  _dismiss(node, immediate = false) {
    const index = this.active.findIndex((entry) => entry.node === node);
    if (index >= 0) {
      globalThis.clearTimeout(this.active[index].timer);
      this.active.splice(index, 1);
    }
    if (!node.isConnected) return;

    if (immediate || !this.game.state.settings.animations) {
      node.remove();
      return;
    }
    node.classList.add('is-leaving');
    globalThis.setTimeout(() => node.remove(), 220);
  }

  /** Remove every visible toast. */
  clear() {
    for (const entry of this.active) globalThis.clearTimeout(entry.timer);
    this.active.length = 0;
    this.root.replaceChildren();
  }

  dispose() {
    this.clear();
    this.subs.dispose();
    this.root.remove();
  }
}
