/**
 * Owns `state.career`.
 *
 * Covers the whole employment life cycle: job market, applications, job
 * interviews, shifts, performance, probation, promotions, warnings, work
 * references, dismissal and the weekly payout.
 *
 * Wages are paid weekly (every Monday, for the previous week) - see
 * DECISIONS.md for why this deviates from a monthly salary.
 *
 * v0.2.0 additions
 * ----------------
 * - formal qualifications (from the EducationSystem) as a hard job requirement
 * - job interviews with real decisions, routed through the existing
 *   EventSystem / ModalLayer (see DECISIONS.md D-016)
 * - probation for qualified jobs
 * - work references that survive the employment and influence applications
 * - full time / part time working-time models
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import {
  APPLICATION_COOLDOWN_DAYS,
  APPLICATION_RESPONSE_DAYS,
  DEFAULT_EMPLOYMENT_MODEL,
  EMPLOYMENT_MODELS,
  EMPLOYMENT_MODEL_COOLDOWN_DAYS,
  MAX_WARNINGS_BEFORE_FIRING,
  MINUTES_PER_HOUR,
  PART_TIME_PROMOTION_FACTOR,
  PART_TIME_STRESS_FACTOR,
  PERFORMANCE_FIRE_THRESHOLD,
  PERFORMANCE_MAX,
  PERFORMANCE_MIN,
  PERFORMANCE_SMOOTHING,
  PERFORMANCE_START,
  PROMOTION_MAX_LEVELS,
  PROMOTION_MIN_PERFORMANCE,
  PROMOTION_SALARY_FACTOR,
  PROMOTION_SHIFTS_REQUIRED,
  RELIABILITY_FIRE_THRESHOLD,
  RELIABILITY_GAIN_PER_SHIFT,
  RELIABILITY_START,
  RELIABILITY_WARNING_THRESHOLD,
  WORK_COST_PER_HOUR,
  WORK_SKILL_XP_PER_HOUR,
  WORK_STRESS_PER_HOUR,
} from '../config/balance.js';
import { getJob, shiftHours, supportsModel, weeklyHours } from '../data/jobs.js';
import { fail, ok } from '../utils/guards.js';
import { clamp, mapRange, roundMoney } from '../utils/math.js';
import { InterviewFlow, INTERVIEW_STEPS } from './career/InterviewFlow.js';
import { ProbationTracker, PROBATION_RESULT } from './career/ProbationTracker.js';
import {
  bestReference,
  issueReference,
  listReferences,
  referenceBonus,
} from './career/WorkReferences.js';
import {
  applicationChance,
  buildListings,
  checkEligibility,
  missingQualifications,
  missingSkills,
} from './career/JobMarket.js';
import {
  buildEmploymentModels,
  buildEmploymentView,
  computeShiftScore,
} from './career/employmentView.js';
import { runDay } from './career/CareerDay.js';

export { INTERVIEW_STEPS };

/** How many hours before/after the scheduled start a shift may be started. */
const SHIFT_WINDOW_BEFORE = 2;
const SHIFT_WINDOW_AFTER = 4;

export class CareerSystem extends System {
  static get id() {
    return 'career';
  }

  constructor(context) {
    super(context);
    /** Interview state machine (see career/InterviewFlow.js). @type {InterviewFlow} */
    this.interviews = new InterviewFlow(this);
    /** Probation rules (see career/ProbationTracker.js). @type {ProbationTracker} */
    this.probation = new ProbationTracker(this);
  }

  init() {
    super.init();
    this.subs.on(EVENTS.DAY_CHANGED, (payload) => this._onDayChanged(payload));
    this.subs.on(EVENTS.EVENT_RESOLVED, ({ eventId }) => this.interviews.onEventResolved(eventId));
  }

  // --------------------------------------------------------------- reading

  get isEmployed() {
    return Boolean(this.state.career.jobId);
  }

  /** @returns {object|null} the job definition of the current employment */
  get jobDefinition() {
    return getJob(this.state.career.jobId) ?? null;
  }

