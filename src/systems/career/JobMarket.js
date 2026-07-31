/**
 * Job market reading of the {@link CareerSystem}: listings, eligibility and
 * application chance.
 *
 * Not a system and completely side-effect free - every function only reads the
 * game state through the CareerSystem it is given. That keeps the "may I apply
 * and how likely is it to work" rules in one place, separate from the
 * employment life cycle.
 */
import {
  APPLICATION_MAX_CHANCE,
  APPLICATION_MIN_CHANCE,
} from '../../config/balance.js';
import { JOBS, getJob, supportsModel, weeklyHours } from '../../data/jobs.js';
import { SKILL_BY_ID } from '../../data/skills.js';
import { qualificationLabel } from '../../data/education.js';
import { fail, ok } from '../../utils/guards.js';
import { clamp, mapRange, roundMoney } from '../../utils/math.js';

/**
 * Skill levels the player is still missing for a job.
 * @param {import('../CareerSystem.js').CareerSystem} career
 * @param {object} job
 */
export function missingSkills(career, job) {
  const skills = career.game.get('skills');
  return Object.entries(job.requirements.skills ?? {})
    .map(([skillId, required]) => ({
      skillId,
      label: SKILL_BY_ID[skillId]?.label ?? skillId,
      required,
      current: skills?.getLevel(skillId) ?? 1,
    }))
    .filter((entry) => entry.current < entry.required);
}

/**
 * Formal qualifications the player is still missing for a job.
 * @param {import('../CareerSystem.js').CareerSystem} career
 * @param {object} job
 */
export function missingQualifications(career, job) {
  return (job.requirements.qualifications ?? [])
    .filter((id) => !career.holdsQualification(id))
    .map((id) => ({ id, label: qualificationLabel(id) }));
}

/**
 * Hard requirements for applying.
 * @param {import('../CareerSystem.js').CareerSystem} career
 * @param {string} jobId
 * @returns {import('../../utils/guards.js').Result}
 */
export function checkEligibility(career, jobId) {
  const state = career.state.career;
  const job = getJob(jobId);
  if (!job) return fail('Diese Stelle existiert nicht.', 'unknown_job');
  if (jobId === state.jobId) return fail('Hier arbeitest du bereits.', 'current_job');
  if (career.getPendingApplication(jobId)) {
    return fail('Deine Bewerbung läuft bereits.', 'application_pending');
  }
  if (state.interview) {
    return fail('Du steckst gerade in einem Bewerbungsgespräch.', 'interview_running');
  }

  const time = career.game.get('time');
  const today = time ? time.absoluteDay : 0;
  const cooldownUntil = state.applicationCooldowns[jobId] ?? -Infinity;
  if (today < cooldownUntil) {
    const days = Math.ceil(cooldownUntil - today);
    return fail(`Du kannst dich erst in ${days} Tag(en) erneut bewerben.`, 'cooldown');
  }

  if (career.state.player.age < (job.requirements.minAge ?? 18)) {
    return fail(`Mindestalter ${job.requirements.minAge} Jahre.`, 'too_young');
  }

  const qualifications = missingQualifications(career, job);
  if (qualifications.length > 0) {
    return fail(
      `Fehlender Abschluss: ${qualifications.map((entry) => entry.label).join(', ')}.`,
      'missing_qualification',
    );
  }

  const skills = missingSkills(career, job);
  if (skills.length > 0) {
    const text = skills
      .map((entry) => `${entry.label} ${entry.required} (du: ${entry.current})`)
      .join(', ');
    return fail(`Fehlende Qualifikation: ${text}.`, 'missing_skills');
  }

  const requiredShifts = job.requirements.minShiftsExperience ?? 0;
  if (state.shiftsTotal < requiredShifts) {
    return fail(
      `Erforderliche Berufserfahrung: ${requiredShifts} Schichten (du: ${state.shiftsTotal}).`,
      'missing_experience',
    );
  }

  return ok({ job });
}

/**
 * Probability that an application succeeds, 0-1.
 *
 * For jobs with `interview: true` this is the *expected* chance shown in the
 * job market; the actual outcome is decided by the interview score.
 *
 * @param {import('../CareerSystem.js').CareerSystem} career
 * @param {string} jobId
 */
export function applicationChance(career, jobId) {
  const job = getJob(jobId);
  if (!job) return 0;
  const state = career.state.career;
  const skills = career.game.get('skills');
  const inventory = career.game.get('inventory');
  const needs = career.game.get('needs');

  // Qualification score 0-1: meeting the requirements exactly already counts as
  // a solid application (0.75); exceeding them clearly pushes towards 1.
  const required = Object.entries(job.requirements.skills ?? {});
  let skillScore = 1;
  if (required.length > 0) {
    const ratios = required.map(([skillId, level]) =>
      clamp((skills?.getLevel(skillId) ?? 1) / level, 0, 2),
    );
    const averageRatio = ratios.reduce((sum, ratio) => sum + ratio, 0) / ratios.length;
    skillScore = clamp(0.5 + averageRatio * 0.25, 0, 1);
  }

  const socialLevel = skills?.getLevel('social') ?? 1;
  const socialScore = mapRange(socialLevel, 1, 10, 0, 0.18);
  const experienceScore = mapRange(state.shiftsTotal, 0, 120, 0, 0.16);
  const moodScore = mapRange(needs?.get('mood') ?? 60, 0, 100, -0.06, 0.06);
  const itemBonus = inventory?.getModifier('applicationBonus') ?? 0;
  const referral = career.state.flags.referralBonus ? 0.12 : 0;
  const reference = career.getReferenceBonus();
  const difficulty = job.applicationDifficulty ?? 0.5;

  const raw =
    skillScore * 0.75 + socialScore + experienceScore + moodScore + itemBonus + referral +
    reference - difficulty * 0.45;

  return clamp(raw, APPLICATION_MIN_CHANCE, APPLICATION_MAX_CHANCE);
}

/**
 * Every job with the information the career screen needs.
 * @param {import('../CareerSystem.js').CareerSystem} career
 */
export function buildListings(career) {
  return JOBS.map((job) => {
    const eligibility = checkEligibility(career, job.id);
    return {
      ...job,
      weeklyHours: weeklyHours(job),
      weeklyWage: roundMoney(job.baseHourlyWage * weeklyHours(job)),
      monthlyWage: roundMoney(job.baseHourlyWage * weeklyHours(job) * (365 / 12 / 7)),
      partTimeWeeklyWage: supportsModel(job, 'parttime')
        ? roundMoney(job.baseHourlyWage * weeklyHours(job, 'parttime'))
        : 0,
      isCurrent: job.id === career.state.career.jobId,
      eligible: eligibility.ok,
      blockedReason: eligibility.ok ? null : eligibility.reason,
      blockedCode: eligibility.ok ? null : eligibility.code,
      chance: applicationChance(career, job.id),
      pending: career.getPendingApplication(job.id) !== null,
      missingSkills: missingSkills(career, job),
      missingQualifications: missingQualifications(career, job),
      requiredQualifications: (job.requirements.qualifications ?? []).map((id) => ({
        id,
        label: qualificationLabel(id),
        held: career.holdsQualification(id),
      })),
    };
  });
}
