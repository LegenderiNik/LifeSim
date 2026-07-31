/**
 * Probation logic of the {@link CareerSystem}.
 *
 * Not a system: it has no own state slice and no event subscriptions. It is a
 * collaborator of the CareerSystem and works on `state.career.probation`,
 * which the CareerSystem owns - exactly like a set of private methods, only in
 * its own file (see CLAUDE.md § 5, "keine monolithischen Dateien").
 */
import {
  PROBATION_DEFAULT,
  PROBATION_EXTENSION_SHIFTS,
  PROBATION_EXTENSION_TOLERANCE,
} from '../../config/balance.js';
import { clamp } from '../../utils/math.js';

/** Possible outcomes of an evaluation. */
export const PROBATION_RESULT = Object.freeze({
  RUNNING: 'running',
  PASSED: 'passed',
  EXTENDED: 'extended',
  FAILED: 'failed',
});

export class ProbationTracker {
  /** @param {import('../CareerSystem.js').CareerSystem} career */
  constructor(career) {
    this.career = career;
  }

  /** @returns {object} the career slice */
  get state() {
    return this.career.state.career;
  }

  /**
   * Build the probation record for a new employment.
   * @param {object} job
   * @param {number} today
   * @returns {object|null} null when the job has no probation
   */
  build(job, today) {
    if (!job.probation) return null;
    const contract = { ...PROBATION_DEFAULT, ...job.probation };
    return {
      requiredShifts: contract.shifts,
      shiftsDone: 0,
      startedDay: today,
      minPerformance: contract.minPerformance,
      minReliability: contract.minReliability,
      maxMissedShifts: contract.maxMissedShifts,
      extended: false,
    };
  }

  /** View model for the career screen, or null. */
  getViewModel() {
    const probation = this.state.probation;
    if (!probation) return null;
    return {
      ...probation,
      progress: clamp((probation.shiftsDone / Math.max(1, probation.requiredShifts)) * 100, 0, 100),
      remainingShifts: Math.max(0, probation.requiredShifts - probation.shiftsDone),
      missedShifts: this.state.missedShiftsAtJob ?? 0,
      performanceOk: this.state.performance >= probation.minPerformance,
      reliabilityOk: this.state.reliability >= probation.minReliability,
    };
  }

  /**
   * Count a completed shift and decide whether the probation ends.
   * @returns {string} one of PROBATION_RESULT
   */
  registerShift() {
    const probation = this.state.probation;
    if (!probation) return PROBATION_RESULT.RUNNING;

    probation.shiftsDone += 1;
    if (probation.shiftsDone < probation.requiredShifts) return PROBATION_RESULT.RUNNING;

    const performanceOk = this.state.performance >= probation.minPerformance;
    const reliabilityOk = this.state.reliability >= probation.minReliability;
    const attendanceOk = (this.state.missedShiftsAtJob ?? 0) <= probation.maxMissedShifts;

    if (performanceOk && reliabilityOk && attendanceOk) return PROBATION_RESULT.PASSED;

    const borderline =
      this.state.performance >= probation.minPerformance - PROBATION_EXTENSION_TOLERANCE &&
      this.state.reliability >= probation.minReliability - PROBATION_EXTENSION_TOLERANCE &&
      attendanceOk;

    if (!probation.extended && borderline) {
      probation.extended = true;
      probation.requiredShifts += PROBATION_EXTENSION_SHIFTS;
      return PROBATION_RESULT.EXTENDED;
    }
    return PROBATION_RESULT.FAILED;
  }

  /** Did the player miss more shifts than the contract allows? */
  isAttendanceBroken() {
    const probation = this.state.probation;
    if (!probation) return false;
    return (this.state.missedShiftsAtJob ?? 0) > probation.maxMissedShifts;
  }
}