  /** Current working-time model ('fulltime' | 'parttime'). */
  get employmentModel() {
    return this.state.career.employmentModel ?? DEFAULT_EMPLOYMENT_MODEL;
  }

  /** Hours of one regular shift under the current model. */
  getShiftHours() {
    const job = this.jobDefinition;
    return job ? shiftHours(job, this.employmentModel) : 0;
  }

  /** Current job title at the current career level. */
  getJobTitle() {
    const job = this.jobDefinition;
    if (!job) return 'Arbeitslos';
    const index = clamp(this.state.career.level - 1, 0, job.titles.length - 1);
    return job.titles[index];
  }

  /** Working-time models the current employer offers, with availability info. */
  getEmploymentModels() {
    return buildEmploymentModels(this);
  }

  /** Rich view model of the current employment, or null. */
  getCurrentEmployment() {
    return buildEmploymentView(this);
  }

  /**
   * Probation view model, or null when the employment is permanent.
   * @returns {object|null}
   */
  getProbation() {
    return this.probation.getViewModel();
  }

  /** Projected weekly net wage of the current contract. */
  getWeeklyWageEstimate() {
    const job = this.jobDefinition;
    if (!job) return 0;
    return roundMoney(this.state.career.hourlyWage * weeklyHours(job, this.employmentModel));
  }

  /** Work references (Arbeitszeugnisse), newest first. */
  getReferences() {
    return listReferences(this);
  }

  /** The strongest reference the player holds, or null. */
  getBestReference() {
    return bestReference(this);
  }

  /**
   * The job market: every job with eligibility information.
   * Built in `career/JobMarket.js`.
   */
  getListings() {
    return buildListings(this);
  }

  /** @param {string} jobId */
  getPendingApplication(jobId) {
    return (
      this.state.career.applications.find(
        (application) =>
          application.jobId === jobId &&
          (application.status === 'pending' || application.status === 'interview'),
      ) ?? null
    );
  }

  /** All applications, newest first. */
  getApplications() {
    return [...this.state.career.applications].reverse();
  }

  /** The interview currently in progress, or null. */
  getInterview() {
    return this.interviews.current;
  }

  /**
   * Hard requirements for applying. Implemented in `career/JobMarket.js`.
   * @param {string} jobId
   * @returns {import('../utils/guards.js').Result}
   */
  checkEligibility(jobId) {
    return checkEligibility(this, jobId);
  }

  /** Missing skill levels for a job, as display rows. */
  getMissingSkills(job) {
    return missingSkills(this, job);
  }

  /** Missing formal qualifications for a job, as display rows. */
  getMissingQualifications(job) {
    return missingQualifications(this, job);
  }

  /**
   * Probability that an application succeeds, 0-1. Computed in
   * `career/JobMarket.js`.
   * @param {string} jobId
   */
  getApplicationChance(jobId) {
    return applicationChance(this, jobId);
  }

  /** Application bonus contributed by the best work reference. */
  getReferenceBonus() {
    return referenceBonus(this);
  }

  /** Is a scheduled shift due today? */
  isShiftDueToday() {
    const job = this.jobDefinition;
    const time = this.game.get('time');
    if (!job || !time) return false;
    return job.schedule.days.includes(time.weekdayIndex);
  }

  /** Did the player already work today? */
  get workedToday() {
    const time = this.game.get('time');
    return Boolean(time) && this.state.career.lastWorkedDay === time.absoluteDay;
  }

  /**
   * Today's shift window.
   * @returns {{startHour:number, hours:number, windowStart:number, windowEnd:number}|null}
   */
  getTodayShift() {
    const job = this.jobDefinition;
    if (!job || !this.isShiftDueToday()) return null;
    const { startHour } = job.schedule;
    return {
      startHour,
      hours: this.getShiftHours(),
      windowStart: Math.max(0, startHour - SHIFT_WINDOW_BEFORE),
      windowEnd: startHour + SHIFT_WINDOW_AFTER,
    };
  }

