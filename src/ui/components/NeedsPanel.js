/**
 * Live needs display.
 *
 * Used by the dashboard and the character screen. Updates surgically on
 * `player:needChanged` - only the affected bar is touched.
 */
import { EVENTS } from '../../core/events.js';
import { NEED_DEFINITIONS } from '../../data/needs.js';
import {
  NEED_CRITICAL_THRESHOLD,
  NEED_LOW_THRESHOLD,
  STRESS_CRITICAL_THRESHOLD,
  STRESS_HIGH_THRESHOLD,
} from '../../config/balance.js';
import { SubscriptionGroup } from '../../core/EventBus.js';
import { el, setClass, setText } from '../../utils/dom.js';
import { clamp } from '../../utils/math.js';
import { icon } from './primitives.js';

/**
 * Status of a need value: 'ok' | 'low' | 'critical'.
 * @param {string} needId
 * @param {number} value
 */
export function needStatus(needId, value) {
  if (needId === 'stress') {
    if (value >= STRESS_CRITICAL_THRESHOLD) return 'critical';
    if (value >= STRESS_HIGH_THRESHOLD) return 'low';
    return 'ok';
  }
  if (value <= NEED_CRITICAL_THRESHOLD) return 'critical';
  if (value <= NEED_LOW_THRESHOLD) return 'low';
  return 'ok';
}

export class NeedsPanel {
  /**
   * @param {object} context
   * @param {import('../../core/Game.js').Game} context.game
   * @param {import('../../core/EventBus.js').EventBus} context.bus
   * @param {object} [options]
   * @param {boolean} [options.compact]
   */
  constructor({ game, bus }, { compact = false } = {}) {
    this.game = game;
    this.bus = bus;
    this.subs = new SubscriptionGroup(bus);
    this.compact = compact;
    /** @type {Map<string, {row: HTMLElement, fill: HTMLElement, value: HTMLElement}>} */
    this.rows = new Map();
    this.root = this._build();
    this.subs.on(EVENTS.PLAYER_NEED_CHANGED, ({ needId }) => this.update(needId));
    this.subs.on(EVENTS.GAME_LOADED, () => this.updateAll());
    this.updateAll();
  }

  /** @private */
  _build() {
    const list = el('div', {
      className: ['needs-panel', this.compact ? 'needs-panel--compact' : ''],
    });

    for (const need of NEED_DEFINITIONS) {
      const fill = el('div', { className: 'needs-panel__fill' });
      const value = el('span', { className: 'needs-panel__value' });
      const track = el('div', {
        className: 'needs-panel__track',
        attrs: {
          role: 'progressbar',
          'aria-valuemin': '0',
          'aria-valuemax': '100',
          'aria-label': need.label,
        },
        children: [fill],
      });

      const row = el('div', {
        className: 'needs-panel__row',
        attrs: { title: need.description, 'data-need': need.id },
        children: [
          icon(need.icon, { size: 18, className: 'needs-panel__icon' }),
          el('div', {
            className: 'needs-panel__body',
            children: [
              el('div', {
                className: 'needs-panel__head',
                children: [
                  el('span', { className: 'needs-panel__label', text: need.label }),
                  value,
                ],
              }),
              track,
            ],
          }),
        ],
      });
      row.style.setProperty('--need-color', `var(${need.colorVar})`);

      this.rows.set(need.id, { row, fill, value, track });
      list.append(row);
    }
    return list;
  }

  /** @param {string} needId */
  update(needId) {
    const entry = this.rows.get(needId);
    if (!entry) return;
    const raw = this.game.get('needs').get(needId);
    const value = clamp(raw, 0, 100);
    entry.fill.style.width = `${value}%`;
    entry.track.setAttribute('aria-valuenow', String(Math.round(value)));
    setText(entry.value, `${Math.round(value)}`);

    const status = needStatus(needId, value);
    setClass(entry.row, 'is-low', status === 'low');
    setClass(entry.row, 'is-critical', status === 'critical');
  }

  updateAll() {
    for (const need of NEED_DEFINITIONS) this.update(need.id);
  }

  dispose() {
    this.subs.dispose();
    this.root.remove();
  }
}
