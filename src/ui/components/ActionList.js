/**
 * Renders executable actions.
 *
 * The list is produced entirely from {@link ActionSystem#getAvailable}: labels,
 * durations, costs and the reason an action is blocked all come from the
 * system, never from the UI. Clicking runs the action through the system.
 */
import { EVENTS } from '../../core/events.js';
import { SubscriptionGroup } from '../../core/EventBus.js';
import { NEED_BY_ID } from '../../data/needs.js';
import { el, replaceChildren } from '../../utils/dom.js';
import { formatDelta, formatDuration, formatMoney } from '../../utils/format.js';
import { badge, emptyState, icon } from './primitives.js';

export class ActionList {
  /**
   * @param {object} context
   * @param {import('../../core/Game.js').Game} context.game
   * @param {import('../../core/EventBus.js').EventBus} context.bus
   * @param {import('../UIManager.js').UIManager} context.ui
   * @param {object} [options]
   * @param {string[]} [options.categories] restrict to these category ids
   * @param {boolean} [options.highlightOnly] only actions flagged as highlight
   * @param {number} [options.limit]
   * @param {boolean} [options.hideUnavailable] hide actions that need missing items
   */
  constructor({ game, bus, ui }, options = {}) {
    this.game = game;
    this.bus = bus;
    this.ui = ui;
    this.options = { categories: null, highlightOnly: false, limit: 0, hideUnavailable: true, ...options };
    this.subs = new SubscriptionGroup(bus);
    this.root = el('div', { className: 'action-list' });

    const refresh = () => this.refresh();
    this.subs.on(EVENTS.ACTION_COMPLETED, refresh);
    this.subs.on(EVENTS.DAY_CHANGED, refresh);
    this.subs.on(EVENTS.TIME_ADVANCED, refresh);
    this.subs.on(EVENTS.INVENTORY_ITEM_ADDED, refresh);
    this.subs.on(EVENTS.INVENTORY_ITEM_REMOVED, refresh);
    this.subs.on(EVENTS.CAREER_JOB_STARTED, refresh);
    this.subs.on(EVENTS.CAREER_JOB_ENDED, refresh);
    this.subs.on(EVENTS.PLAYER_MONEY_CHANGED, refresh);

    this.refresh();
  }

  refresh() {
    const actions = this.game.get('actions');
    let list = actions.getAvailable();

    if (this.options.categories) {
      list = list.filter((entry) => this.options.categories.includes(entry.category));
    }
    if (this.options.highlightOnly) {
      list = list.filter((entry) => entry.highlight);
    }
    if (this.options.hideUnavailable) {
      list = list.filter((entry) => !(entry.hidden && !entry.available));
    }
    // Available first, then by category order in the data file.
    list.sort((a, b) => Number(b.available) - Number(a.available));
    if (this.options.limit > 0) list = list.slice(0, this.options.limit);

    if (list.length === 0) {
      replaceChildren(
        this.root,
        emptyState({
          title: 'Keine Aktivitäten verfügbar',
          message: 'Kaufe Ausrüstung oder warte, bis Abklingzeiten abgelaufen sind.',
          iconKey: 'nav.activities',
        }),
      );
      return;
    }

    replaceChildren(this.root, ...list.map((entry) => this._buildCard(entry)));
  }

  /** @private */
  _buildCard(entry) {
    const meta = el('div', { className: 'action-card__meta' });
    meta.append(
      el('span', {
        className: 'action-card__meta-item',
        children: [icon('ui.clock', { size: 14 }), el('span', { text: formatDuration(entry.durationTotal) })],
      }),
    );
    if (entry.costTotal > 0) {
      meta.append(
        el('span', {
          className: 'action-card__meta-item',
          children: [icon('ui.money', { size: 14 }), el('span', { text: formatMoney(entry.costTotal) })],
        }),
      );
    }

    const effects = el('div', { className: 'action-card__effects' });
    for (const [needId, delta] of Object.entries(entry.effects?.needs ?? {})) {
      const need = NEED_BY_ID[needId];
      if (!need || !delta) continue;
      const positive = need.inverted ? delta < 0 : delta > 0;
      effects.append(
        el('span', {
          className: ['effect-chip', positive ? 'is-positive' : 'is-negative'],
          attrs: { title: `${need.label} ${formatDelta(delta)}` },
          children: [icon(need.icon, { size: 13 }), el('span', { text: formatDelta(delta) })],
        }),
      );
    }
    for (const [skillId, xp] of Object.entries(entry.skillXp ?? {})) {
      if (!xp) continue;
      effects.append(
        el('span', {
          className: 'effect-chip is-skill',
          attrs: { title: `Skill-XP: ${skillId}` },
          children: [icon('nav.skills', { size: 13 }), el('span', { text: `+${xp}` })],
        }),
      );
    }

    const node = el('button', {
      className: ['action-card', entry.available ? '' : 'is-disabled'],
      attrs: {
        type: 'button',
        disabled: entry.available ? null : true,
        title: entry.available ? entry.description : entry.blockedReason,
        'data-action': entry.id,
      },
      children: [
        el('div', { className: 'action-card__icon', children: [icon(entry.icon, { size: 22 })] }),
        el('div', {
          className: 'action-card__body',
          children: [
            el('div', {
              className: 'action-card__title-row',
              children: [
                el('strong', { className: 'action-card__title', text: entry.name }),
                entry.available ? null : badge('Gesperrt', 'warning', { iconKey: 'ui.lock' }),
              ],
            }),
            el('p', {
              className: 'action-card__description',
              text: entry.available ? entry.description : entry.blockedReason,
            }),
            meta,
            effects.childElementCount ? effects : null,
          ],
        }),
      ],
      on: { click: () => this.ui.runAction(entry.id) },
    });
    return node;
  }

  dispose() {
    this.subs.dispose();
    this.root.remove();
  }
}