  /**
   * May the player start a shift right now?
   * @param {boolean} [overtime]
   * @returns {import('../utils/guards.js').Result}
   */
  canWorkNow(overtime = false) {
    if (!this.isEmployed) return fail('Du hast aktuell keinen Job.', 'no_job');
    const time = this.game.get('time');
    if (!time) return fail('Zeitsystem nicht verfügbar.', 'no_time');

    if (overtime) {
      if (!this.workedToday) {
        return fail('Überstunden gibt es nur an einem Arbeitstag nach deiner Schicht.', 'no_shift_today');
      }
      return ok({ hours: 3 });
    }

    const shift = this.getTodayShift();
    if (!shift) return fail('Heute ist kein Arbeitstag.', 'not_a_workday');
    if (this.workedToday) return fail('Du hast deine Schicht heute bereits erledigt.', 'already_worked');

    const hour = time.hour;
    if (hour < shift.windowStart) {
      return fail(
        `Deine Schicht beginnt um ${String(shift.startHour).padStart(2, '0')}:00 Uhr.`,
        'too_early',
      );
    }
    if (hour > shift.windowEnd) {
      return fail('Für heute ist es zu spät - die Schicht hat längst begonnen.', 'too_late');
    }
    return ok({ hours: shift.hours });
  }

  /**
   * May the working-time model be switched to `model` right now?
   * @param {string} model
   * @returns {import('../utils/guards.js').Result}
   */
  canChangeEmploymentModel(model) {
    if (!this.isEmployed) return fail('Du hast aktuell keinen Job.', 'no_job');
    const definition = EMPLOYMENT_MODELS.find((entry) => entry.id === model);
    if (!definition) return fail('Dieses Arbeitszeitmodell gibt es nicht.', 'unknown_model');
    if (model === this.employmentModel) {
      return fail(`Du arbeitest bereits in ${definition.label}.`, 'already_active');
    }
    if (!supportsModel(this.jobDefinition, model)) {
      return fail(
        `${this.jobDefinition.employerName} bietet kein ${definition.label}-Modell an.`,
        'not_offered',
      );
    }
    const time = this.game.get('time');
    const today = time ? time.absoluteDay : 0;
    const earliest = (this.state.career.modelChangedDay ?? -99) + EMPLOYMENT_MODEL_COOLDOWN_DAYS;
    if (today < earliest) {
      return fail(
        `Ein Modellwechsel ist erst in ${earliest - today} Tag(en) wieder möglich.`,
        'cooldown',
      );
    }
    return ok({ model: definition });
  }

  // --------------------------------------------------------------- writing

  /**
   * Send an application. Resolved a day later - either by a dice roll or, for
   * qualified jobs, by a real interview.
   * @param {string} jobId
   */
  apply(jobId) {
    const eligibility = this.checkEligibility(jobId);
    if (!eligibility.ok) return eligibility;

    const job = eligibility.value.job;
    const time = this.game.get('time');
    const today = time ? time.absoluteDay : 0;
    const chance = this.getApplicationChance(jobId);

    const application = {
      jobId,
      jobTitle: job.title,
      employerName: job.employerName,
      sentDay: today,
      resolveDay: today + APPLICATION_RESPONSE_DAYS,
      chance,
      kind: job.interview ? 'interview' : 'direct',
      status: 'pending',
    };
    this.state.career.applications.push(application);
    this.state.career.applicationCooldowns[jobId] = today + APPLICATION_COOLDOWN_DAYS;

    const stats = this.game.get('statistics');
    if (stats) stats.increment('applicationsSent', 1);

    const needs = this.game.get('needs');
    if (needs) needs.applyDeltas({ stress: 3, energy: -3 }, 'Bewerbung');
    if (time) time.advance(45, { reason: 'Bewerbung schreiben' });

    this.bus.emit(EVENTS.CAREER_APPLICATION_SENT, { application });
    return ok({ application });
  }

