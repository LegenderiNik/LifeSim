/**
 * Work references (Arbeitszeugnisse) of the {@link CareerSystem}.
 *
 * Not a system: a collaborator of the CareerSystem that works on
 * `state.career.references`, which the CareerSystem owns.
 *
 * A reference is issued when an employment ends after at least
 * {@link REFERENCE_MIN_SHIFTS} shifts. Its grade comes from performance and
 * reliability; a dismissal caps it. The best reference improves every later
 * application and job interview.
 */
import {
  REFERENCE_DISMISSAL_CEILING,
  REFERENCE_GRADES,
  REFERENCE_MAX_BONUS,
  REFERENCE_MIN_SHIFTS,
} from '../../config/balance.js';
import { clamp, mapRange } from '../../utils/math.js';

/** Newest reference first. */
export function listReferences(career) {
  return [...career.state.career.references].reverse();
}

/** The strongest reference the player holds, or null. */
export function bestReference(career) {
  return career.state.career.references.reduce(
    (best, entry) => (!best || entry.score > best.score ? entry : best),
    null,
  );
}

/**
 * Application bonus contributed by the best reference (0 … REFERENCE_MAX_BONUS).
 * @param {import('../CareerSystem.js').CareerSystem} career
 */
export function referenceBonus(career) {
  const best = bestReference(career);
  if (!best) return 0;
  return mapRange(best.score, 40, 95, 0, REFERENCE_MAX_BONUS);
}

/**
 * Issue a reference for the employment that is about to end.
 *
 * @param {import('../CareerSystem.js').CareerSystem} career
 * @param {string} reason free text from the history entry
 * @param {object} [options]
 * @param {boolean} [options.dismissal] the employer terminated the contract
 * @returns {object|null} the reference, or null when it was too short
 */
export function issueReference(career, reason, { dismissal = false } = {}) {
  const state = career.state.career;
  const job = career.jobDefinition;
  if (!job) return null;
  if ((state.shiftsAtJob ?? 0) < REFERENCE_MIN_SHIFTS) return null;

  const time = career.game.get('time');
  let score = state.performance * 0.6 + state.reliability * 0.4;
  if (dismissal) score = Math.min(score, REFERENCE_DISMISSAL_CEILING);
  score = clamp(score, 0, 100);

  const grade =
    REFERENCE_GRADES.find((entry) => score >= entry.min) ??
    REFERENCE_GRADES[REFERENCE_GRADES.length - 1];

  const reference = {
    id: `ref_${state.references.length}_${job.id}`,
    jobId: job.id,
    jobTitle: career.getJobTitle(),
    employerName: job.employerName,
    startedDay: state.startedOnDay,
    endedDay: time ? time.absoluteDay : 0,
    shifts: state.shiftsAtJob ?? 0,
    employmentModel: career.employmentModel,
    score: Math.round(score),
    grade: grade.grade,
    gradeLabel: grade.label,
    reason,
  };

  state.references.push(reference);
  if (state.references.length > 20) state.references.shift();
  return reference;
}
