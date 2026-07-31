/**
 * Owns `state.inventory`.
 *
 * Storage model
 * -------------
 * Every entry is `{ id, quantity, charges, acquiredDay }`.
 * - Stackable goods (food) use `quantity`; one use consumes one unit.
 * - Charge based consumables (shower gel, coffee beans) additionally track
 *   `charges` = quantity * definition.charges. One use spends one charge and
 *   the quantity is derived from the remaining charges.
 * - Durables have quantity 1 and are never consumed. They contribute passive
 *   `modifiers` and can unlock actions.
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import { getProduct, PRODUCTS } from '../data/index.js';
import { fail, ok } from '../utils/guards.js';

export class InventorySystem extends System {
  static get id() {
    return 'inventory';
  }

  init() {
    super.init();
    this._modifierCache = null;
    this.subs.on(EVENTS.INVENTORY_ITEM_ADDED, () => this._invalidate());
    this.subs.on(EVENTS.INVENTORY_ITEM_REMOVED, () => this._invalidate());
  }

  onStateReplaced() {
    this._invalidate();
  }

  /** @private */
  _invalidate() {
    this._modifierCache = null;
  }

  // --------------------------------------------------------------- reading

  /** @param {string} productId */
  getQuantity(productId) {
    return this.state.inventory.items[productId]?.quantity ?? 0;
  }

  /** Remaining charges for charge-based consumables (0 for other products). */
  getCharges(productId) {
    return this.state.inventory.items[productId]?.charges ?? 0;
  }

  /**
   * @param {string} productId
   * @param {number} [quantity]
   */
  has(productId, quantity = 1) {
    return this.getQuantity(productId) >= quantity;
  }

  /** True when the player owns at least one product of the given category. */
  ownsAnyOfCategory(category) {
    return Object.keys(this.state.inventory.items).some(
      (id) => getProduct(id)?.category === category && this.getQuantity(id) > 0,
    );
  }

  /** Total number of units carried. */
  get totalUnits() {
    return Object.values(this.state.inventory.items).reduce(
      (total, entry) => total + (entry.quantity ?? 0),
      0,
    );
  }

  /**
   * Entries enriched with their catalogue definition.
   * @returns {Array<object>}
   */
  list() {
    return Object.values(this.state.inventory.items)
      .map((entry) => {
        const definition = getProduct(entry.id);
        if (!definition) return null;
        return { ...definition, ...entry, definition };
      })
      .filter(Boolean)
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  }

  /** Entries grouped by category id. */
  listByCategory() {
    const groups = new Map();
    for (const entry of this.list()) {
      if (!groups.has(entry.category)) groups.set(entry.category, []);
      groups.get(entry.category).push(entry);
    }
    return groups;
  }

  /** Owned ingredients that the cooking action can use. */
  listIngredients() {
    return this.list().filter((entry) => entry.ingredient);
  }

  /** Owned ready-to-eat foods. */
  listEdibles() {
    return this.list().filter((entry) => entry.readyToEat);
  }

  /**
   * Sum of a passive modifier across all owned durables.
   * @param {string} key e.g. 'workoutBonus'
   * @returns {number}
   */
  getModifier(key) {
    if (!this._modifierCache) this._modifierCache = this._buildModifiers();
    return this._modifierCache[key] ?? 0;
  }

  /** All action ids unlocked by owned items. */
  getUnlockedActionIds() {
    if (!this._modifierCache) this._modifierCache = this._buildModifiers();
    return this._modifierCache.__actions;
  }

  /** @private */
  _buildModifiers() {
    /** @type {Record<string, any>} */
    const result = { __actions: new Set() };
    for (const id of Object.keys(this.state.inventory.items)) {
      if (this.getQuantity(id) <= 0) continue;
      const definition = getProduct(id);
      if (!definition) continue;
      for (const [key, value] of Object.entries(definition.modifiers ?? {})) {
        result[key] = (result[key] ?? 0) + value;
      }
      for (const actionId of definition.unlocksActions ?? []) {
        result.__actions.add(actionId);
      }
    }
    return result;
  }

  // --------------------------------------------------------------- writing

  /**
   * Add units to the inventory.
   * @param {string} productId
   * @param {number} [quantity]
   * @param {string} [reason]
   * @returns {import('../utils/guards.js').Result}
   */
  add(productId, quantity = 1, reason = 'Kauf') {
    const definition = getProduct(productId);
    if (!definition) return fail('Unbekannter Gegenstand.', 'unknown_product');
    const amount = Math.max(1, Math.floor(quantity));

    if (definition.durable && this.getQuantity(productId) > 0) {
      return fail(`${definition.name} besitzt du bereits.`, 'already_owned');
    }
    if (this.totalUnits + amount > this.state.inventory.capacity) {
      return fail('Dein Inventar ist voll.', 'inventory_full');
    }

    const time = this.game.get('time');
    const entry = this.state.inventory.items[productId] ?? {
      id: productId,
      quantity: 0,
      charges: 0,
      acquiredDay: time ? time.absoluteDay : 0,
    };
    entry.quantity += amount;
    if (definition.charges) entry.charges += amount * definition.charges;
    this.state.inventory.items[productId] = entry;

    this.bus.emit(EVENTS.INVENTORY_ITEM_ADDED, {
      productId,
      quantity: amount,
      total: entry.quantity,
      definition,
      reason,
    });
    return ok({ entry });
  }

  /**
   * Remove units from the inventory.
   * @param {string} productId
   * @param {number} [quantity]
   * @param {string} [reason]
   */
  remove(productId, quantity = 1, reason = 'Verbrauch') {
    const entry = this.state.inventory.items[productId];
    const definition = getProduct(productId);
    if (!entry || entry.quantity <= 0) {
      return fail('Diesen Gegenstand besitzt du nicht.', 'not_owned');
    }
    const amount = Math.max(1, Math.floor(quantity));
    if (entry.quantity < amount) {
      return fail('So viele Einheiten besitzt du nicht.', 'not_enough');
    }

    entry.quantity -= amount;
    if (definition?.charges) {
      entry.charges = Math.max(0, entry.charges - amount * definition.charges);
    }
    if (entry.quantity <= 0) delete this.state.inventory.items[productId];

    this.bus.emit(EVENTS.INVENTORY_ITEM_REMOVED, {
      productId,
      quantity: amount,
      total: entry.quantity,
      definition,
      reason,
    });
    return ok({ remaining: entry.quantity });
  }

  /**
   * Spend one use of a consumable: one charge, or one unit when the product
   * has no charge model.
   * @param {string} productId
   */
  consume(productId) {
    const definition = getProduct(productId);
    if (!definition) return fail('Unbekannter Gegenstand.', 'unknown_product');
    const entry = this.state.inventory.items[productId];
    if (!entry || entry.quantity <= 0) {
      return fail(`${definition.name} ist nicht vorrätig.`, 'not_owned');
    }

    if (definition.charges) {
      entry.charges = Math.max(0, entry.charges - 1);
      const newQuantity = Math.ceil(entry.charges / definition.charges);
      const consumedUnit = newQuantity < entry.quantity;
      entry.quantity = newQuantity;
      if (entry.quantity <= 0 || entry.charges <= 0) {
        delete this.state.inventory.items[productId];
      }
      this.bus.emit(EVENTS.INVENTORY_ITEM_USED, {
        productId,
        definition,
        chargesLeft: entry.charges,
        consumedUnit,
      });
      return ok({ chargesLeft: entry.charges });
    }

    entry.quantity -= 1;
    if (entry.quantity <= 0) delete this.state.inventory.items[productId];
    this.bus.emit(EVENTS.INVENTORY_ITEM_USED, {
      productId,
      definition,
      chargesLeft: 0,
      consumedUnit: true,
    });
    this.bus.emit(EVENTS.INVENTORY_ITEM_REMOVED, {
      productId,
      quantity: 1,
      total: entry.quantity,
      definition,
      reason: 'Verbrauch',
    });
    return ok({ remaining: entry.quantity });
  }

  /**
   * Remove one random owned product of a category (used by the "device broke"
   * event). Returns the removed definition or null.
   * @param {string} category
   */
  removeRandomOfCategory(category) {
    const candidates = PRODUCTS.filter(
      (product) => product.category === category && this.getQuantity(product.id) > 0,
    );
    if (!candidates.length) return null;
    const chosen = this.state.rng.pick(candidates);
    this.remove(chosen.id, 1, 'Defekt');
    return chosen;
  }

  /** Total purchase value of everything owned (used in the statistics screen). */
  getPortfolioValue() {
    return this.list().reduce((total, entry) => total + entry.price * entry.quantity, 0);
  }
}