  /**
   * Switch between full time and part time.
   * @param {string} model
   */
  setEmploymentModel(model) {
    const permission = this.canChangeEmploymentModel(model);
    if (!permission.ok) return permission;

    const time = this.game.get('time');
    const previous = this.employmentModel;
    this.state.career.employmentModel = model;
    this.state.career.modelChangedDay = time ? time.absoluteDay : 0;

    const needs = this.game.get('needs');
    if (needs) {
      needs.applyDeltas(
        model === 'parttime' ? { stress: -8, mood: 4 } : { stress: 5, mood: -2 },
        'Arbeitszeitmodell geändert',
      );
    }

    this.bus.emit(EVENTS.CAREER_MODEL_CHANGED, {
      jobId: this.state.career.jobId,
      previous,
      model,
      label: permission.value.model.label,
      weeklyHours: weeklyHours(this.jobDefinition, model),
      weeklyWage: this.getWeeklyWageEstimate(),
    });
    return ok({ model, weeklyWage: this.getWeeklyWageEstimate() });
  }

  /**
   * Start an employment directly (used after a successful application).
   * @param {string} jobId
   * @param {object} [options]
   * @param {string} [options.model] preferred working-time model
   */
  acceptJob(jobId, { model } = {}) {
    const job = getJob(jobId);
    if (!job) return fail('Diese Stelle existiert nicht.', 'unknown_job');

    const time = this.game.get('time');
    const career = this.state.career;
    if (career.jobId) this._recordHistory('gewechselt');

    const chosenModel = supportsModel(job, model) ? model : DEFAULT_EMPLOYMENT_MODEL;

    career.jobId = job.id;
    career.level = 1;
    career.hourlyWage = roundMoney(job.baseHourlyWage);
    career.performance = PERFORMANCE_START;
    career.reliability = RELIABILITY_START;
    career.warnings = 0;
    career.shiftsAtLevel = 0;
    career.shiftsAtJob = 0;
    career.missedShiftsAtJob = 0;
    career.hoursThisWeek = 0;
    career.pendingWages = 0;
    career.lastWorkedDay = -1;
    career.startedOnDay = time ? time.absoluteDay : 0;
    career.employmentModel = chosenModel;
    // Picking a model when signing the contract is not a "change": the
    // cooldown only applies once the employment is running.
    career.modelChangedDay = -99;
    career.probation = this.probation.build(job, time ? time.absoluteDay : 0);

    this.state.flags.referralBonus = false;

    const stats = this.game.get('statistics');
    if (stats) {
      stats.increment('jobsHeld', 1);
      stats.increment('applicationsAccepted', 1);
    }

    this.bus.emit(EVENTS.CAREER_JOB_STARTED, {
      jobId: job.id,
      job,
      title: this.getJobTitle(),
      hourlyWage: career.hourlyWage,
      employmentModel: chosenModel,
      probation: career.probation,
    });
    return ok({ job, probation: career.probation });
  }

  /** Resign from the current job. */
  quit() {
    if (!this.isEmployed) return fail('Du hast keinen Job, den du kündigen könntest.', 'no_job');
    const job = this.jobDefinition;
    this.payOutPendingWages('Restlohn');
    const reference = this._recordHistory('gekündigt');
    this._clearEmployment();
    const needs = this.game.get('needs');
    if (needs) needs.applyDeltas({ stress: -8, mood: -4 }, 'Kündigung');
    this.bus.emit(EVENTS.CAREER_JOB_ENDED, { job, reason: 'quit' });
    return ok({ job, reference });
  }

