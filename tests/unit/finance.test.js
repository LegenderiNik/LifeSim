import { describe, it, expect } from 'vitest';
import { createTestGame, advanceHours, sustainNeeds } from '../helpers.js';
import { EVENTS } from '../../src/core/events.js';
import { MINUTES_PER_DAY, OVERDRAFT_LIMIT } from '../../src/config/balance.js';

describe('FinanceSystem', () => {
  it('startet mit dem gewählten Startkapital', () => {
    const game = createTestGame({ startMoney: 1000, backgroundId: 'worker' });
    // worker: +600 Bonus
    expect(game.get('finance').balance).toBe(1600);
    game.destroy();
  });

  it('bucht Ausgaben ab und protokolliert sie', () => {
    const game = createTestGame();
    const finance = game.get('finance');
    const before = finance.balance;
    const result = finance.charge(120, { description: 'Testkauf', category: 'shopping' });
    expect(result.ok).toBe(true);
    expect(finance.balance).toBe(before - 120);
    const [tx] = finance.getTransactions(1);
    expect(tx.description).toBe('Testkauf');
    expect(tx.type).toBe('expense');
    expect(tx.amount).toBe(-120);
    expect(tx.balanceAfter).toBe(finance.balance);
    game.destroy();
  });

  it('verweigert Ausgaben ohne Deckung', () => {
    const game = createTestGame();
    const finance = game.get('finance');
    const before = finance.balance;
    const result = finance.charge(before + 1000, { description: 'Zu teuer', category: 'shopping' });
    expect(result.ok).toBe(false);
    expect(result.code).toBe('insufficient_funds');
    expect(finance.balance).toBe(before);
    game.destroy();
  });

  it('bucht Einnahmen und aktualisiert Statistiken', () => {
    const game = createTestGame();
    const finance = game.get('finance');
    const stats = game.get('statistics');
    const earnedBefore = stats.get('moneyEarned');
    finance.deposit(250, { description: 'Testlohn', category: 'salary' });
    expect(stats.get('moneyEarned')).toBe(earnedBefore + 250);
    game.destroy();
  });

  it('emittiert player:moneyChanged', () => {
    const game = createTestGame();
    let payload = null;
    game.bus.on(EVENTS.PLAYER_MONEY_CHANGED, (data) => {
      payload = data;
    });
    game.get('finance').deposit(50, { description: 'Test', category: 'bonus' });
    expect(payload?.delta).toBe(50);
    game.destroy();
  });

  it('erlaubt forceCharge ins Minus innerhalb des Dispolimits', () => {
    const game = createTestGame();
    const finance = game.get('finance');
    const result = finance.forceCharge(finance.balance + 500, {
      description: 'Miete',
      category: 'rent',
    });
    expect(result.ok).toBe(true);
    expect(result.value.covered).toBe(true); // innerhalb des Dispos
    expect(finance.balance).toBeLessThan(0);
    game.destroy();
  });

  it('meldet fehlende Deckung jenseits des Dispolimits', () => {
    const game = createTestGame();
    const finance = game.get('finance');
    const result = finance.forceCharge(finance.balance - OVERDRAFT_LIMIT + 200, {
      description: 'Sehr teure Miete',
      category: 'rent',
    });
    expect(result.ok).toBe(true);
    expect(result.value.covered).toBe(false);
    expect(finance.balance).toBeLessThan(OVERDRAFT_LIMIT);
    game.destroy();
  });

  it('berechnet Dispozinsen auf negative Salden', () => {
    const game = createTestGame();
    const finance = game.get('finance');
    finance.forceCharge(finance.balance + 800, { description: 'Test', category: 'rent' });
    game.get('time').advance(MINUTES_PER_DAY, { reason: 'Test' });

    const interest = finance.getTransactions(40).find((tx) => tx.category === 'fees');
    expect(interest, 'Es wurden keine Dispozinsen gebucht').toBeTruthy();
    expect(interest.amount).toBeLessThan(0);
    expect(interest.description).toBe('Dispozinsen');
    game.destroy();
  });

  it('kennt das Dispolimit', () => {
    const game = createTestGame();
    const finance = game.get('finance');
    expect(finance.canAfford(finance.balance + 100, true)).toBe(true);
    expect(finance.canAfford(finance.balance - OVERDRAFT_LIMIT + 100, true)).toBe(false);
    game.destroy();
  });

  it('bucht Miete und Nebenkosten am Monatsersten ab', () => {
    const game = createTestGame();
    sustainNeeds(game);
    const finance = game.get('finance');
    const housing = game.get('housing');
    let billed = null;
    game.bus.on(EVENTS.FINANCE_BILLS_PAID, (payload) => {
      billed = payload;
    });
    // 1. März -> 1. April sind 31 Tage
    game.get('time').advance(31 * MINUTES_PER_DAY, { reason: 'Test' });
    expect(billed).toBeTruthy();
    expect(billed.total).toBe(housing.getMonthlyCost());
    expect(finance.getTransactions(30).some((tx) => tx.category === 'rent')).toBe(true);
    game.destroy();
  });

  it('schließt Monatsbilanzen ab', () => {
    const game = createTestGame();
    sustainNeeds(game);
    const finance = game.get('finance');
    game.get('time').advance(31 * MINUTES_PER_DAY, { reason: 'Test' });
    const history = finance.getMonthlyHistory();
    expect(history.length).toBeGreaterThan(0);
    expect(history[0]).toHaveProperty('balance');
    game.destroy();
  });
});
