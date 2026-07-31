/**
 * Daily simulation of the {@link CareerSystem}: application results, missed
 * shifts and the weekly payout.
 *
 * Not a system - a collaborator that the CareerSystem calls from its
 * `day:changed` handler. It only uses the CareerSystem's public and internal
 * API; the CareerSystem stays the single writer of `state.career`.
 */
import { EVENTS } from '../../core/events.js';
import {
  MAX_WARNINGS_BEFORE_FIRING,
  PAYDAY_WEEKDAY,
  PERFORMANCE_MAX,
  PERFORMANCE_MIN,
  RELIABILITY_PENALTY_MISSED_SHIFT,
} from '../../config/balance.js';
import { clamp } from '../../utils/math.js';

/**
 * Everything the career does when a new in-game day starts.
 * @param {import('../CareerSystem.js').CareerSystem} career
 * @param {{date: object, previous: object}} payload
 */
export function runDay(career, { date, previous }) {
  resolveApplications(career, date.absoluteDay);
  career.interviews.retryPending();
  checkMissedShift(career, previous);

  if (date.weekdayIndex === PAYDAY_WEEKDAY) {
    career.payOutPendingWages('Wochenlohn');
    career.state.career.hoursThisWeek = 0;
  }
}

/**
 * Answer every application whose response day has come. Applications for jobs
 * with `interview: true` open a real interview instead of rolling a die.
 * @param {import('../CareerSystem.js').CareerSystem} career
 * @param {number} today
 */
export function resolveApplications(career, today) {
  const state = career.state.career;

  for (const application of state.applications) {
    if (application.status !== 'pending') continue;
    if (today < application.resolveDay) continue;

    if (application.kind === 'interview') {
      if (state.interview) continue; // one interview at a time
      career.interviews.start(application);
      break;
    }

    const success = career.state.rng.chance(application.chance);
    application.status = success ? 'accepted' : 'rejected';
    application.resolvedDay = today;

    career.bus.emit(EVENTS.CAREER_APPLICATION_RESOLVED, { application, success });

    if (success) {
      career.acceptJob(application.jobId);
      // Any other pending application becomes obsolete.
      for (const other of state.applications) {
        if (other.status === 'pending') other.status = 'withdrawn';
      }
      break;
    }
    career.game.get('needs')?.applyDeltas({ mood: -6, stress: 4 }, 'Absage');
  }

  if (state.applications.length > 30) {
    state.applications = state.applications.slice(-30);
  }
}

/**
 * Penalise a scheduled shift the player did not show up for. Too many missed
 * shifts end a running probation immediately.
 * @param {import('../CareerSystem.js').CareerSystem} career
 * @param {object} previousDate
 */
export function checkMissedShift(career, previousDate) {
  const job = career.jobDefinition;
  const state = career.state.career;
  if (!job || !previousDate) return;
  if (state.startedOnDay < 0 || previousDate.absoluteDay < state.startedOnDay) return;
  if (!job.schedule.days.includes(previousDate.weekdayIndex)) return;
  if (state.lastWorkedDay === previousDate.absoluteDay) return;

  state.missedShiftsAtJob = (state.missedShiftsAtJob ?? 0) + 1;
  state.reliability = clamp(state.reliability - RELIABILITY_PENALTY_MISSED_SHIFT, 0, 100);
  state.performance = clamp(state.performance - 4, PERFORMANCE_MIN, PERFORMANCE_MAX);

  career.bus.emit(EVENTS.CAREER_SHIFT_MISSED, {
    jobId: job.id,
    missedDay: previousDate.absoluteDay,
    reliability: state.reliability,
    warnings: state.warnings,
    maxWarnings: MAX_WARNINGS_BEFORE_FIRING,
  });

  if (career.probation.isAttendanceBroken()) {
    career.failProbation();
    return;
  }
  career.checkEmploymentRisk();
}