  /**
   * Complete a work shift. Called by the ActionSystem 'work' handler *after*
   * time has been advanced.
   *
   * @param {number} hours
   * @param {object} [options]
   * @param {boolean} [options.overtime]
   * @returns {import('../utils/guards.js').Result}
   */
  completeShift(hours, { overtime = false } = {}) {
    const job = this.jobDefinition;
    if (!job) return fail('Du hast aktuell keinen Job.', 'no_job');

    const needs = this.game.get('needs');
    const skills = this.game.get('skills');
    const time = this.game.get('time');
    const stats = this.game.get('statistics');
    const career = this.state.career;
    const partTime = this.employmentModel === 'parttime';

    const score = this._computeShiftScore(job);

    // Need costs of working.
    const deltas = {};
    for (const [needId, perHour] of Object.entries(WORK_COST_PER_HOUR)) {
      deltas[needId] = -(perHour * hours);
    }
    const stressFactor = job.stressFactor * (partTime ? PART_TIME_STRESS_FACTOR : 1);
    deltas.stress =
      (deltas.stress ?? 0) + WORK_STRESS_PER_HOUR * hours * stressFactor * (overtime ? 1.5 : 1);
    deltas.mood = (deltas.mood ?? 0) + mapRange(score, 0, 100, -6, 3);
    if (needs) needs.applyDeltas(deltas, overtime ? 'Überstunden' : 'Arbeit');

    // Wage accrual.
    const multiplier = overtime ? 1.25 : 1;
    const wage = roundMoney(career.hourlyWage * hours * multiplier);
    career.pendingWages = roundMoney((career.pendingWages ?? 0) + wage);
    career.hoursThisWeek = roundMoney((career.hoursThisWeek ?? 0) + hours);
    career.hoursWorkedTotal = roundMoney((career.hoursWorkedTotal ?? 0) + hours);

    // Skill training.
    if (skills) {
      const bonus = 1 + (this.game.get('inventory')?.getModifier('studyBonus') ?? 0) * 0.5;
      for (const skillId of job.trainsSkills ?? []) {
        skills.addXp(skillId, WORK_SKILL_XP_PER_HOUR * hours, {
          multiplier: bonus,
          reason: 'Berufserfahrung',
        });
      }
    }

    // Performance / reliability.
    career.performance = clamp(
      career.performance + (score - career.performance) * PERFORMANCE_SMOOTHING,
      PERFORMANCE_MIN,
      PERFORMANCE_MAX,
    );

    if (!overtime) {
      career.shiftsTotal += 1;
      career.shiftsAtJob = (career.shiftsAtJob ?? 0) + 1;
      career.shiftsAtLevel += partTime ? PART_TIME_PROMOTION_FACTOR : 1;
      career.reliability = clamp(career.reliability + RELIABILITY_GAIN_PER_SHIFT, 0, 100);
      career.lastWorkedDay = time ? time.absoluteDay : career.lastWorkedDay;
    } else {
      career.performance = clamp(career.performance + 1.5, PERFORMANCE_MIN, PERFORMANCE_MAX);
    }

    if (stats) {
      stats.increment('hoursWorked', hours);
    }

    this.bus.emit(EVENTS.CAREER_SHIFT_COMPLETED, {
      jobId: job.id,
      hours,
      wage,
      score,
      overtime,
      employmentModel: this.employmentModel,
      performance: career.performance,
    });

    if (!overtime) this._evaluateProbation();
    // A failed probation ends the employment - no promotion check afterwards.
    if (this.state.career.jobId) this._checkPromotion();
    return ok({ wage, score, hours });
  }

  /**
   * Apply a direct performance change (events, decisions).
   * @param {number} delta
   */
  modifyPerformance(delta) {
    if (!this.isEmployed || !Number.isFinite(delta)) return;
    this.state.career.performance = clamp(
      this.state.career.performance + delta,
      PERFORMANCE_MIN,
      PERFORMANCE_MAX,
    );
  }

  /** @param {number} delta */
  modifyReliability(delta) {
    if (!this.isEmployed || !Number.isFinite(delta)) return;
    this.state.career.reliability = clamp(this.state.career.reliability + delta, 0, 100);
    this.checkEmploymentRisk();
  }

  /** @param {number} shifts extra progress towards the next promotion */
  addPromotionProgress(shifts) {
    if (!this.isEmployed) return;
    this.state.career.shiftsAtLevel += Math.max(0, shifts);
    this._checkPromotion();
  }

