/**
 * View models and shift scoring of the {@link CareerSystem}.
 *
 * Not a system and side-effect free: these functions only read state through
 * the CareerSystem they are given. They keep the presentation-shaped data out
 * of the life-cycle code.
 */
import {
  EMPLOYMENT_MODELS,
  PERFORMANCE_MAX,
  PERFORMANCE_MIN,
  PERFORMANCE_START,
  PROMOTION_MAX_LEVELS,
  PROMOTION_SHIFTS_REQUIRED,
  SHIFT_SCORE_WEIGHTS,
} from '../../config/balance.js';
import { supportsModel, weeklyHours } from '../../data/jobs.js';
import { clamp, mapRange, roundMoney } from '../../utils/math.js';

/**
 * Working-time models the current employer offers, with availability info.
 * @param {import('../CareerSystem.js').CareerSystem} career
 */
export function buildEmploymentModels(career) {
  const job = career.jobDefinition;
  return EMPLOYMENT_MODELS.map((model) => ({
    ...model,
    available: job ? supportsModel(job, model.id) : false,
    active: model.id === career.employmentModel,
    weeklyHours: job ? weeklyHours(job, model.id) : 0,
    weeklyWage: job ? roundMoney(career.state.career.hourlyWage * weeklyHours(job, model.id)) : 0,
  }));
}

/**
 * Rich view model of the current employment, or null.
 * @param {import('../CareerSystem.js').CareerSystem} career
 */
export function buildEmploymentView(career) {
  const job = career.jobDefinition;
  if (!job) return null;
  const state = career.state.career;
  const model = career.employmentModel;
  return {
    job,
    title: career.getJobTitle(),
    level: state.level,
    hourlyWage: state.hourlyWage,
    employmentModel: model,
    employmentModelLabel: EMPLOYMENT_MODELS.find((entry) => entry.id === model)?.label ?? model,
    availableModels: buildEmploymentModels(career),
    modelChangeCheck: career.canChangeEmploymentModel(
      model === 'parttime' ? 'fulltime' : 'parttime',
    ),
    weeklyHours: weeklyHours(job, model),
    shiftHours: career.getShiftHours(),
    weeklyWage: career.getWeeklyWageEstimate(),
    monthlyWage: roundMoney(career.getWeeklyWageEstimate() * (365 / 12 / 7)),
    performance: state.performance,
    reliability: state.reliability,
    warnings: state.warnings,
    shiftsAtLevel: state.shiftsAtLevel,
    shiftsAtJob: state.shiftsAtJob ?? 0,
    shiftsTotal: state.shiftsTotal,
    promotionRequired: PROMOTION_SHIFTS_REQUIRED,
    promotionProgress: clamp((state.shiftsAtLevel / PROMOTION_SHIFTS_REQUIRED) * 100, 0, 100),
    canBePromoted: state.level < PROMOTION_MAX_LEVELS + 1,
    pendingWages: roundMoney(state.pendingWages ?? 0),
    hoursThisWeek: state.hoursThisWeek,
    schedule: { ...job.schedule, hours: career.getShiftHours() },
    probation: career.getProbation(),
  };
}

/**
 * Quality of a single shift (0-100) from condition and skill fit. Drives the
 * performance value and therefore promotions and probation.
 *
 * @param {import('../CareerSystem.js').CareerSystem} career
 * @param {object} job
 */
export function computeShiftScore(career, job) {
  const needs = career.game.get('needs');
  const skills = career.game.get('skills');
  if (!needs) return PERFORMANCE_START;

  const energyScore = mapRange(needs.get('energy'), 0, 100, 0, 100);
  const stressScore = mapRange(needs.get('stress'), 0, 100, 100, 0);
  const healthScore = mapRange(needs.get('health'), 0, 100, 0, 100);

  const requiredSkills = Object.entries(job.requirements.skills ?? {});
  let skillScore = 65;
  if (requiredSkills.length > 0 && skills) {
    const ratios = requiredSkills.map(([skillId, level]) =>
      clamp((skills.getLevel(skillId) / level) * 60, 0, 100),
    );
    skillScore = ratios.reduce((sum, value) => sum + value, 0) / ratios.length;
  } else if (skills && job.trainsSkills?.length) {
    skillScore = clamp(
      50 +
        (job.trainsSkills.reduce((sum, id) => sum + skills.getLevel(id), 0) /
          job.trainsSkills.length) *
          6,
      0,
      100,
    );
  }

  return clamp(
    energyScore * SHIFT_SCORE_WEIGHTS.energy +
      stressScore * SHIFT_SCORE_WEIGHTS.stress +
      healthScore * SHIFT_SCORE_WEIGHTS.health +
      skillScore * SHIFT_SCORE_WEIGHTS.skills,
    PERFORMANCE_MIN,
    PERFORMANCE_MAX,
  );
}
