/**
 * Tuition handling of the {@link EducationSystem}: which payment is due when,
 * and what the player still owes.
 *
 * Not a system: a collaborator of the EducationSystem that works on
 * `state.education.current`, which the EducationSystem owns.
 *
 * Three payment models are supported (see `src/data/education.js`):
 *   upfront      the whole price at enrolment
 *   perUnit      one module fee per learning unit
 *   instalments  a monthly rate, charged on every month change while enrolled
 */
import { EDUCATION_EXAM_RETRY_FEE_RATE } from '../../config/balance.js';
import { EVENTS } from '../../core/events.js';
import { getProgramme, instalmentFee, unitFee } from '../../data/education.js';
import { formatMoney } from '../../utils/format.js';
import { roundMoney } from '../../utils/math.js';

export class TuitionLedger {
  /** @param {import('../EducationSystem.js').EducationSystem} education */
  constructor(education) {
    this.education = education;
  }

  /** @returns {object|null} `state.education.current` */
  get current() {
    return this.education.state.education.current;
  }

  /**
   * Amount due when signing up.
   * @param {object} programme
   */
  enrolmentPayment(programme) {
    if (programme.payment === 'upfront') return programme.totalCost;
    if (programme.payment === 'instalments') return instalmentFee(programme);
    return 0; // perUnit: nothing is due before the first module
  }

  /**
   * Fee for one learning unit (0 unless the programme charges per unit).
   * @param {object} programme
   */
  unitPayment(programme) {
    return programme.payment === 'perUnit' ? unitFee(programme) : 0;
  }

  /**
   * Fee for repeating a failed exam.
   * @param {object} programme
   */
  retryFee(programme) {
    return roundMoney(programme.totalCost * EDUCATION_EXAM_RETRY_FEE_RATE);
  }

  /**
   * Book a payment against the running enrolment.
   * @param {number} amount
   * @param {'unit'|'instalment'|'final'|'retry'} kind
   */
  record(amount, kind) {
    const current = this.current;
    if (!current || amount <= 0) return;
    current.paidCosts = roundMoney(current.paidCosts + amount);
    if (kind !== 'retry') {
      current.outstandingCosts = roundMoney(Math.max(0, current.outstandingCosts - amount));
    }
    this.education.trackSpending(amount);
    this.education.bus.emit(EVENTS.EDUCATION_FEE_PAID, {
      programmeId: current.programmeId,
      amount,
      kind,
      outstanding: current.outstandingCosts,
    });
  }

  /**
   * Charge the monthly instalment. Called on every month change.
   * Uses `forceCharge` because an instalment is a signed obligation, exactly
   * like rent - it may push the player into the overdraft.
   */
  chargeInstalment() {
    const current = this.current;
    if (!current || current.paused) return;
    if (current.instalmentsTotal <= 0) return;
    if (current.instalmentsPaid >= current.instalmentsTotal) return;
    if (roundMoney(current.outstandingCosts) <= 0) return;

    const programme = getProgramme(current.programmeId);
    const due = Math.min(instalmentFee(programme), current.outstandingCosts);
    const finance = this.education.game.get('finance');
    if (!finance || due <= 0) return;

    const payment = finance.forceCharge(due, {
      description: `Studienrate: ${programme?.name ?? current.programmeId}`,
      category: 'education',
    });
    current.paidCosts = roundMoney(current.paidCosts + due);
    current.outstandingCosts = roundMoney(Math.max(0, current.outstandingCosts - due));
    current.instalmentsPaid += 1;
    this.education.trackSpending(due);

    this.education.bus.emit(EVENTS.EDUCATION_FEE_PAID, {
      programmeId: current.programmeId,
      amount: due,
      kind: 'instalment',
      covered: payment.value?.covered !== false,
      instalmentsPaid: current.instalmentsPaid,
      instalmentsTotal: current.instalmentsTotal,
      outstanding: current.outstandingCosts,
    });
  }

  /**
   * One readable sentence about what the player owes or has to do next.
   * @param {object} current
   * @param {object} programme
   */
  describeNextObligation(current, programme) {
    if (current.paused) return 'Pausiert - keine laufenden Verpflichtungen.';
    if (roundMoney(current.outstandingCosts) > 0) {
      if (programme.payment === 'instalments') {
        return `Rate ${current.instalmentsPaid + 1} von ${current.instalmentsTotal} (${formatMoney(
          Math.min(instalmentFee(programme), current.outstandingCosts),
        )}) am Monatsersten`;
      }
      if (programme.payment === 'perUnit') {
        return `Modulgebühr ${formatMoney(unitFee(programme))} je Lerneinheit`;
      }
      return `Offene Gebühren: ${formatMoney(current.outstandingCosts)}`;
    }
    if (current.unitsCompleted < current.unitsRequired) {
      return `Noch ${current.unitsRequired - current.unitsCompleted} Lerneinheit(en)`;
    }
    return 'Prüfung ablegen';
  }
}
