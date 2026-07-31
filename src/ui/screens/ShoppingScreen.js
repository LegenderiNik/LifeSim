/**
 * Shopping screen - shops and their catalogues.
 *
 * Product data comes exclusively from the ShopSystem; nothing is hardcoded
 * here (see architecture rule "no shop content in the UI").
 */
import { Screen } from '../Screen.js';
import { EVENTS } from '../../core/events.js';
import { NEED_BY_ID } from '../../data/needs.js';
import { AssetRegistry } from '../../assets/AssetRegistry.js';
import { badge, button, card, emptyState, icon } from '../components/primitives.js';
import { el, replaceChildren, setSvg } from '../../utils/dom.js';
import { formatDelta, formatDuration, formatMoney } from '../../utils/format.js';

export class ShoppingScreen extends Screen {
  static get id() {
    return 'shopping';
  }

  static get title() {
    return 'Einkaufen';
  }

  static get subtitle() {
    return 'Geschäfte, Preise und Öffnungszeiten';
  }

  render() {
    this.selectedShopId = this.system('shop').listShops()[0]?.id ?? null;
    this.nodes = {
      shopList: el('div', { className: 'shop-list' }),
      catalogue: el('div', { className: 'shop-catalogue' }),
      header: el('div', { className: 'shop-header' }),
    };

    return el('div', {
      className: 'screen screen--shopping',
      children: [
        el('div', {
          className: 'shopping-layout',
          children: [
            card({ title: 'Geschäfte', iconKey: 'nav.shopping', children: [this.nodes.shopList] }),
            card({ title: 'Sortiment', iconKey: 'categories.food', children: [this.nodes.header, this.nodes.catalogue] }),
          ],
        }),
      ],
    });
  }

  onMount() {
    this.refresh();
    const refresh = () => this.refresh();
    this.subs.on(EVENTS.PLAYER_MONEY_CHANGED, refresh);
    this.subs.on(EVENTS.INVENTORY_ITEM_ADDED, refresh);
    this.subs.on(EVENTS.INVENTORY_ITEM_REMOVED, refresh);
    this.subs.on(EVENTS.DAY_CHANGED, refresh);
    this.subs.on(EVENTS.TIME_ADVANCED, () => this.refreshShopList());
  }

  refresh() {
    this.refreshShopList();
    this.refreshCatalogue();
  }

  refreshShopList() {
    const shops = this.system('shop').listShops();
    replaceChildren(
      this.nodes.shopList,
      ...shops.map((shop) => {
        const logo = el('div', { className: 'shop-item__logo' });
        setSvg(logo, AssetRegistry.markup(shop.logo));
        return el('button', {
          className: ['shop-item', shop.id === this.selectedShopId ? 'is-active' : '', shop.open ? '' : 'is-closed'],
          attrs: { type: 'button' },
          children: [
            logo,
            el('div', {
              className: 'shop-item__body',
              children: [
                el('strong', { text: shop.name }),
                el('span', { className: 'shop-item__tagline', text: shop.tagline }),
                el('span', {
                  className: 'shop-item__hours',
                  text: shop.openHours
                    ? `${String(shop.openHours.from).padStart(2, '0')}:00 – ${String(shop.openHours.to).padStart(2, '0')}:00 Uhr`
                    : 'Durchgehend geöffnet',
                }),
              ],
            }),
            shop.open ? badge('Offen', 'success') : badge('Geschlossen', 'danger'),
          ],
          on: {
            click: () => {
              this.selectedShopId = shop.id;
              this.refresh();
            },
          },
        });
      }),
    );
  }

