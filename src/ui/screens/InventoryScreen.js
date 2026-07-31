/**
 * Inventory screen - owned goods, consumption and passive item effects.
 */
import { Screen } from '../Screen.js';
import { EVENTS } from '../../core/events.js';
import { ITEM_CATEGORIES } from '../../data/items.js';
import { NEED_BY_ID } from '../../data/needs.js';
import {
  badge,
  button,
  card,
  emptyState,
  icon,
  statTile,
} from '../components/primitives.js';
import { el, replaceChildren } from '../../utils/dom.js';
import { formatDelta, formatDuration, formatMoney } from '../../utils/format.js';

const CATEGORY_LABEL = Object.fromEntries(
  [{ id: 'food', label: 'Lebensmittel' }, ...ITEM_CATEGORIES].map((entry) => [entry.id, entry.label]),
);

export class InventoryScreen extends Screen {
  static get id() {
    return 'inventory';
  }

  static get title() {
    return 'Inventar';
  }

  static get subtitle() {
    return 'Dein Besitz und was er dir bringt';
  }

  render() {
    this.nodes = {
      tiles: el('div', { className: 'grid grid--tiles' }),
      groups: el('div', { className: 'inventory-groups' }),
    };

    return el('div', {
      className: 'screen screen--inventory',
      children: [
        this.nodes.tiles,
        card({ title: 'Besitz', iconKey: 'nav.inventory', children: [this.nodes.groups] }),
      ],
    });
  }

  onMount() {
    this.refresh();
    const refresh = () => this.refresh();
    this.subs.on(EVENTS.INVENTORY_ITEM_ADDED, refresh);
    this.subs.on(EVENTS.INVENTORY_ITEM_REMOVED, refresh);
    this.subs.on(EVENTS.INVENTORY_ITEM_USED, refresh);
  }

  refresh() {
    const inventory = this.system('inventory');

    replaceChildren(
      this.nodes.tiles,
      statTile({
        label: 'Gegenstände',
        value: String(inventory.totalUnits),
        hint: `Kapazität ${this.game.state.inventory.capacity}`,
        iconKey: 'nav.inventory',
        tone: 'info',
      }),
      statTile({
        label: 'Anschaffungswert',
        value: formatMoney(inventory.getPortfolioValue(), { short: true }),
        hint: 'Summe der Kaufpreise',
        iconKey: 'ui.money',
        tone: 'neutral',
      }),
      statTile({
        label: 'Zutaten',
        value: String(inventory.listIngredients().reduce((sum, entry) => sum + entry.quantity, 0)),
        hint: 'Für die Aktion "Kochen"',
        iconKey: 'actions.cook',
        tone: 'success',
      }),
      statTile({
        label: 'Essbereit',
        value: String(inventory.listEdibles().reduce((sum, entry) => sum + entry.quantity, 0)),
        hint: 'Direkt verzehrbar',
        iconKey: 'categories.food',
        tone: 'success',
      }),
    );

    const groups = inventory.listByCategory();
    if (groups.size === 0) {
      replaceChildren(
        this.nodes.groups,
        emptyState({
          title: 'Dein Inventar ist leer',
          message: 'Im Einkaufen-Bereich findest du Lebensmittel und Ausrüstung.',
          iconKey: 'nav.shopping',
          action: button({
            label: 'Zum Einkaufen',
            variant: 'primary',
            onClick: () => this.ui.navigate('shopping'),
          }),
        }),
      );
      return;
    }

    replaceChildren(
      this.nodes.groups,
      ...[...groups.entries()].map(([categoryId, entries]) =>
        el('section', {
          className: 'inventory-group',
          children: [
            el('h3', {
              className: 'inventory-group__title',
              text: `${CATEGORY_LABEL[categoryId] ?? categoryId} (${entries.length})`,
            }),
            el('div', {
              className: 'inventory-grid',
              children: entries.map((entry) => this._buildItem(entry)),
            }),
          ],
        }),
      ),
    );
  }

  /** @private */
  _buildItem(entry) {
    const effects = el('div', { className: 'item-card__effects' });
    for (const [needId, delta] of Object.entries(entry.effects?.needs ?? {})) {
      const need = NEED_BY_ID[needId];
      if (!need) continue;
      const positive = need.inverted ? delta < 0 : delta > 0;
      effects.append(
        el('span', {
          className: ['effect-chip', positive ? 'is-positive' : 'is-negative'],
          attrs: { title: need.label },
          children: [icon(need.icon, { size: 13 }), el('span', { text: formatDelta(delta) })],
        }),
      );
    }
    if (Number.isFinite(entry.effects?.nutrition) && entry.effects.nutrition !== 0) {
      effects.append(
        el('span', {
          className: ['effect-chip', entry.effects.nutrition > 0 ? 'is-positive' : 'is-negative'],
          attrs: { title: 'Ernährung' },
          children: [icon('categories.food', { size: 13 }), el('span', { text: formatDelta(entry.effects.nutrition) })],
        }),
      );
    }
    for (const [key, value] of Object.entries(entry.modifiers ?? {})) {
      effects.append(badge(`${key} ${formatDelta(value)}`, 'accent'));
    }

    const usable = Boolean(entry.readyToEat || entry.consumable);

    return el('article', {
      className: 'item-card',
      attrs: { 'data-product': entry.id },
      children: [
        el('div', { className: 'item-card__visual', children: [icon(entry.asset, { size: 40 })] }),
        el('div', {
          className: 'item-card__body',
          children: [
            el('div', {
              className: 'item-card__head',
              children: [
                el('strong', { className: 'item-card__title', text: entry.name }),
                badge(`×${entry.quantity}`, 'neutral'),
                entry.durable ? badge('Dauerhaft', 'info') : null,
                entry.ingredient ? badge('Zutat', 'accent') : null,
              ],
            }),
            el('p', { className: 'item-card__description', text: entry.description }),
            effects.childElementCount ? effects : null,
            entry.charges
              ? el('p', {
                  className: 'muted',
                  text: `Verbleibende Anwendungen: ${entry.charges}`,
                })
              : null,
          ],
        }),
        el('div', {
          className: 'item-card__cta',
          children: [
            usable
              ? button({
                  label: entry.useLabel ?? (entry.category === 'food' ? 'Essen' : 'Benutzen'),
                  variant: 'primary',
                  size: 'sm',
                  title: `Dauer: ${formatDuration(entry.useDurationMinutes ?? 10)}`,
                  onClick: () => this.ui.useItem(entry.id),
                })
              : badge('Passiver Nutzen', 'success', { iconKey: 'ui.check' }),
            entry.ingredient
              ? button({
                  label: 'Kochen',
                  variant: 'secondary',
                  size: 'sm',
                  onClick: () => this.ui.runAction('cook', { ingredientId: entry.id }),
                })
              : null,
          ],
        }),
      ],
    });
  }
}