  // ------------------------------------------------------------- interview

  /**
   * Add points to the running interview. Called by the {@link EffectApplier}
   * for the `interviewScore` effect key, so interview answers stay data driven.
   * @param {number} delta
   */
  scoreInterview(delta) {
    this.interviews.addScore(delta);
  }

  // ------------------------------------------------------------- probation

  /** @private */
  _evaluateProbation() {
    const result = this.probation.registerShift();
    if (result === PROBATION_RESULT.PASSED) this._passProbation();
    else if (result === PROBATION_RESULT.EXTENDED) this._extendProbation();
    else if (result === PROBATION_RESULT.FAILED) this.failProbation();
  }

  /** @private */
  _extendProbation() {
    const needs = this.game.get('needs');
    if (needs) needs.applyDeltas({ stress: 8, mood: -6 }, 'Probezeit verlängert');
    this.bus.emit(EVENTS.CAREER_PROBATION_EXTENDED, {
      jobId: this.state.career.jobId,
      requiredShifts: this.state.career.probation.requiredShifts,
      performance: this.state.career.performance,
      reliability: this.state.career.reliability,
    });
  }

  /** @private */
  _passProbation() {
    const career = this.state.career;
    const job = this.jobDefinition;
    career.probation = null;

    this.game.get('statistics')?.increment('probationsPassed', 1);
    this.game.get('needs')?.applyDeltas({ mood: 14, stress: -8 }, 'Probezeit bestanden');

    this.bus.emit(EVENTS.CAREER_PROBATION_PASSED, {
      jobId: career.jobId,
      job,
      title: this.getJobTitle(),
    });
  }

  /** @private */
  failProbation() {
    const job = this.jobDefinition;
    this.payOutPendingWages('Restlohn');
    this._recordHistory('Probezeit nicht bestanden');
    this._clearEmployment();

    this.game.get('statistics')?.increment('timesFired', 1);
    this.game.get('needs')?.applyDeltas({ mood: -20, stress: 16 }, 'Probezeit nicht bestanden');

    this.bus.emit(EVENTS.CAREER_PROBATION_FAILED, { jobId: job?.id ?? null, job });
    this.bus.emit(EVENTS.CAREER_JOB_ENDED, { job, reason: 'probation_failed' });
  }

  // ------------------------------------------------------------- internals

  /**
   * Does the player hold a qualification? Reads the EducationSystem.
   * @param {string} qualificationId
   */
  holdsQualification(qualificationId) {
    const education = this.game.get('education');
    return Boolean(education?.hasQualification(qualificationId));
  }


  /** @private */
  _computeShiftScore(job) {
    return computeShiftScore(this, job);
  }

  /** @private */
  _checkPromotion() {
    const career = this.state.career;
    const job = this.jobDefinition;
    if (!job) return;
    if (career.probation) return; // no promotion before the probation is passed
    if (career.level > PROMOTION_MAX_LEVELS) return;
    if (career.shiftsAtLevel < PROMOTION_SHIFTS_REQUIRED) return;
    if (career.performance < PROMOTION_MIN_PERFORMANCE) return;

    career.level += 1;
    career.shiftsAtLevel = 0;
    career.hourlyWage = roundMoney(career.hourlyWage * PROMOTION_SALARY_FACTOR);
    career.warnings = 0;

    const stats = this.game.get('statistics');
    if (stats) stats.increment('promotions', 1);
    const needs = this.game.get('needs');
    if (needs) needs.applyDeltas({ mood: 14, stress: 3 }, 'Beförderung');

    this.bus.emit(EVENTS.CAREER_PROMOTED, {
      jobId: job.id,
      level: career.level,
      title: this.getJobTitle(),
      hourlyWage: career.hourlyWage,
    });
  }

