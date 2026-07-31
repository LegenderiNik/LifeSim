import { describe, it, expect } from 'vitest';
import { createTestGame, advanceToHour, sustainNeeds } from '../helpers.js';
import { EVENTS } from '../../src/core/events.js';
import { getProduct } from '../../src/data/index.js';

describe('InventorySystem', () => {
  it('enthält die Startausstattung', () => {
    const game = createTestGame();
    const inventory = game.get('inventory');
    expect(inventory.getQuantity('food_sandwich')).toBeGreaterThan(0);
    expect(inventory.has('item_shower_gel')).toBe(true);
    game.destroy();
  });

  it('fügt Gegenstände hinzu und entfernt sie', () => {
    const game = createTestGame();
    const inventory = game.get('inventory');
    inventory.add('food_apple', 3, 'Test');
    const before = inventory.getQuantity('food_apple');
    inventory.remove('food_apple', 2, 'Test');
    expect(inventory.getQuantity('food_apple')).toBe(before - 2);
    game.destroy();
  });

  it('verhindert doppelten Kauf dauerhafter Gegenstände', () => {
    const game = createTestGame();
    const inventory = game.get('inventory');
    inventory.add('item_laptop', 1, 'Test');
    const second = inventory.add('item_laptop', 1, 'Test');
    expect(second.ok).toBe(false);
    expect(second.code).toBe('already_owned');
    game.destroy();
  });

  it('lehnt unbekannte Produkte ab', () => {
    const game = createTestGame();
    const result = game.get('inventory').add('gibtesnicht', 1);
    expect(result.ok).toBe(false);
    expect(result.code).toBe('unknown_product');
    game.destroy();
  });

  it('verbraucht Ladungen von Verbrauchsgütern', () => {
    const game = createTestGame();
    const inventory = game.get('inventory');
    const definition = getProduct('item_shower_gel');
    const chargesBefore = inventory.getCharges('item_shower_gel');
    expect(chargesBefore).toBe(definition.charges);
    inventory.consume('item_shower_gel');
    expect(inventory.getCharges('item_shower_gel')).toBe(chargesBefore - 1);
    game.destroy();
  });

  it('summiert Modifikatoren getragener Gegenstände', () => {
    const game = createTestGame();
    const inventory = game.get('inventory');
    expect(inventory.getModifier('applicationBonus')).toBe(0);
    inventory.add('item_business_outfit', 1, 'Test');
    expect(inventory.getModifier('applicationBonus')).toBeGreaterThan(0);
    game.destroy();
  });

  it('schaltet Aktionen über Gegenstände frei', () => {
    const game = createTestGame();
    const actions = game.get('actions');
    expect(actions.check('study_online').ok).toBe(false);
    game.get('inventory').add('item_laptop', 1, 'Test');
    expect(actions.check('study_online').ok).toBe(true);
    game.destroy();
  });

  it('emittiert Inventarereignisse', () => {
    const game = createTestGame();
    const added = [];
    game.bus.on(EVENTS.INVENTORY_ITEM_ADDED, (payload) => added.push(payload.productId));
    game.get('inventory').add('food_pizza', 1, 'Test');
    expect(added).toContain('food_pizza');
    game.destroy();
  });
});

describe('ShopSystem', () => {
  it('listet Geschäfte mit Öffnungszeiten', () => {
    const game = createTestGame();
    const shops = game.get('shop').listShops();
    expect(shops.length).toBeGreaterThanOrEqual(4);
    expect(shops.every((shop) => 'open' in shop)).toBe(true);
    game.destroy();
  });

  it('liefert das Sortiment eines Shops aus den Daten', () => {
    const game = createTestGame();
    const catalogue = game.get('shop').getCatalogue('supermarket');
    expect(catalogue.length).toBeGreaterThan(5);
    expect(catalogue.every((product) => product.shopIds.includes('supermarket'))).toBe(true);
    game.destroy();
  });

  it('kauft ein Produkt, zieht Geld ab und kostet Zeit', () => {
    const game = createTestGame();
    advanceToHour(game, 10);
    const finance = game.get('finance');
    const inventory = game.get('inventory');
    const time = game.get('time');

    const balanceBefore = finance.balance;
    const minutesBefore = time.totalMinutes;
    const owned = inventory.getQuantity('food_apple');

    const result = game.get('shop').buy('supermarket', 'food_apple', 2);
    expect(result.ok).toBe(true);
    expect(inventory.getQuantity('food_apple')).toBe(owned + 2);
    expect(finance.balance).toBeLessThan(balanceBefore);
    expect(time.totalMinutes).toBeGreaterThan(minutesBefore);
    game.destroy();
  });

  it('verweigert Käufe bei geschlossenem Geschäft', () => {
    const game = createTestGame();
    sustainNeeds(game);
    advanceToHour(game, 3);
    const result = game.get('shop').buy('supermarket', 'food_apple', 1);
    expect(result.ok).toBe(false);
    expect(result.code).toBe('shop_closed');
    game.destroy();
  });

  it('verweigert Käufe ohne ausreichendes Guthaben', () => {
    const game = createTestGame();
    advanceToHour(game, 12);
    const finance = game.get('finance');
    finance.charge(finance.balance, { description: 'Alles ausgeben', category: 'shopping' });
    const result = game.get('shop').buy('electronics', 'item_laptop', 1);
    expect(result.ok).toBe(false);
    expect(result.code).toBe('insufficient_funds');
    expect(game.get('inventory').has('item_laptop')).toBe(false);
    game.destroy();
  });
});
