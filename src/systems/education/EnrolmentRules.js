/**
 * Enrolment rules of the {@link EducationSystem}: which programme may be
 * started, what is still missing and how the catalogue looks in the UI.
 *
 * Not a system and side-effect free - every function only reads state through
 * the EducationSystem it is given.
 */
import { EDUCATION_EXAM_MINUTES } from '../../config/balance.js';
import {
  EDUCATION_PROGRAMMES,
  EDUCATION_TYPE_BY_ID,
  getProgramme,
  instalmentFee,
  qualificationLabel,
  unitFee,
} from '../../data/education.js';
import { SKILL_BY_ID } from '../../data/skills.js';
import { fail, ok } from '../../utils/guards.js';
import { formatMoney } from '../../utils/format.js';

/**
 * Skill levels the player is still missing for a programme.
 * @param {import('../EducationSystem.js').EducationSystem} education
 * @param {object} programme
 */
export function missingSkills(education, programme) {
  const skills = education.game.get('skills');
  return Object.entries(programme.requirements?.skills ?? {})
    .map(([skillId, required]) => ({
      skillId,
      label: SKILL_BY_ID[skillId]?.label ?? skillId,
      required,
      current: skills?.getLevel(skillId) ?? 1,
    }))
    .filter((entry) => entry.current < entry.required);
}

/**
 * Qualifications the player is still missing for a programme.
 * @param {import('../EducationSystem.js').EducationSystem} education
 * @param {object} programme
 */
export function missingQualifications(education, programme) {
  return (programme.requirements?.qualifications ?? [])
    .filter((id) => !education.hasQualification(id))
    .map((id) => ({ id, label: qualificationLabel(id) }));
}

/**
 * Everything the player is still missing, as display rows.
 * @param {import('../EducationSystem.js').EducationSystem} education
 * @param {object} programme
 */
export function missingRequirements(education, programme) {
  const rows = [];
  for (const entry of missingQualifications(education, programme)) {
    rows.push({ type: 'qualification', label: `Abschluss: ${entry.label}` });
  }
  for (const entry of missingSkills(education, programme)) {
    rows.push({
      type: 'skill',
      label: `${entry.label} Level ${entry.required} (du: ${entry.current})`,
    });
  }
  const requiredShifts = programme.requirements?.minShiftsExperience ?? 0;
  const shifts = education.state.career.shiftsTotal ?? 0;
  if (shifts < requiredShifts) {
    rows.push({
      type: 'experience',
      label: `${requiredShifts} Schichten Berufserfahrung (du: ${shifts})`,
    });
  }
  if (education.state.player.age < (programme.requirements?.minAge ?? 18)) {
    rows.push({ type: 'age', label: `Mindestalter ${programme.requirements.minAge} Jahre` });
  }
  return rows;
}

/**
 * May the player start this programme?
 * @param {import('../EducationSystem.js').EducationSystem} education
 * @param {string} programmeId
 * @returns {import('../../utils/guards.js').Result}
 */
export function checkEligibility(education, programmeId) {
  const programme = getProgramme(programmeId);
  if (!programme) return fail('Dieses Bildungsangebot existiert nicht.', 'unknown_programme');

  if (education.hasQualification(programme.qualification.id)) {
    return fail('Diesen Abschluss hast du bereits erworben.', 'already_completed');
  }

  const current = education.state.education.current;
  if (current) {
    const running = getProgramme(current.programmeId);
    return fail(
      `Du bist bereits eingeschrieben: ${running?.name ?? current.programmeId}. Beende oder brich es zuerst ab.`,
      'already_enrolled',
    );
  }

  const time = education.game.get('time');
  const today = time ? time.absoluteDay : 0;
  const cooldownUntil = education.state.education.cooldowns[programmeId] ?? -Infinity;
  if (today < cooldownUntil) {
    const days = Math.ceil(cooldownUntil - today);
    return fail(`Du kannst dich erst in ${days} Tag(en) wieder einschreiben.`, 'cooldown');
  }

  const requirements = programme.requirements ?? {};
  if (education.state.player.age < (requirements.minAge ?? 18)) {
    return fail(`Mindestalter ${requirements.minAge} Jahre.`, 'too_young');
  }

  const qualifications = missingQualifications(education, programme);
  if (qualifications.length > 0) {
    return fail(
      `Fehlender Abschluss: ${qualifications.map((entry) => entry.label).join(', ')}.`,
      'missing_qualification',
    );
  }

  const skills = missingSkills(education, programme);
  if (skills.length > 0) {
    const text = skills
      .map((entry) => `${entry.label} ${entry.required} (du: ${entry.current})`)
      .join(', ');
    return fail(`Fehlende Vorkenntnisse: ${text}.`, 'missing_skills');
  }

  const requiredShifts = requirements.minShiftsExperience ?? 0;
  const shifts = education.state.career.shiftsTotal ?? 0;
  if (shifts < requiredShifts) {
    return fail(
      `Erforderliche Berufserfahrung: ${requiredShifts} Schichten (du: ${shifts}).`,
      'missing_experience',
    );
  }

  const upfront = education.tuition.enrolmentPayment(programme);
  const finance = education.game.get('finance');
  if (upfront > 0 && finance && !finance.canAfford(upfront)) {
    return fail(`Für die erste Zahlung brauchst du ${formatMoney(upfront)}.`, 'insufficient_funds');
  }

  return ok({ programme, upfront });
}

/**
 * The whole catalogue with eligibility information for the UI.
 * @param {import('../EducationSystem.js').EducationSystem} education
 * @returns {object[]}
 */
export function buildCatalogue(education) {
  return EDUCATION_PROGRAMMES.map((programme) => {
    const eligibility = checkEligibility(education, programme.id);
    const type = EDUCATION_TYPE_BY_ID[programme.type];
    return {
      ...programme,
      typeLabel: type?.label ?? programme.type,
      typeIcon: type?.icon ?? 'education.type_course',
      unitFee: unitFee(programme),
      instalmentFee: instalmentFee(programme),
      totalMinutes: programme.unitsRequired * programme.unitMinutes + EDUCATION_EXAM_MINUTES,
      completed: education.hasQualification(programme.qualification.id),
      isCurrent: education.state.education.current?.programmeId === programme.id,
      eligible: eligibility.ok,
      blockedReason: eligibility.ok ? null : eligibility.reason,
      blockedCode: eligibility.ok ? null : eligibility.code,
      missingRequirements: missingRequirements(education, programme),
    };
  });
}
