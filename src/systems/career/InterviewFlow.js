/**
 * Job interview flow of the {@link CareerSystem}.
 *
 * Not a system: a collaborator of the CareerSystem that works on
 * `state.career.interview`, which the CareerSystem owns.
 *
 * The interview is presented as a sequence of ordinary life events
 * (`manual: true` in `src/data/events.js`). That reuses the existing event
 * queue, modal layer and effect applier instead of building a second dialog
 * infrastructure - see DECISIONS.md D-016.
 */
import { EVENTS } from '../../core/events.js';
import {
  INTERVIEW_MAX_CHANCE,
  INTERVIEW_MIN_CHANCE,
  INTERVIEW_MINUTES,
  INTERVIEW_SCORE_MAX,
  INTERVIEW_SCORE_MIN,
  INTERVIEW_SCORE_START,
  INTERVIEW_WEIGHTS,
} from '../../config/balance.js';
import { getJob } from '../../data/jobs.js';
import { clamp, mapRange } from '../../utils/math.js';
import { bestReference } from './WorkReferences.js';

/** Event ids of the interview questions, in order. */
export const INTERVIEW_STEPS = Object.freeze(['event_interview_intro', 'event_interview_offer']);

export class InterviewFlow {
  /** @param {import('../CareerSystem.js').CareerSystem} career */
  constructor(career) {
    this.career = career;
  }

  /** @returns {object} the career slice */
  get state() {
    return this.career.state.career;
  }

  /** The running interview, or null. */
  get current() {
    return this.state.interview;
  }

  /**
   * Begin an interview for a pending application.
   * @param {object} application
   */
  start(application) {
    const job = getJob(application.jobId);
    if (!job) return;
    const time = this.career.game.get('time');
    const base = this.computeBaseScore(job);

    application.status = 'interview';
    this.state.interview = {
      jobId: job.id,
      jobTitle: job.title,
      employerName: job.employerName,
      baseScore: base,
      score: base,
      step: 0,
      answers: [],
      startedDay: time ? time.absoluteDay : 0,
      presented: false,
    };

    this.career.bus.emit(EVENTS.CAREER_INTERVIEW_STARTED, {
      jobId: job.id,
      job,
      interview: { ...this.state.interview },
    });
    this.presentStep();
  }

  /**
   * Show the next question through the shared EventSystem. If another event is
   * currently pending, the attempt is retried on the next day change.
   */
  presentStep() {
    const interview = this.current;
    if (!interview) return;

    const eventId = INTERVIEW_STEPS[interview.step];
    if (!eventId) {
      this.finish();
      return;
    }

    const events = this.career.game.get('events');
    if (!events) {
      this.finish();
      return;
    }

    const result = events.trigger(eventId, {
      context: { employer: interview.employerName, jobTitle: interview.jobTitle },
    });
    interview.presented = Boolean(result.ok);
  }

  /** Retry a question that could not be shown earlier. */
  retryPending() {
    const interview = this.current;
    if (interview && !interview.presented) this.presentStep();
  }

  /**
   * Called for every resolved life event: advances the interview when the
   * resolved event was one of its questions.
   * @param {string} eventId
   */
  onEventResolved(eventId) {
    const interview = this.current;
    if (!interview) return;
    if (!INTERVIEW_STEPS.includes(eventId)) return;
    interview.answers.push(eventId);
    interview.step += 1;
    this.presentStep();
  }

  /**
   * Add points from a chosen answer (via the `interviewScore` effect key).
   * @param {number} delta
   */
  addScore(delta) {
    const interview = this.current;
    if (!interview || !Number.isFinite(delta)) return;
    interview.score = clamp(interview.score + delta, INTERVIEW_SCORE_MIN, INTERVIEW_SCORE_MAX);
  }

  /** Decide the outcome, resolve the application and hire on success. */
  finish() {
    const interview = this.current;
    if (!interview) return;

    const career = this.career;
    const time = career.game.get('time');
    const today = time ? time.absoluteDay : 0;
    const score = clamp(interview.score, INTERVIEW_SCORE_MIN, INTERVIEW_SCORE_MAX);
    const chance = clamp(score / 100, INTERVIEW_MIN_CHANCE, INTERVIEW_MAX_CHANCE);
    const success = career.state.rng.chance(chance);

    const application =
      this.state.applications.find(
        (entry) => entry.jobId === interview.jobId && entry.status === 'interview',
      ) ?? null;
    if (application) {
      application.status = success ? 'accepted' : 'rejected';
      application.resolvedDay = today;
      application.chance = chance;
      application.interviewScore = Math.round(score);
    }

    this.state.interview = null;

    career.game.get('statistics')?.increment('interviewsAttended', 1);
    if (time) time.advance(INTERVIEW_MINUTES, { reason: 'Bewerbungsgespräch' });

    career.bus.emit(EVENTS.CAREER_INTERVIEW_FINISHED, {
      jobId: interview.jobId,
      employerName: interview.employerName,
      score: Math.round(score),
      chance,
      success,
    });
    if (application) {
      career.bus.emit(EVENTS.CAREER_APPLICATION_RESOLVED, { application, success });
    }

    if (success) {
      career.acceptJob(interview.jobId);
      for (const other of this.state.applications) {
        if (other.status === 'pending' || other.status === 'interview') other.status = 'withdrawn';
      }
    } else {
      career.game.get('needs')?.applyDeltas({ mood: -9, stress: 6 }, 'Absage nach Gespräch');
    }
  }

  /**
   * The score the candidate brings into the room, before any answer.
   * Combines qualification, relevant skills, experience, references,
   * reliability, mood and stress.
   * @param {object} job
   */
  computeBaseScore(job) {
    const career = this.career;
    const skills = career.game.get('skills');
    const needs = career.game.get('needs');
    const state = this.state;

    const requiredQualifications = job.requirements.qualifications ?? [];
    const heldCount = requiredQualifications.filter((id) =>
      career.holdsQualification(id),
    ).length;
    const qualificationScore =
      requiredQualifications.length === 0
        ? INTERVIEW_WEIGHTS.qualification * 0.5
        : (heldCount / requiredQualifications.length) * INTERVIEW_WEIGHTS.qualification;

    const required = Object.entries(job.requirements.skills ?? {});
    const skillRatio =
      required.length === 0
        ? 1
        : required.reduce(
            (total, [skillId, level]) =>
              total + clamp((skills?.getLevel(skillId) ?? 1) / level, 0, 1.25),
            0,
          ) / required.length;

    const best = bestReference(career);

    return clamp(
      INTERVIEW_SCORE_START +
        qualificationScore +
        skillRatio * INTERVIEW_WEIGHTS.skills +
        mapRange(state.shiftsTotal, 0, 150, 0, INTERVIEW_WEIGHTS.experience) +
        (best ? mapRange(best.score, 30, 95, 0, INTERVIEW_WEIGHTS.reference) : 0) +
        mapRange(state.reliability, 0, 100, 0, INTERVIEW_WEIGHTS.reliability) +
        mapRange(needs?.get('mood') ?? 60, 0, 100, 0, INTERVIEW_WEIGHTS.mood) +
        mapRange(needs?.get('stress') ?? 30, 0, 100, INTERVIEW_WEIGHTS.stress, 0),
      INTERVIEW_SCORE_MIN,
      INTERVIEW_SCORE_MAX,
    );
  }
}
