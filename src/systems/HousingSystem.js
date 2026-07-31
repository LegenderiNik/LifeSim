/**
 * Owns `state.housing`.
 *
 * Handles leases, deposits, the monthly rent charge and everything the home
 * contributes to gameplay: comfort, sleep quality and a small daily mood bonus.
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import {
  BILLING_DAY,
  DEPOSIT_REFUND_RATE,
  DEPOSIT_RENT_FACTOR,
  HOUSING_DAILY_MOOD,
  LATE_PAYMENT_FEE,
  SLEEP_QUALITY_MAX_FACTOR,
  SLEEP_QUALITY_MIN_FACTOR,
} from '../config/balance.js';
import { APARTMENTS, getApartment, STARTER_APARTMENT_ID } from '../data/apartments.js';
import { fail, ok } from '../utils/guards.js';
import { clamp, mapRange, roundMoney } from '../utils/math.js';
import { formatMoney } from '../utils/format.js';

export class HousingSystem extends System {
  static get id() {
    return 'housing';
  }

  init() {
    super.init();
    this.subs.on(EVENTS.DAY_CHANGED, (payload) => this._onDayChanged(payload));
  }

  // --------------------------------------------------------------- reading

  /** @returns {object|null} */
  get current() {
    return getApartment(this.state.housing.apartmentId) ?? null;
  }

  /** Monthly cold rent, including permanent modifications from events. */
  getRent() {
    const apartment = this.current;
    if (!apartment) return 0;
    return roundMoney(this.state.housing.rentOverride ?? apartment.rent);
  }

  getUtilities() {
    return this.current?.utilities ?? 0;
  }

  /** Cold rent + utilities. */
  getMonthlyCost() {
    return roundMoney(this.getRent() + this.getUtilities());
  }

  /** Comfort of the home including item bonuses, 0-100. */
  getComfort() {
    const apartment = this.current;
    if (!apartment) return 0;
    const inventory = this.game.get('inventory');
    const bonus = inventory ? inventory.getModifier('comfortBonus') : 0;
    return clamp(apartment.comfort + bonus, 0, 100);
  }

  /** Multiplier applied to energy regained while sleeping. */
  getSleepQualityFactor() {
    return mapRange(
      this.getComfort(),
      0,
      100,
      SLEEP_QUALITY_MIN_FACTOR,
      SLEEP_QUALITY_MAX_FACTOR,
    );
  }

  /** Recurring obligations reported to the finance screen. */
  getRecurringCosts() {
    const apartment = this.current;
    if (!apartment) return [];
    return [
      { id: 'rent', label: `Miete ${apartment.name}`, amount: this.getRent(), category: 'rent' },
      { id: 'utilities', label: 'Nebenkosten', amount: this.getUtilities(), category: 'utilities' },
    ];
  }

  /** Deposit required to move into an apartment. */
  getDeposit(apartment) {
    return roundMoney((apartment?.rent ?? 0) * DEPOSIT_RENT_FACTOR);
  }

  /** Total up-front cost of a move (deposit + first month), minus the refund. */
  getMoveInCost(apartment) {
    const deposit = this.getDeposit(apartment);
    const firstRent = roundMoney((apartment?.rent ?? 0) + (apartment?.utilities ?? 0));
    const refund = roundMoney(this.state.housing.depositPaid * DEPOSIT_REFUND_RATE);
    return { deposit, firstRent, refund, total: roundMoney(deposit + firstRent - refund) };
  }

  /** All apartments annotated with availability information. */
  listOffers() {
    return APARTMENTS.map((apartment) => {
      const check = this.checkRequirements(apartment.id);
      return {
        ...apartment,
        isCurrent: apartment.id === this.state.housing.apartmentId,
        cost: this.getMoveInCost(apartment),
        available: check.ok,
        blockedReason: check.ok ? null : check.reason,
      };
    });
  }

  /**
   * Validate a move without performing it.
   * @param {string} apartmentId
   * @returns {import('../utils/guards.js').Result}
   */
  checkRequirements(apartmentId) {
    const apartment = getApartment(apartmentId);
    if (!apartment) return fail('Diese Wohnung existiert nicht.', 'unknown_apartment');
    if (apartmentId === this.state.housing.apartmentId) {
      return fail('Hier wohnst du bereits.', 'already_living_here');
    }

    const finance = this.game.get('finance');
    const cost = this.getMoveInCost(apartment);
    if (finance && !finance.canAfford(cost.total)) {
      return fail(
        `Für Kaution und erste Miete brauchst du ${formatMoney(cost.total)}.`,
        'insufficient_funds',
      );
    }

    const requiredIncome = apartment.requirements?.minWeeklyIncome ?? 0;
    if (requiredIncome > 0) {
      const career = this.game.get('career');
      const weeklyIncome = career ? career.getWeeklyWageEstimate() : 0;
      if (weeklyIncome < requiredIncome) {
        return fail(
          `Die Vermietung verlangt ein Wocheneinkommen von mindestens ${formatMoney(requiredIncome, { short: true })}.`,
          'insufficient_income',
        );
      }
    }

    return ok({ apartment, cost });
  }

  // --------------------------------------------------------------- writing

  /**
   * Assign the starter apartment for a brand new character. No costs.
   * @param {string} [apartmentId]
   */
  assignStarterHome(apartmentId = STARTER_APARTMENT_ID) {
    const apartment = getApartment(apartmentId);
    if (!apartment) return fail('Startwohnung nicht gefunden.', 'unknown_apartment');
    const time = this.game.get('time');
    this.state.housing.apartmentId = apartment.id;
    this.state.housing.sinceDay = time ? time.absoluteDay : 0;
    this.state.housing.depositPaid = 0;
    this.state.housing.rentOverride = null;
    this.state.housing.history = [apartment.id];
    this.bus.emit(EVENTS.HOUSING_CHANGED, { apartment, isStarter: true });
    return ok({ apartment });
  }

  /**
   * Sign a lease and move in.
   * @param {string} apartmentId
   * @returns {import('../utils/guards.js').Result}
   */
  moveIn(apartmentId) {
    const check = this.checkRequirements(apartmentId);
    if (!check.ok) return check;

    const { apartment, cost } = check.value;
    const finance = this.game.get('finance');
    const time = this.game.get('time');

    if (cost.refund > 0) {
      finance.deposit(cost.refund, {
        description: `Kautionsrückzahlung ${this.current?.name ?? ''}`.trim(),
        category: 'refund',
      });
    }

    const payment = finance.charge(cost.deposit + cost.firstRent, {
      description: `Einzug ${apartment.name} (Kaution + erste Miete)`,
      category: 'deposit',
    });
    if (!payment.ok) return payment;

    const previous = this.current;
    this.state.housing.apartmentId = apartment.id;
    this.state.housing.sinceDay = time ? time.absoluteDay : 0;
    this.state.housing.depositPaid = cost.deposit;
    this.state.housing.rentOverride = null;
    if (!this.state.housing.history.includes(apartment.id)) {
      this.state.housing.history.push(apartment.id);
    }

    const stats = this.game.get('statistics');
    if (stats) stats.increment('movesCompleted', 1);

    const needs = this.game.get('needs');
    if (needs) needs.applyDeltas({ mood: 10, energy: -12, stress: 4 }, 'Umzug');
    if (time) time.advance(240, { reason: 'Umzug' });

    this.bus.emit(EVENTS.HOUSING_CHANGED, { apartment, previous, cost });
    return ok({ apartment, cost });
  }

  /**
   * Permanently multiply the rent (used by the rent increase event).
   * @param {number} multiplier
   */
  applyRentMultiplier(multiplier) {
    if (!Number.isFinite(multiplier) || multiplier <= 0) return;
    const before = this.getRent();
    this.state.housing.rentOverride = roundMoney(before * multiplier);
    this.bus.emit(EVENTS.HOUSING_RENT_CHANGED, {
      previous: before,
      rent: this.state.housing.rentOverride,
    });
  }

  // ------------------------------------------------------------ simulation

  /** @private */
  _onDayChanged({ date }) {
    if (!this.current) return;

    // Daily comfort bonus on mood.
    const needs = this.game.get('needs');
    if (needs) {
      const bonus = (this.getComfort() / 100) * HOUSING_DAILY_MOOD;
      needs.modify('mood', bonus, 'Wohnkomfort');
    }

    if (date.day === BILLING_DAY) this._chargeMonthlyBills();
  }

  /** @private */
  _chargeMonthlyBills() {
    const finance = this.game.get('finance');
    const apartment = this.current;
    if (!finance || !apartment) return;

    const rent = this.getRent();
    const utilities = this.getUtilities();

    const rentResult = finance.forceCharge(rent, {
      description: `Miete ${apartment.name}`,
      category: 'rent',
    });
    const utilityResult = finance.forceCharge(utilities, {
      description: `Nebenkosten ${apartment.name}`,
      category: 'utilities',
    });

    const covered = rentResult.value.covered && utilityResult.value.covered;
    if (!covered) {
      finance.forceCharge(LATE_PAYMENT_FEE, {
        description: 'Mahngebühr',
        category: 'fees',
      });
      const needs = this.game.get('needs');
      if (needs) needs.applyDeltas({ stress: 12, mood: -8 }, 'Zahlungsrückstand');
    }

    this.bus.emit(EVENTS.FINANCE_BILLS_PAID, {
      rent,
      utilities,
      total: roundMoney(rent + utilities),
      covered,
    });
  }
}
