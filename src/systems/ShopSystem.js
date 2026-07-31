/**
 * Purchasing.
 *
 * The shop system owns no state slice of its own beyond `world.visitedShopIds`;
 * it orchestrates FinanceSystem, InventorySystem and TimeSystem so that buying
 * something always costs money *and* time.
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import { SHOPS, getShop } from '../data/shops.js';
import { getLocation } from '../data/locations.js';
import { getProduct, productsForShop } from '../data/index.js';
import { fail, ok } from '../utils/guards.js';
import { clamp, roundMoney } from '../utils/math.js';
import { formatMoney } from '../utils/format.js';

/** Time spent per shopping trip, in minutes (travel is added on top). */
const SHOPPING_MINUTES = 20;

export class ShopSystem extends System {
  static get id() {
    return 'shop';
  }

  // --------------------------------------------------------------- reading

  /** All shops with their open state. */
  listShops() {
    return SHOPS.map((shop) => ({
      ...shop,
      open: this.isOpen(shop.id),
      visited: this.state.world.visitedShopIds.includes(shop.id),
      productCount: productsForShop(shop.id).length,
    }));
  }

  /** @param {string} shopId */
  isOpen(shopId) {
    const shop = getShop(shopId);
    const time = this.game.get('time');
    if (!shop || !time) return false;
    if (!shop.openHours) return true;
    const hour = time.hour;
    return hour >= shop.openHours.from && hour < shop.openHours.to;
  }

  /**
   * Catalogue of a shop, annotated for the UI.
   * @param {string} shopId
   */
  getCatalogue(shopId) {
    const inventory = this.game.get('inventory');
    const finance = this.game.get('finance');
    return productsForShop(shopId).map((product) => ({
      ...product,
      owned: inventory?.getQuantity(product.id) ?? 0,
      affordable: finance?.canAfford(this.getPrice(product.id)) ?? false,
      price: this.getPrice(product.id),
      alreadyOwnedDurable: Boolean(product.durable) && (inventory?.getQuantity(product.id) ?? 0) > 0,
    }));
  }

  /**
   * Effective price of a product.
   * @param {string} productId
   */
  getPrice(productId) {
    return roundMoney(getProduct(productId)?.price ?? 0);
  }

  /** Travel time and cost to reach a shop. */
  getTripCost(shopId) {
    const shop = getShop(shopId);
    const location = getLocation(shop?.locationId ?? 'city');
    const inventory = this.game.get('inventory');
    const discount = clamp(inventory?.getModifier('transportDiscount') ?? 0, 0, 0.9);
    return {
      minutes: (location?.travelMinutes ?? 0) * 2 + SHOPPING_MINUTES,
      cost: roundMoney((location?.travelCost ?? 0) * 2 * (1 - discount)),
    };
  }

  // --------------------------------------------------------------- writing

  /**
   * Buy a product.
   * @param {string} shopId
   * @param {string} productId
   * @param {number} [quantity]
   * @returns {import('../utils/guards.js').Result}
   */
  buy(shopId, productId, quantity = 1) {
    const shop = getShop(shopId);
    if (!shop) return fail('Dieses Geschäft existiert nicht.', 'unknown_shop');
    if (!this.isOpen(shopId)) {
      const { from, to } = shop.openHours ?? { from: 0, to: 24 };
      return fail(
        `${shop.name} ist geschlossen (geöffnet ${String(from).padStart(2, '0')}:00 - ${String(to).padStart(2, '0')}:00 Uhr).`,
        'shop_closed',
      );
    }

    const catalogue = this.getCatalogue(shopId);
    const product = catalogue.find((entry) => entry.id === productId);
    if (!product) return fail('Dieses Produkt gibt es hier nicht.', 'unknown_product');

    const amount = Math.max(1, Math.floor(quantity));
    if (product.durable && product.owned > 0) {
      return fail(`${product.name} besitzt du bereits.`, 'already_owned');
    }

    const inventory = this.game.get('inventory');
    const finance = this.game.get('finance');
    const time = this.game.get('time');
    const stats = this.game.get('statistics');

    const trip = this.getTripCost(shopId);
    const goodsTotal = roundMoney(product.price * amount);
    const total = roundMoney(goodsTotal + trip.cost);

    if (!finance.canAfford(total)) {
      return fail(
        `Nicht genug Geld. Benötigt: ${formatMoney(total)} (inkl. Fahrtkosten).`,
        'insufficient_funds',
      );
    }

    // Reserve inventory space before taking money.
    const capacityCheck = inventory.add(productId, amount, `Kauf bei ${shop.name}`);
    if (!capacityCheck.ok) return capacityCheck;

    const payment = finance.charge(goodsTotal, {
      description: `${product.name}${amount > 1 ? ` x${amount}` : ''} - ${shop.name}`,
      category: product.category === 'food' ? 'groceries' : this._categoryFor(product),
    });
    if (!payment.ok) {
      inventory.remove(productId, amount, 'Kauf storniert');
      return payment;
    }

    if (trip.cost > 0) {
      finance.charge(trip.cost, { description: 'Fahrtkosten', category: 'transport' });
    }

    if (time) time.advance(trip.minutes, { reason: `Einkauf ${shop.name}` });

    const needs = this.game.get('needs');
    if (needs) needs.applyDeltas({ energy: -3, hunger: -2 }, 'Einkauf');

    if (!this.state.world.visitedShopIds.includes(shopId)) {
      this.state.world.visitedShopIds.push(shopId);
    }
    if (stats) stats.increment('itemsBought', amount);

    return ok({ product, quantity: amount, total });
  }

  /** @private */
  _categoryFor(product) {
    switch (product.category) {
      case 'hygiene':
        return 'health';
      case 'clothing':
      case 'electronics':
      case 'books':
      case 'lifestyle':
        return 'shopping';
      default:
        return 'shopping';
    }
  }
}
