/**
 * Exam evaluation of the {@link EducationSystem}.
 *
 * Not a system and side-effect free. The whole point of this module is that a
 * player can see *why* an exam went the way it did: `buildForecast()` returns
 * every scoring component separately, and the education screen renders them as
 * individual bars before the exam is taken (see DECISIONS.md D-017).
 */
import {
  EXAM_ATTEMPT_BONUS,
  EXAM_AUTO_FAIL_SCORE,
  EXAM_AUTO_PASS_SCORE,
  EXAM_DIFFICULTY_WEIGHT,
  EXAM_GRADES,
  EXAM_MAX_CHANCE,
  EXAM_MIN_CHANCE,
  EXAM_WEIGHTS,
} from '../../config/balance.js';
import { SKILL_BY_ID } from '../../data/skills.js';
import { clamp } from '../../utils/math.js';

/** Exceeding a requirement still helps, but not without limit. */
const RATIO_CEILING = 1.2;

/**
 * Full, transparent breakdown of the exam chance.
 *
 * @param {import('../EducationSystem.js').EducationSystem} education
 * @param {object} programme the enrolled programme definition
 * @param {object} current   `state.education.current`
 * @returns {object}
 */
export function buildForecast(education, programme, current) {
  const needs = education.game.get('needs');
  const skills = education.game.get('skills');
  const exam = programme.exam ?? {};

  const progressRatio = clamp(
    current.unitsCompleted / Math.max(1, current.unitsRequired),
    0,
    RATIO_CEILING,
  );

  const targets = Object.entries(exam.skillTargets ?? {});
  const skillRatio =
    targets.length === 0
      ? 1
      : targets.reduce(
          (total, [skillId, level]) =>
            total + clamp((skills?.getLevel(skillId) ?? 1) / level, 0, RATIO_CEILING),
          0,
        ) / targets.length;

  const mood = needs?.get('mood') ?? 60;
  const energy = needs?.get('energy') ?? 60;
  const stress = needs?.get('stress') ?? 30;

  const components = [
    {
      id: 'progress',
      label: 'Kursfortschritt',
      points: progressRatio * EXAM_WEIGHTS.progress,
      max: EXAM_WEIGHTS.progress,
    },
    {
      id: 'skills',
      label: 'Relevante Fähigkeiten',
      points: skillRatio * EXAM_WEIGHTS.skills,
      max: EXAM_WEIGHTS.skills,
    },
    { id: 'mood', label: 'Stimmung', points: (mood / 100) * EXAM_WEIGHTS.mood, max: EXAM_WEIGHTS.mood },
    {
      id: 'energy',
      label: 'Energie',
      points: (energy / 100) * EXAM_WEIGHTS.energy,
      max: EXAM_WEIGHTS.energy,
    },
    {
      id: 'stress',
      label: 'Gelassenheit',
      points: (1 - stress / 100) * EXAM_WEIGHTS.stress,
      max: EXAM_WEIGHTS.stress,
    },
    {
      id: 'attempts',
      label: 'Prüfungserfahrung',
      points: Math.min(current.examAttempts * EXAM_ATTEMPT_BONUS, EXAM_WEIGHTS.attempts),
      max: EXAM_WEIGHTS.attempts,
    },
  ];

  const score = clamp(
    components.reduce((total, entry) => total + entry.points, 0),
    0,
    100,
  );
  const chance = clamp(
    score / 100 - (exam.difficulty ?? 0.3) * EXAM_DIFFICULTY_WEIGHT,
    EXAM_MIN_CHANCE,
    EXAM_MAX_CHANCE,
  );

  return {
    components,
    score,
    chance,
    certainPass: score >= EXAM_AUTO_PASS_SCORE,
    certainFail: score <= EXAM_AUTO_FAIL_SCORE,
    difficulty: exam.difficulty ?? 0.3,
    skillTargets: targets.map(([skillId, level]) => ({
      skillId,
      label: SKILL_BY_ID[skillId]?.label ?? skillId,
      required: level,
      current: skills?.getLevel(skillId) ?? 1,
    })),
  };
}

/**
 * Decide the outcome of an exam. Perfect preparation always passes, a hopeless
 * attempt always fails; only the grey zone in between uses the seeded RNG.
 *
 * @param {object} forecast result of {@link buildForecast}
 * @param {import('../../utils/rng.js').RNG} rng
 * @returns {boolean}
 */
export function rollExam(forecast, rng) {
  if (forecast.certainPass) return true;
  if (forecast.certainFail) return false;
  return rng.chance(forecast.chance);
}

/**
 * Grade for an exam score.
 * @param {number} score 0-100
 */
export function gradeForScore(score) {
  return EXAM_GRADES.find((entry) => score >= entry.min) ?? EXAM_GRADES[EXAM_GRADES.length - 1];
}