  refreshCatalogue() {
    const shopSystem = this.system('shop');
    const shop = shopSystem.listShops().find((entry) => entry.id === this.selectedShopId);
    if (!shop) {
      replaceChildren(this.nodes.catalogue, emptyState({ title: 'Kein Geschäft gewählt', iconKey: 'nav.shopping' }));
      return;
    }

    const trip = shopSystem.getTripCost(shop.id);
    replaceChildren(
      this.nodes.header,
      el('div', {
        className: 'shop-header__inner',
        children: [
          el('div', {
            children: [
              el('h3', { className: 'shop-header__title', text: shop.name }),
              el('p', { className: 'shop-header__description', text: shop.description }),
            ],
          }),
          el('div', {
            className: 'shop-header__meta',
            children: [
              badge(`Fahrt: ${formatDuration(trip.minutes)}`, 'neutral', { iconKey: 'ui.clock' }),
              badge(`Fahrtkosten: ${formatMoney(trip.cost)}`, 'neutral', { iconKey: 'ui.money' }),
              shop.open ? badge('Geöffnet', 'success') : badge('Geschlossen', 'danger'),
            ],
          }),
        ],
      }),
    );

    const catalogue = shopSystem.getCatalogue(shop.id);
    replaceChildren(
      this.nodes.catalogue,
      ...catalogue.map((product) => this._buildProduct(shop, product)),
    );
  }

  /** @private */
  _buildProduct(shop, product) {
    const effects = el('div', { className: 'product-card__effects' });
    for (const [needId, delta] of Object.entries(product.effects?.needs ?? {})) {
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
    if (product.cooking) {
      effects.append(badge(`Gekocht: +${product.cooking.hunger} Sättigung`, 'accent', { iconKey: 'actions.cook' }));
    }
    for (const [key, value] of Object.entries(product.modifiers ?? {})) {
      effects.append(badge(`${key} ${formatDelta(value)}`, 'accent'));
    }

    const blocked = !shop.open || product.alreadyOwnedDurable || !product.affordable;
    const blockedReason = !shop.open
      ? 'Das Geschäft ist gerade geschlossen.'
      : product.alreadyOwnedDurable
        ? 'Besitzt du bereits.'
        : !product.affordable
          ? 'Nicht genug Geld.'
          : '';

    return el('article', {
      className: ['product-card', blocked ? 'is-blocked' : ''],
      attrs: { 'data-product': product.id },
      children: [
        el('div', { className: 'product-card__visual', children: [icon(product.asset, { size: 40 })] }),
        el('div', {
          className: 'product-card__body',
          children: [
            el('div', {
              className: 'product-card__head',
              children: [
                el('strong', { className: 'product-card__title', text: product.name }),
                badge(product.subcategory ?? '', 'neutral'),
                product.owned > 0 ? badge(`Besitz: ${product.owned}`, 'info') : null,
              ],
            }),
            el('p', { className: 'product-card__description', text: product.description }),
            effects.childElementCount ? effects : null,
          ],
        }),
        el('div', {
          className: 'product-card__cta',
          children: [
            el('strong', { className: 'product-card__price', text: formatMoney(product.price) }),
            button({
              label: 'Kaufen',
              variant: 'primary',
              size: 'sm',
              disabled: blocked,
              title: blockedReason,
              onClick: () => this._buy(shop.id, product, 1),
            }),
            product.durable
              ? null
              : button({
                  label: '5× kaufen',
                  variant: 'secondary',
                  size: 'sm',
                  disabled: !shop.open,
                  title: `5 × ${product.name}`,
                  onClick: () => this._buy(shop.id, product, 5),
                }),
          ],
        }),
      ],
    });
  }

  /** @private */
  _buy(shopId, product, quantity) {
    const result = this.system('shop').buy(shopId, product.id, quantity);
    if (!result.ok) {
      this.ui.toast({ title: 'Kauf nicht möglich', message: result.reason, type: 'warning', icon: 'ui.warning' });
      return;
    }
    this.ui.toast({
      title: 'Gekauft',
      message: `${product.name}${quantity > 1 ? ` ×${quantity}` : ''} für ${formatMoney(result.value.total)}.`,
      type: 'success',
      icon: 'nav.shopping',
    });
  }
}
