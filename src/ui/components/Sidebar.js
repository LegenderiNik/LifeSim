/**
 * Primary navigation.
 *
 * Renders one button per entry of {@link NAV_ITEMS}. The active state follows
 * the router through `ui:screenChanged` - the sidebar never decides which
 * screen is active on its own.
 */
import { EVENTS } from '../../core/events.js';
import { NAV_ITEMS } from '../../config/gameConfig.js';
import { GAME_VERSION } from '../../config/version.js';
import { SubscriptionGroup } from '../../core/EventBus.js';
import { el, setClass, setText } from '../../utils/dom.js';
import { icon } from './primitives.js';
import { AssetRegistry } from '../../assets/AssetRegistry.js';

export class Sidebar {
  /**
   * @param {object} context
   * @param {import('../../core/EventBus.js').EventBus} context.bus
   * @param {(screenId: string) => void} context.onNavigate
   */
  constructor({ bus, onNavigate }) {
    this.bus = bus;
    this.onNavigate = onNavigate;
    this.subs = new SubscriptionGroup(bus);
    /** @type {Map<string, HTMLElement>} */
    this.buttons = new Map();
    this.root = this._build();
    this._bind();
  }

  /** @private */
  _build() {
    const brandMark = el('div', { className: 'sidebar__mark' });
    brandMark.innerHTML = AssetRegistry.markup('branding.logo');

    const brand = el('div', {
      className: 'sidebar__brand',
      children: [
        brandMark,
        el('div', {
          className: 'sidebar__brand-text',
          children: [
            el('span', { className: 'sidebar__brand-title', text: 'Life Simulator' }),
            el('span', { className: 'sidebar__brand-version', text: `v${GAME_VERSION}` }),
          ],
        }),
      ],
    });

    const nav = el('nav', { className: 'sidebar__nav', attrs: { 'aria-label': 'Hauptnavigation' } });
    for (const item of NAV_ITEMS) {
      const badge = el('span', { className: 'sidebar__badge', attrs: { hidden: true } });
      const node = el('button', {
        className: 'sidebar__item',
        attrs: { type: 'button', 'data-screen': item.id, 'aria-current': 'false' },
        children: [
          icon(item.icon, { size: 20, className: 'sidebar__item-icon' }),
          el('span', { className: 'sidebar__item-label', text: item.label }),
          item.accessKey
            ? el('kbd', { className: 'sidebar__item-key', text: item.accessKey })
            : null,
          badge,
        ],
        on: { click: () => this.onNavigate(item.id) },
      });
      node._badge = badge;
      this.buttons.set(item.id, node);
      nav.append(node);
    }

    return el('aside', {
      className: 'sidebar',
      children: [brand, nav, el('div', { className: 'sidebar__footer', children: [] })],
    });
  }

  /** @private */
  _bind() {
    this.subs.on(EVENTS.UI_SCREEN_CHANGED, ({ screenId }) => this.setActive(screenId));
  }

  /** @param {string} screenId */
  setActive(screenId) {
    for (const [id, node] of this.buttons) {
      const active = id === screenId;
      setClass(node, 'is-active', active);
      node.setAttribute('aria-current', active ? 'page' : 'false');
    }
  }

  /**
   * Show a counter badge on a nav entry (e.g. open applications).
   * @param {string} screenId
   * @param {number} count
   */
  setBadge(screenId, count) {
    const node = this.buttons.get(screenId);
    if (!node?._badge) return;
    const visible = Number(count) > 0;
    node._badge.hidden = !visible;
    setText(node._badge, visible ? String(count) : '');
  }

  dispose() {
    this.subs.dispose();
    this.root.remove();
  }
}
