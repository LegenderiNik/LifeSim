/**
 * Owns `state.finance`.
 *
 * All money in the game flows through {@link FinanceSystem#charge} and
 * {@link FinanceSystem#deposit}. No other system touches the balance directly,
 * which guarantees a complete, consistent transaction log.
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import {
  OVERDRAFT_DAILY_INTEREST,
  OVERDRAFT_LIMIT,
  TRANSACTION_LOG_LIMIT,
} from '../config/balance.js';
import { fail, ok } from '../utils/guards.js';
import { roundMoney } from '../utils/math.js';
import { formatMoney } from '../utils/format.js';

/** Transaction categories with German labels for the finance screen. */
export const TRANSACTION_CATEGORIES = Object.freeze([
  { id: 'salary', label: 'Gehalt', kind: 'income' },
  { id: 'bonus', label: 'Sonderzahlung', kind: 'income' },
  { id: 'refund', label: 'Erstattung', kind: 'income' },
  { id: 'rent', label: 'Miete', kind: 'expense' },
  { id: 'utilities', label: 'Nebenkosten', kind: 'expense' },
  { id: 'deposit', label: 'Kaution', kind: 'expense' },
  { id: 'groceries', label: 'Lebensmittel', kind: 'expense' },
  { id: 'shopping', label: 'Einkäufe', kind: 'expense' },
  { id: 'health', label: 'Gesundheit', kind: 'expense' },
  { id: 'education', label: 'Bildung', kind: 'expense' },
  { id: 'leisure', label: 'Freizeit', kind: 'expense' },
  { id: 'transport', label: 'Transport', kind: 'expense' },
  { id: 'fees', label: 'Gebühren & Zinsen', kind: 'expense' },
  { id: 'event', label: 'Sonstiges', kind: 'expense' },
]);

const CATEGORY_LABELS = Object.fromEntries(
  TRANSACTION_CATEGORIES.map((category) => [category.id, category.label]),
);

export class FinanceSystem extends System {
  static get id() {
    return 'finance';
  }

  init() {
    super.init();
    this.subs.on(EVENTS.DAY_CHANGED, () => this._onDayChanged());
    this.subs.on(EVENTS.MONTH_CHANGED, (payload) => this._onMonthChanged(payload));
    this._ensureMonthKey();
  }

  onStateReplaced() {
    this._ensureMonthKey();
  }

  // --------------------------------------------------------------- reading

  get balance() {
    return this.state.finance.balance;
  }

  /** Balance including the overdraft head room. */
  get availableFunds() {
    return this.state.finance.balance - OVERDRAFT_LIMIT;
  }

  /**
   * @param {number} amount
   * @param {boolean} [allowOverdraft]
   */
  canAfford(amount, allowOverdraft = false) {
    if (!Number.isFinite(amount)) return false;
    const limit = allowOverdraft ? OVERDRAFT_LIMIT : 0;
    return roundMoney(this.state.finance.balance - amount) >= limit;
  }

  /** Newest transactions first. */
  getTransactions(limit = 50) {
    return this.state.finance.transactions.slice(0, limit);
  }

  /**
   * Recurring monthly obligations, collected from the systems that own them.
   * @returns {Array<{id:string,label:string,amount:number,category:string}>}
   */
  getFixedCosts() {
    const housing = this.game.get('housing');
    return housing ? housing.getRecurringCosts() : [];
  }

  /** Sum of all recurring monthly obligations. */
  getFixedCostTotal() {
    return roundMoney(this.getFixedCosts().reduce((total, entry) => total + entry.amount, 0));
  }

  /** Income / expenses of the running calendar month. */
  getCurrentMonth() {
    this._ensureMonthKey();
    const month = this.state.finance.currentMonth;
    return { ...month, balance: roundMoney(month.income - month.expenses) };
  }

  /** Completed months, newest first. */
  getMonthlyHistory(limit = 12) {
    return this.state.finance.monthlyHistory.slice(0, limit);
  }

  /**
   * Projected weekly net income from the current employment.
   */
  getWeeklyIncome() {
    const career = this.game.get('career');
    return career ? career.getWeeklyWageEstimate() : 0;
  }

  // --------------------------------------------------------------- writing

  /**
   * Take money from the player.
   * @param {number} amount positive euro amount
   * @param {object} options
   * @param {string} options.description
   * @param {string} options.category
   * @param {boolean} [options.allowOverdraft]
   * @returns {import('../utils/guards.js').Result}
   */
  charge(amount, { description, category = 'event', allowOverdraft = false } = {}) {
    const value = roundMoney(Math.abs(amount ?? 0));
    if (value === 0) return ok({ amount: 0 });
    if (!this.canAfford(value, allowOverdraft)) {
      this.bus.emit(EVENTS.FINANCE_PAYMENT_FAILED, { amount: value, description, category });
      return fail(
        `Nicht genug Geld. Benötigt: ${formatMoney(value)}, verfügbar: ${formatMoney(this.balance)}.`,
        'insufficient_funds',
      );
    }
    this._applyTransaction(-value, description, category);
    return ok({ amount: value, balance: this.balance });
  }

