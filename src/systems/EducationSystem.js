/**
 * Owns `state.education`.
 *
 * Formal qualifications are the second progression track next to skills: they
 * cost time *and* money and are the only way into the qualified professions of
 * `src/data/jobs.js`.
 *
 * Life cycle of one enrolment
 * ---------------------------
 *   enroll() -> studyUnit() x n -> takeExam() -> qualification awarded
 *   pause() / resume() / drop() may interrupt at any point.
 *
 * Rules that are deliberately enforced here (and nowhere else):
 * - exactly one enrolment at a time (see DECISIONS.md D-014)
 * - tuition must be settled before the exam may be taken
 * - the exam result is derived from preparation, skills and condition; the RNG
 *   only decides the grey zone between {@link EXAM_AUTO_FAIL_SCORE} and
 *   {@link EXAM_AUTO_PASS_SCORE}
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import {
  EDUCATION_DEFAULT_UNIT_COOLDOWN_MINUTES,
  EDUCATION_DROP_COOLDOWN_DAYS,
  EDUCATION_DROP_REFUND_RATE,
  EDUCATION_ENROLMENT_MINUTES,
  EDUCATION_EXAM_MIN_ENERGY,
  EDUCATION_EXAM_MINUTES,
  EDUCATION_MIN_ENERGY,
  EDUCATION_WORKLOAD,
  MINUTES_PER_HOUR,
} from '../config/balance.js';
import { EDUCATION_TYPE_BY_ID, getProgramme } from '../data/education.js';
import { fail, ok } from '../utils/guards.js';
import { clamp, roundMoney } from '../utils/math.js';
import { formatMoney } from '../utils/format.js';
import { buildForecast, gradeForScore, rollExam } from './education/ExamEvaluator.js';
import {
  buildCatalogue,
  checkEligibility,
  missingQualifications,
  missingSkills,
} from './education/EnrolmentRules.js';
import { TuitionLedger } from './education/TuitionLedger.js';

export class EducationSystem extends System {
  static get id() {
    return 'education';
  }

  constructor(context) {
    super(context);
    /** Payment models and open fees (see education/TuitionLedger.js). */
    this.tuition = new TuitionLedger(this);
  }

  init() {
    super.init();
    this.subs.on(EVENTS.MONTH_CHANGED, () => this.tuition.chargeInstalment());
  }

  // --------------------------------------------------------------- reading

  /** Is the player currently enrolled anywhere? */
  get isEnrolled() {
    return Boolean(this.state.education.current);
  }

  /** @returns {object|null} the definition of the enrolled programme */
  get currentProgramme() {
    const current = this.state.education.current;
    return current ? getProgramme(current.programmeId) ?? null : null;
  }

  /** @param {string} qualificationId */
  hasQualification(qualificationId) {
    return this.state.education.qualifications.some(
      (entry) => entry.qualificationId === qualificationId,
    );
  }

  /** Ids of every earned qualification. */
  getQualificationIds() {
    return this.state.education.qualifications.map((entry) => entry.qualificationId);
  }

  /** Every earned qualification, newest first. */
  getQualifications() {
    return [...this.state.education.qualifications].sort(
      (a, b) => (b.awardedDay ?? 0) - (a.awardedDay ?? 0),
    );
  }

  /** Finished enrolments (completed and dropped), newest first. */
  getHistory(limit = 20) {
    return this.state.education.history.slice(0, limit);
  }

  /** Highest qualification tier the player holds (0 = none). */
  getHighestTier() {
    return this.state.education.qualifications.reduce(
      (max, entry) => Math.max(max, entry.tier ?? 0),
      0,
    );
  }

  /** In-game minutes one learning unit of the current programme takes. */
  getUnitMinutes() {
    return this.currentProgramme?.unitMinutes ?? 0;
  }

  /**
   * How well learning fits the current working-time model.
   * @returns {{id:string, label:string, xp:number, stress:number}}
   */
  getWorkload() {
    const career = this.game.get('career');
    if (!career?.isEmployed) return { id: 'unemployed', ...EDUCATION_WORKLOAD.unemployed };
    const model = career.employmentModel === 'parttime' ? 'parttime' : 'fulltime';
    return { id: model, ...EDUCATION_WORKLOAD[model] };
  }

  /**
   * Full view model of the running enrolment, or null.
   * Everything the education screen needs, already resolved.
   */
  getStatus() {
    const current = this.state.education.current;
    const programme = this.currentProgramme;
    if (!current || !programme) return null;

    const time = this.game.get('time');
    const today = time ? time.absoluteDay : 0;
    const unitsRequired = Math.max(1, current.unitsRequired);
    const earliestFinishDay = current.startedDay + (programme.minDurationDays ?? 0);

    return {
      programme,
      typeLabel: EDUCATION_TYPE_BY_ID[programme.type]?.label ?? programme.type,
      typeIcon: EDUCATION_TYPE_BY_ID[programme.type]?.icon ?? 'education.type_course',
      unitsCompleted: current.unitsCompleted,
      unitsRequired,
      progress: clamp((current.unitsCompleted / unitsRequired) * 100, 0, 100),
      unitMinutes: programme.unitMinutes,
      paidCosts: roundMoney(current.paidCosts),
      outstandingCosts: roundMoney(current.outstandingCosts),
      totalCost: programme.totalCost,
      payment: programme.payment,
      instalmentsPaid: current.instalmentsPaid,
      instalmentsTotal: current.instalmentsTotal,
      nextObligation: this.tuition.describeNextObligation(current, programme),
      startedDay: current.startedDay,
      daysEnrolled: Math.max(0, today - current.startedDay),
      earliestFinishDay,
      daysUntilEarliestFinish: Math.max(0, earliestFinishDay - today),
      paused: current.paused,
      examStatus: current.examStatus,
      examAttempts: current.examAttempts,
      lastExamScore: current.lastExamScore,
      examCheck: this.canTakeExam(),
      studyCheck: this.canStudy(),
      forecast: this.getExamForecast(),
      workload: this.getWorkload(),
      unitCooldownRemaining: this._unitCooldownRemaining(),
    };
  }

  /**
   * The whole catalogue with eligibility information for the UI.
   * Built in `education/EnrolmentRules.js`.
   * @returns {object[]}
   */
  getProgrammes() {
    return buildCatalogue(this);
  }

  /**
   * May the player start this programme? Implemented in
   * `education/EnrolmentRules.js`.
   * @param {string} programmeId
   * @returns {import('../utils/guards.js').Result}
   */
  checkEligibility(programmeId) {
    return checkEligibility(this, programmeId);
  }

  /** Skill levels the player is still missing for a programme. */
  getMissingSkills(programme) {
    return missingSkills(this, programme);
  }

  /** Qualifications the player is still missing for a programme. */
  getMissingQualifications(programme) {
    return missingQualifications(this, programme);
  }

  /**
   * May a learning unit be completed right now?
   * @returns {import('../utils/guards.js').Result}
   */
  canStudy() {
    const current = this.state.education.current;
    const programme = this.currentProgramme;
    if (!current || !programme) {
      return fail('Du bist in keinem Bildungsangebot eingeschrieben.', 'not_enrolled');
    }
    if (current.paused) {
      return fail('Deine Ausbildung ist pausiert. Nimm sie zuerst wieder auf.', 'paused');
    }
    if (current.examStatus === 'passed') {
      return fail('Du hast die Prüfung bereits bestanden.', 'already_passed');
    }
    if (current.unitsCompleted >= current.unitsRequired) {
      return fail('Alle Lerneinheiten sind absolviert - melde dich zur Prüfung an.', 'units_done');
    }

    const remaining = this._unitCooldownRemaining();
    if (remaining > 0) {
      const hours = Math.max(1, Math.ceil(remaining / MINUTES_PER_HOUR));
      return fail(`Die nächste Lerneinheit ist erst in ${hours} Stunde(n) möglich.`, 'cooldown');
    }

    const needs = this.game.get('needs');
    if ((needs?.get('energy') ?? 100) < EDUCATION_MIN_ENERGY) {
      return fail(
        `Zum Lernen brauchst du mindestens ${EDUCATION_MIN_ENERGY} Energie.`,
        'need_too_low',
      );
    }

    const fee = this.tuition.unitPayment(programme);
    const finance = this.game.get('finance');
    if (fee > 0 && finance && !finance.canAfford(fee)) {
      return fail(`Die Modulgebühr von ${formatMoney(fee)} ist nicht gedeckt.`, 'insufficient_funds');
    }

    return ok({ programme, fee, minutes: programme.unitMinutes });
  }

  /**
   * May the exam be taken right now?
   * @returns {import('../utils/guards.js').Result}
   */
  canTakeExam() {
    const current = this.state.education.current;
    const programme = this.currentProgramme;
    if (!current || !programme) {
      return fail('Du bist in keinem Bildungsangebot eingeschrieben.', 'not_enrolled');
    }
    if (current.paused) {
      return fail('Deine Ausbildung ist pausiert. Nimm sie zuerst wieder auf.', 'paused');
    }
    if (current.examStatus === 'passed') {
      return fail('Du hast die Prüfung bereits bestanden.', 'already_passed');
    }

    const exam = programme.exam ?? {};
    const minUnits = exam.minUnits ?? current.unitsRequired;
    if (current.unitsCompleted < minUnits) {
      return fail(
        `Für die Prüfung fehlen dir noch ${minUnits - current.unitsCompleted} Lerneinheit(en).`,
        'units_missing',
      );
    }

    if (roundMoney(current.outstandingCosts) > 0) {
      return fail(
        `Offene Studiengebühren: ${formatMoney(current.outstandingCosts)}. Erst bezahlen, dann prüfen.`,
        'fees_outstanding',
      );
    }

    const time = this.game.get('time');
    const today = time ? time.absoluteDay : 0;
    const earliest = current.startedDay + (programme.minDurationDays ?? 0);
    if (today < earliest) {
      return fail(
        `Die Mindestdauer ist noch nicht erreicht - Prüfung ab Tag ${earliest} (noch ${earliest - today} Tag(e)).`,
        'too_early',
      );
    }

    if (current.examStatus === 'failed') {
      const retryDay = current.lastExamDay + (exam.retryDays ?? 0);
      if (today < retryDay) {
        return fail(
          `Wiederholungsprüfung erst in ${retryDay - today} Tag(en) möglich.`,
          'retry_cooldown',
        );
      }
      const fee = this.tuition.retryFee(programme);
      const finance = this.game.get('finance');
      if (fee > 0 && finance && !finance.canAfford(fee)) {
        return fail(
          `Die Wiederholungsgebühr von ${formatMoney(fee)} ist nicht gedeckt.`,
          'insufficient_funds',
        );
      }
    }

    const needs = this.game.get('needs');
    if ((needs?.get('energy') ?? 100) < EDUCATION_EXAM_MIN_ENERGY) {
      return fail(
        `Für die Prüfung brauchst du mindestens ${EDUCATION_EXAM_MIN_ENERGY} Energie.`,
        'need_too_low',
      );
    }

    return ok({ programme, fee: this.tuition.retryFee(programme) });
  }

  /**
   * Transparent breakdown of the exam chance. The education screen shows every
   * component so a result is never surprising (see education/ExamEvaluator.js).
   * @returns {object|null}
   */
  getExamForecast() {
    const current = this.state.education.current;
    const programme = this.currentProgramme;
    if (!current || !programme) return null;
    return buildForecast(this, programme, current);
  }

  // --------------------------------------------------------------- writing

  /**
   * Enrol in a programme. Charges the first payment and consumes time.
   * @param {string} programmeId
   * @returns {import('../utils/guards.js').Result}
   */
  enroll(programmeId) {
    const eligibility = this.checkEligibility(programmeId);
    if (!eligibility.ok) return eligibility;

    const programme = eligibility.value.programme;
    const upfront = eligibility.value.upfront;
    const finance = this.game.get('finance');
    const time = this.game.get('time');

    if (upfront > 0 && finance) {
      const payment = finance.charge(upfront, {
        description: `Einschreibung: ${programme.name}`,
        category: 'education',
      });
      if (!payment.ok) return payment;
    }

    const today = time ? time.absoluteDay : 0;
    const instalmentsTotal = programme.payment === 'instalments' ? programme.instalments ?? 1 : 0;

    this.state.education.current = {
      programmeId: programme.id,
      startedDay: today,
      startedMinute: time ? time.totalMinutes : 0,
      unitsCompleted: 0,
      unitsRequired: programme.unitsRequired,
      lastUnitMinute: -Infinity,
      paidCosts: roundMoney(upfront),
      outstandingCosts: roundMoney(programme.totalCost - upfront),
      instalmentsPaid: instalmentsTotal > 0 ? 1 : 0,
      instalmentsTotal,
      nextInstalmentDay: -1,
      examStatus: 'locked',
      examAttempts: 0,
      lastExamDay: -999,
      lastExamScore: 0,
      paused: false,
    };

    this.trackSpending(upfront);
    const stats = this.game.get('statistics');
    if (stats) stats.increment('programmesStarted', 1);

    const needs = this.game.get('needs');
    if (needs) needs.applyDeltas({ mood: 4, stress: 2 }, 'Einschreibung');
    if (time) time.advance(EDUCATION_ENROLMENT_MINUTES, { reason: `Einschreibung: ${programme.name}` });

    this.bus.emit(EVENTS.EDUCATION_ENROLLED, {
      programmeId: programme.id,
      programme,
      upfront,
      outstanding: this.state.education.current.outstandingCosts,
    });
    return ok({ programme, upfront });
  }

  /**
   * Complete one learning unit: pays the module fee, consumes time, applies
   * need costs and grants skill XP.
   *
   * Called by the ActionSystem `education` handler (activity `study_unit`) so
   * the action pipeline stays the single entry point for player actions.
   *
   * @returns {import('../utils/guards.js').Result}
   */
  studyUnit() {
    const permission = this.canStudy();
    if (!permission.ok) return permission;

    const programme = permission.value.programme;
    const fee = permission.value.fee;
    const current = this.state.education.current;
    const finance = this.game.get('finance');
    const needs = this.game.get('needs');
    const skills = this.game.get('skills');
    const time = this.game.get('time');
    const workload = this.getWorkload();

    if (fee > 0 && finance) {
      const payment = finance.charge(fee, {
        description: `Modulgebühr: ${programme.name}`,
        category: 'education',
      });
      if (!payment.ok) return payment;
      this.tuition.record(fee, 'unit');
    }

    const minutes = programme.unitMinutes;
    if (time) time.advance(minutes, { reason: `Lernen: ${programme.name}` });

    if (needs) {
      const deltas = { ...(programme.unitEffects?.needs ?? {}) };
      if (Number.isFinite(deltas.stress)) deltas.stress = deltas.stress * workload.stress;
      needs.applyDeltas(deltas, `Lernen: ${programme.name}`);
    }
    if (skills) {
      skills.applyXpMap(programme.unitSkillXp, {
        multiplier: workload.xp,
        reason: `Lernen: ${programme.name}`,
      });
    }

    current.unitsCompleted += 1;
    current.lastUnitMinute = time ? time.totalMinutes : 0;
    this.state.education.unitsCompletedTotal += 1;
    if (current.unitsCompleted >= (programme.exam?.minUnits ?? current.unitsRequired)) {
      if (current.examStatus === 'locked') current.examStatus = 'ready';
    }

    const stats = this.game.get('statistics');
    if (stats) stats.increment('learningUnitsCompleted', 1);

    this.bus.emit(EVENTS.EDUCATION_UNIT_COMPLETED, {
      programmeId: programme.id,
      programme,
      unitsCompleted: current.unitsCompleted,
      unitsRequired: current.unitsRequired,
      minutes,
      fee,
      workload: workload.id,
    });

    return ok({
      programme,
      minutes,
      fee,
      unitsCompleted: current.unitsCompleted,
      unitsRequired: current.unitsRequired,
    });
  }

  /** Pause the running enrolment (no units, no exam, instalments halt). */
  pause() {
    const current = this.state.education.current;
    if (!current) return fail('Du bist in keinem Bildungsangebot eingeschrieben.', 'not_enrolled');
    if (current.paused) return fail('Die Ausbildung ist bereits pausiert.', 'already_paused');
    current.paused = true;
    this.bus.emit(EVENTS.EDUCATION_PAUSED, { programmeId: current.programmeId });
    return ok({ programmeId: current.programmeId });
  }

  /** Resume a paused enrolment. */
  resume() {
    const current = this.state.education.current;
    if (!current) return fail('Du bist in keinem Bildungsangebot eingeschrieben.', 'not_enrolled');
    if (!current.paused) return fail('Die Ausbildung läuft bereits.', 'not_paused');
    current.paused = false;
    this.bus.emit(EVENTS.EDUCATION_RESUMED, { programmeId: current.programmeId });
    return ok({ programmeId: current.programmeId });
  }

  /**
   * Abandon the running enrolment. Part of the paid fees is refunded, the
   * programme gets a cooldown and the attempt is written to the history.
   */
  drop() {
    const current = this.state.education.current;
    if (!current) return fail('Du bist in keinem Bildungsangebot eingeschrieben.', 'not_enrolled');

    const programme = getProgramme(current.programmeId);
    const time = this.game.get('time');
    const finance = this.game.get('finance');
    const today = time ? time.absoluteDay : 0;

    const refund = roundMoney(current.paidCosts * EDUCATION_DROP_REFUND_RATE);
    if (refund > 0 && finance) {
      finance.deposit(refund, {
        description: `Teilerstattung: ${programme?.name ?? current.programmeId}`,
        category: 'refund',
      });
    }

    this._pushHistory(current, programme, 'dropped', null);
    this.state.education.cooldowns[current.programmeId] = today + EDUCATION_DROP_COOLDOWN_DAYS;
    this.state.education.current = null;

    const needs = this.game.get('needs');
    if (needs) needs.applyDeltas({ mood: -8, stress: -4 }, 'Ausbildung abgebrochen');

    this.bus.emit(EVENTS.EDUCATION_DROPPED, {
      programmeId: programme?.id ?? current.programmeId,
      programme,
      refund,
      unitsCompleted: current.unitsCompleted,
    });
    return ok({ refund });
  }

  /**
   * Settle the remaining tuition in one payment (required before the exam for
   * instalment plans).
   */
  payOutstanding() {
    const current = this.state.education.current;
    if (!current) return fail('Du bist in keinem Bildungsangebot eingeschrieben.', 'not_enrolled');
    const amount = roundMoney(current.outstandingCosts);
    if (amount <= 0) return fail('Es sind keine Gebühren offen.', 'nothing_due');

    const finance = this.game.get('finance');
    const programme = getProgramme(current.programmeId);
    const payment = finance
      ? finance.charge(amount, {
          description: `Restzahlung: ${programme?.name ?? current.programmeId}`,
          category: 'education',
        })
      : fail('Kein Finanzsystem verfügbar.', 'no_finance');
    if (!payment.ok) return payment;

    this.tuition.record(amount, 'final');
    current.outstandingCosts = 0;
    current.instalmentsPaid = current.instalmentsTotal;
    return ok({ amount });
  }

  /**
   * Sit the exam. Consumes time, charges the retry fee and either awards the
   * qualification or records a failed attempt.
   * @returns {import('../utils/guards.js').Result}
   */
  takeExam() {
    const permission = this.canTakeExam();
    if (!permission.ok) return permission;

    const current = this.state.education.current;
    const programme = permission.value.programme;
    const finance = this.game.get('finance');
    const time = this.game.get('time');
    const needs = this.game.get('needs');
    const stats = this.game.get('statistics');

    const retryFee = current.examStatus === 'failed' ? this.tuition.retryFee(programme) : 0;
    if (retryFee > 0 && finance) {
      const payment = finance.charge(retryFee, {
        description: `Wiederholungsgebühr: ${programme.name}`,
        category: 'education',
      });
      if (!payment.ok) return payment;
      this.tuition.record(retryFee, 'retry');
    }

    // The forecast is computed *before* the exam drains energy and adds stress.
    const forecast = this.getExamForecast();
    if (time) time.advance(EDUCATION_EXAM_MINUTES, { reason: `Prüfung: ${programme.name}` });

    const passed = rollExam(forecast, this.state.rng);

    current.examAttempts += 1;
    current.lastExamDay = time ? time.absoluteDay : 0;
    current.lastExamScore = Math.round(forecast.score);

    if (needs) {
      needs.applyDeltas(
        passed
          ? { energy: -12, stress: -6, mood: 16 }
          : { energy: -14, stress: 12, mood: -12 },
        `Prüfung: ${programme.name}`,
      );
    }

    this.bus.emit(EVENTS.EDUCATION_EXAM_TAKEN, {
      programmeId: programme.id,
      programme,
      passed,
      score: current.lastExamScore,
      chance: forecast.chance,
      attempt: current.examAttempts,
    });

    if (!passed) {
      current.examStatus = 'failed';
      if (stats) stats.increment('examsFailed', 1);
      return ok({ passed: false, score: current.lastExamScore, attempt: current.examAttempts });
    }

    current.examStatus = 'passed';
    if (stats) stats.increment('examsPassed', 1);
    const award = this._awardQualification(programme, current, forecast.score);
    return ok({
      passed: true,
      score: current.lastExamScore,
      attempt: current.examAttempts,
      qualification: award,
    });
  }

  // ------------------------------------------------------------- internals

  /** @private */
  _awardQualification(programme, current, score) {
    const time = this.game.get('time');
    const today = time ? time.absoluteDay : 0;
    const grade = gradeForScore(score);

    const record = {
      qualificationId: programme.qualification.id,
      programmeId: programme.id,
      label: programme.qualification.label,
      short: programme.qualification.short,
      tier: programme.qualification.tier,
      icon: programme.icon,
      awardedDay: today,
      dateLabel: time ? time.formatDateShort() : '',
      grade: grade.grade,
      gradeLabel: grade.label,
      score: Math.round(score),
    };
    this.state.education.qualifications.push(record);

    this._pushHistory(current, programme, 'completed', grade.grade);
    this.state.education.current = null;

    const stats = this.game.get('statistics');
    if (stats) stats.increment('degreesEarned', 1);

    this.bus.emit(EVENTS.EDUCATION_GRADUATED, {
      programmeId: programme.id,
      programme,
      qualification: record,
      careerPathIds: programme.careerPathIds ?? [],
    });
    return record;
  }

  /** @private */
  _pushHistory(current, programme, outcome, grade) {
    const time = this.game.get('time');
    this.state.education.history.unshift({
      programmeId: current.programmeId,
      name: programme?.name ?? current.programmeId,
      startedDay: current.startedDay,
      endedDay: time ? time.absoluteDay : 0,
      outcome,
      unitsCompleted: current.unitsCompleted,
      unitsRequired: current.unitsRequired,
      costsPaid: roundMoney(current.paidCosts),
      grade,
    });
    if (this.state.education.history.length > 30) this.state.education.history.length = 30;
  }

  /**
   * Book education spending for statistics. Public because the TuitionLedger
   * reports every payment through it.
   * @param {number} amount
   */
  trackSpending(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return;
    this.state.education.totalSpent = roundMoney(this.state.education.totalSpent + amount);
    this.game.get('statistics')?.increment('educationSpending', amount);
  }




  /** @private */
  _unitCooldownRemaining() {
    const current = this.state.education.current;
    const programme = this.currentProgramme;
    if (!current || !programme) return 0;
    const cooldown = programme.unitCooldownMinutes ?? EDUCATION_DEFAULT_UNIT_COOLDOWN_MINUTES;
    if (cooldown <= 0 || !Number.isFinite(current.lastUnitMinute)) return 0;
    const time = this.game.get('time');
    const now = time ? time.totalMinutes : 0;
    return Math.max(0, current.lastUnitMinute + cooldown - now);
  }


}