  /** @private */
  checkEmploymentRisk() {
    const career = this.state.career;
    if (!career.jobId) return;

    const failing =
      career.reliability < RELIABILITY_FIRE_THRESHOLD ||
      career.performance < PERFORMANCE_FIRE_THRESHOLD;
    const warningWorthy =
      career.reliability < RELIABILITY_WARNING_THRESHOLD ||
      career.performance < PERFORMANCE_FIRE_THRESHOLD + 12;

    if (failing && career.warnings >= MAX_WARNINGS_BEFORE_FIRING) {
      this._fire();
      return;
    }
    if (warningWorthy && career.warnings < MAX_WARNINGS_BEFORE_FIRING) {
      career.warnings += 1;
      const needs = this.game.get('needs');
      if (needs) needs.applyDeltas({ stress: 9, mood: -7 }, 'Abmahnung');
      this.bus.emit(EVENTS.CAREER_SHIFT_MISSED, {
        warnings: career.warnings,
        maxWarnings: MAX_WARNINGS_BEFORE_FIRING,
        jobId: career.jobId,
      });
    }
  }

  /** @private */
  _fire() {
    const job = this.jobDefinition;
    this.payOutPendingWages('Restlohn');
    this._recordHistory('gekündigt (Arbeitgeber)', { dismissal: true });
    this._clearEmployment();
    const stats = this.game.get('statistics');
    if (stats) stats.increment('timesFired', 1);
    const needs = this.game.get('needs');
    if (needs) needs.applyDeltas({ mood: -22, stress: 18 }, 'Kündigung erhalten');
    this.bus.emit(EVENTS.CAREER_FIRED, { job });
    this.bus.emit(EVENTS.CAREER_JOB_ENDED, { job, reason: 'fired' });
  }

  /**
   * Close the running employment in the history and issue a work reference
   * when it lasted long enough.
   * @private
   */
  _recordHistory(reason, { dismissal = false } = {}) {
    const time = this.game.get('time');
    const career = this.state.career;
    if (!career.jobId) return null;

    career.history.unshift({
      jobId: career.jobId,
      title: this.getJobTitle(),
      level: career.level,
      startedDay: career.startedOnDay,
      endedDay: time ? time.absoluteDay : 0,
      employmentModel: this.employmentModel,
      shifts: career.shiftsAtJob ?? 0,
      reason,
    });
    if (career.history.length > 20) career.history.length = 20;

    const reference = issueReference(this, reason, { dismissal });
    if (reference) {
      this.game.get('statistics')?.increment('referencesEarned', 1);
      this.bus.emit(EVENTS.CAREER_REFERENCE_ISSUED, { reference });
    }
    return reference;
  }

  /** @private */
  _clearEmployment() {
    const career = this.state.career;
    career.jobId = null;
    career.level = 1;
    career.hourlyWage = 0;
    career.shiftsAtLevel = 0;
    career.shiftsAtJob = 0;
    career.missedShiftsAtJob = 0;
    career.hoursThisWeek = 0;
    career.warnings = 0;
    career.lastWorkedDay = -1;
    career.startedOnDay = -1;
    career.probation = null;
    career.employmentModel = DEFAULT_EMPLOYMENT_MODEL;
  }

  /** @private */
  payOutPendingWages(label = 'Lohn') {
    const career = this.state.career;
    const amount = roundMoney(career.pendingWages ?? 0);
    if (amount <= 0) return 0;
    const finance = this.game.get('finance');
    const job = this.jobDefinition;
    career.pendingWages = 0;
    if (finance) {
      finance.deposit(amount, {
        description: `${label}${job ? ` ${job.employerName}` : ''}`,
        category: 'salary',
      });
    }
    this.bus.emit(EVENTS.CAREER_SALARY_PAID, { amount, jobId: career.jobId });
    return amount;
  }

  // ------------------------------------------------------------ simulation

  /** @private */
  _onDayChanged(payload) {
    runDay(this, payload);
  }
}

/** Minutes of one scheduled shift - used by the UI to show the time cost. */
export function shiftMinutes(job, model = 'fulltime') {
  return shiftHours(job, model) * MINUTES_PER_HOUR;
}