  /**
   * Give money to the player.
   * @param {number} amount positive euro amount
   * @param {object} options
   * @param {string} options.description
   * @param {string} options.category
   */
  deposit(amount, { description, category = 'salary' } = {}) {
    const value = roundMoney(Math.abs(amount ?? 0));
    if (value === 0) return ok({ amount: 0 });
    this._applyTransaction(value, description, category);
    return ok({ amount: value, balance: this.balance });
  }

  /**
   * Charge without the affordability check - used for unavoidable obligations
   * such as rent. The balance may end up negative (debt) and a late fee is
   * applied by the caller when appropriate.
   */
  forceCharge(amount, { description, category = 'event' } = {}) {
    const value = roundMoney(Math.abs(amount ?? 0));
    if (value === 0) return ok({ amount: 0, covered: true });
    const covered = this.canAfford(value, true);
    this._applyTransaction(-value, description, category);
    if (!covered) {
      this.bus.emit(EVENTS.FINANCE_PAYMENT_FAILED, { amount: value, description, category });
    }
    return ok({ amount: value, covered, balance: this.balance });
  }

  /** @private */
  _applyTransaction(signedAmount, description, category) {
    const finance = this.state.finance;
    const time = this.game.get('time');
    const date = time ? time.getDate() : null;

    finance.balance = roundMoney(finance.balance + signedAmount);

    const transaction = {
      id: `tx_${finance.transactions.length}_${date?.absoluteDay ?? 0}_${Math.abs(signedAmount)}`,
      absoluteDay: date?.absoluteDay ?? 0,
      minuteOfDay: date?.minuteOfDay ?? 0,
      dateLabel: date ? `${String(date.day).padStart(2, '0')}.${String(date.monthIndex + 1).padStart(2, '0')}.${date.year}` : '',
      description: description || CATEGORY_LABELS[category] || 'Transaktion',
      category,
      categoryLabel: CATEGORY_LABELS[category] ?? 'Sonstiges',
      amount: roundMoney(signedAmount),
      type: signedAmount >= 0 ? 'income' : 'expense',
      balanceAfter: finance.balance,
    };

    finance.transactions.unshift(transaction);
    if (finance.transactions.length > TRANSACTION_LOG_LIMIT) {
      finance.transactions.length = TRANSACTION_LOG_LIMIT;
    }

    this._ensureMonthKey();
    if (signedAmount >= 0) {
      finance.currentMonth.income = roundMoney(finance.currentMonth.income + signedAmount);
      finance.lifetimeIncome = roundMoney(finance.lifetimeIncome + signedAmount);
    } else {
      finance.currentMonth.expenses = roundMoney(finance.currentMonth.expenses - signedAmount);
      finance.lifetimeExpenses = roundMoney(finance.lifetimeExpenses - signedAmount);
    }

    const stats = this.game.get('statistics');
    if (stats) {
      if (signedAmount >= 0) stats.increment('moneyEarned', signedAmount);
      else stats.increment('moneySpent', -signedAmount);
      stats.setMax('highestBalance', finance.balance);
    }

    this.bus.emit(EVENTS.FINANCE_TRANSACTION, { transaction, balance: finance.balance });
    this.bus.emit(EVENTS.PLAYER_MONEY_CHANGED, {
      balance: finance.balance,
      delta: transaction.amount,
      transaction,
    });
  }

  /** @private */
  _ensureMonthKey() {
    const time = this.game.get('time');
    if (!time) return;
    const date = time.getDate();
    const key = `${date.year}-${String(date.monthIndex + 1).padStart(2, '0')}`;
    const current = this.state.finance.currentMonth;
    if (current.key !== key) {
      current.key = key;
      if (!Number.isFinite(current.income)) current.income = 0;
      if (!Number.isFinite(current.expenses)) current.expenses = 0;
    }
  }

  /** @private */
  _onDayChanged() {
    const finance = this.state.finance;
    if (finance.balance < 0) {
      const interest = roundMoney(Math.abs(finance.balance) * OVERDRAFT_DAILY_INTEREST);
      if (interest >= 0.01) {
        this._applyTransaction(-interest, 'Dispozinsen', 'fees');
        this.bus.emit(EVENTS.FINANCE_DEBT_CHANGED, { balance: finance.balance, interest });
      }
    }
  }

  /** @private */
  _onMonthChanged({ previous }) {
    const finance = this.state.finance;
    const closed = {
      key: finance.currentMonth.key,
      label: previous ? `${previous.monthName} ${previous.year}` : finance.currentMonth.key,
      income: roundMoney(finance.currentMonth.income),
      expenses: roundMoney(finance.currentMonth.expenses),
      balance: roundMoney(finance.currentMonth.income - finance.currentMonth.expenses),
    };
    finance.monthlyHistory.unshift(closed);
    if (finance.monthlyHistory.length > 36) finance.monthlyHistory.length = 36;
    finance.currentMonth = { income: 0, expenses: 0, key: '' };
    this._ensureMonthKey();
  }
}
