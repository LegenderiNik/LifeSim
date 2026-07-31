/**
 * Translates a declarative effect payload into system calls.
 *
 * Used by the event system (and available to any future content system such as
 * quests). Keeping this in one place means new content can be authored purely
 * as data - see `src/data/events.js` for the supported keys.
 *
 * Supported keys: needs, nutrition, fitness, money, skillXp, items,
 * rentMultiplier, relationship, meetRandomNpc, performance, reliability,
 * promotionProgress, interviewScore, flags, advanceHours.
 */
import { getProduct } from '../data/index.js';
import { MINUTES_PER_HOUR } from '../config/balance.js';
import { roundMoney } from '../utils/math.js';

export class EffectApplier {
  /** @param {import('../core/Game.js').Game} game */
  constructor(game) {
    this.game = game;
  }

  /**
   * Resolve a money value that may be expressed as a directive string.
   *   42                -> 42
   *   'range:20:65'     -> random integer in [20, 65]
   *   'weekWage:0.5'    -> half a weekly wage
   * @param {number|string} value
   * @returns {number}
   */
  resolveAmount(value) {
    if (Number.isFinite(value)) return value;
    if (typeof value !== 'string') return 0;

    const [kind, ...args] = value.split(':');
    const rng = this.game.state.rng;

    if (kind === 'range') {
      const min = Number(args[0]);
      const max = Number(args[1]);
      if (!Number.isFinite(min) || !Number.isFinite(max)) return 0;
      return roundMoney(rng.float(Math.min(min, max), Math.max(min, max)));
    }
    if (kind === 'weekWage') {
      const factor = Number(args[0]) || 1;
      const career = this.game.get('career');
      return roundMoney((career?.getWeeklyWageEstimate() ?? 0) * factor);
    }
    return 0;
  }

  /**
   * Apply an effect payload.
   * @param {object} effects
   * @param {string} [source] shown in the transaction log / need reasons
   * @returns {{applied: string[]}}
   */
  apply(effects, source = 'Ereignis') {
    const applied = [];
    if (!effects || typeof effects !== 'object') return { applied };

    const needs = this.game.get('needs');
    const finance = this.game.get('finance');
    const skills = this.game.get('skills');
    const inventory = this.game.get('inventory');
    const housing = this.game.get('housing');
    const relationships = this.game.get('relationships');
    const career = this.game.get('career');
    const time = this.game.get('time');

    if (effects.needs && needs) {
      needs.applyDeltas(effects.needs, source);
      applied.push('needs');
    }
    if (Number.isFinite(effects.nutrition) && needs) {
      needs.modifyNutrition(effects.nutrition);
      applied.push('nutrition');
    }
    if (Number.isFinite(effects.fitness) && needs) {
      needs.modifyFitness(effects.fitness);
      applied.push('fitness');
    }

    if (effects.money !== undefined && finance) {
      const amount = this.resolveAmount(effects.money);
      if (amount > 0) {
        finance.deposit(amount, { description: source, category: 'bonus' });
        applied.push('money');
      } else if (amount < 0) {
        finance.forceCharge(Math.abs(amount), { description: source, category: 'event' });
        applied.push('money');
      }
    }

    if (effects.skillXp && skills) {
      skills.applyXpMap(effects.skillXp, { reason: source });
      applied.push('skillXp');
    }

    if (effects.items && inventory) {
      for (const entry of effects.items.add ?? []) {
        if (getProduct(entry.id)) inventory.add(entry.id, entry.quantity ?? 1, source);
      }
      for (const entry of effects.items.remove ?? []) {
        inventory.remove(entry.id, entry.quantity ?? 1, source);
      }
      if (effects.items.removeRandomOfCategory) {
        inventory.removeRandomOfCategory(effects.items.removeRandomOfCategory);
      }
      applied.push('items');
    }

    if (Number.isFinite(effects.rentMultiplier) && housing) {
      housing.applyRentMultiplier(effects.rentMultiplier);
      applied.push('rent');
    }

    if (effects.relationship && relationships) {
      relationships.modifyTarget(
        effects.relationship.target ?? 'random',
        effects.relationship.delta ?? 0,
        source,
      );
      applied.push('relationship');
    }

    if (effects.meetRandomNpc && relationships) {
      relationships.meetSomebodyNew({ guaranteed: true });
      applied.push('meetRandomNpc');
    }

    if (Number.isFinite(effects.performance) && career) {
      career.modifyPerformance(effects.performance);
      applied.push('performance');
    }
    if (Number.isFinite(effects.reliability) && career) {
      career.modifyReliability(effects.reliability);
      applied.push('reliability');
    }
    if (Number.isFinite(effects.promotionProgress) && career) {
      career.addPromotionProgress(effects.promotionProgress);
      applied.push('promotionProgress');
    }
    if (Number.isFinite(effects.interviewScore) && career) {
      career.scoreInterview(effects.interviewScore);
      applied.push('interviewScore');
    }

    if (effects.flags) {
      Object.assign(this.game.state.flags, effects.flags);
      applied.push('flags');
    }

    if (Number.isFinite(effects.advanceHours) && time) {
      time.advance(effects.advanceHours * MINUTES_PER_HOUR, { reason: source });
      applied.push('time');
    }

    return { applied };
  }

  /**
   * Check whether the player meets a choice's requirements.
   * @param {object} requirements
   * @returns {boolean}
   */
  meetsRequirements(requirements) {
    if (!requirements) return true;
    const finance = this.game.get('finance');
    const inventory = this.game.get('inventory');

    if (Number.isFinite(requirements.money) && !finance?.canAfford(requirements.money)) {
      return false;
    }
    for (const itemId of requirements.items ?? []) {
      if (!inventory?.has(itemId)) return false;
    }
    return true;
  }
}
