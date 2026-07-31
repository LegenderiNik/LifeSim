/**
 * Education catalogue.
 *
 * Every programme is pure data; the {@link EducationSystem} interprets it
 * generically. Adding a course never requires new code - only a new record and
 * a matching SVG under `src/assets/education/`.
 *
 * Fields
 * ------
 * id                stable id, referenced by save games (never rename)
 * name              German label shown in the UI
 * type              programme type id (see EDUCATION_TYPES)
 * provider          fictional institution offering the programme
 * description       one sentence explaining the trade-off
 * icon              AssetRegistry key of the programme illustration
 * requirements      hard gates: minAge, skills{}, qualifications[], minShiftsExperience
 * totalCost         complete price in euro
 * payment           'upfront' | 'perUnit' | 'instalments'
 * instalments       number of monthly instalments (payment === 'instalments')
 * minDurationDays   the qualification cannot be awarded earlier than this
 * unitsRequired     learning units that must be completed before the exam
 * unitMinutes       in-game minutes one learning unit consumes
 * unitCooldownMinutes  minimum in-game minutes between two units
 * unitEffects.needs delta applied to needs per unit (before workload scaling)
 * unitSkillXp       skill XP granted per unit
 * relevantSkills    skills the exam evaluates (also shown as "was es bringt")
 * exam              { minUnits, skillTargets{}, difficulty, retryDays }
 * qualification     { id, label, short, tier }
 * careerPathIds     job ids this qualification unlocks or clearly helps with
 */

/** Programme types - used for grouping and for the type badge in the UI. */
export const EDUCATION_TYPES = Object.freeze([
  { id: 'evening_course', label: 'Abendkurs', icon: 'education.type_course' },
  { id: 'certificate', label: 'Zertifikat', icon: 'education.type_certificate' },
  { id: 'advanced_training', label: 'Weiterbildung', icon: 'education.type_training' },
  { id: 'vocational', label: 'Ausbildung', icon: 'education.type_vocational' },
  { id: 'distance_degree', label: 'Fernstudium', icon: 'education.type_distance' },
  { id: 'degree', label: 'Hochschulabschluss', icon: 'education.type_degree' },
]);

/** @type {Record<string, typeof EDUCATION_TYPES[number]>} */
export const EDUCATION_TYPE_BY_ID = Object.freeze(
  Object.fromEntries(EDUCATION_TYPES.map((type) => [type.id, type])),
);

export const EDUCATION_PROGRAMMES = Object.freeze([
  {
    id: 'edu_first_aid',
    name: 'Erste-Hilfe-Schein',
    type: 'evening_course',
    provider: 'Volkshochschule Nordlicht',
    icon: 'education.first_aid',
    description:
      'Zwei Abende Grundlagenkurs mit praktischer Prüfung. Der schnellste Einstieg in eine formale Qualifikation - und Pflicht für jede Pflegeausbildung.',
    requirements: { minAge: 18, skills: {}, qualifications: [], minShiftsExperience: 0 },
    totalCost: 90,
    payment: 'upfront',
    minDurationDays: 0,
    unitsRequired: 2,
    unitMinutes: 120,
    unitCooldownMinutes: 0,
    unitEffects: { needs: { energy: -13, stress: 4, mood: -1, hunger: -6 } },
    unitSkillXp: { education: 34, social: 10 },
    relevantSkills: ['education'],
    exam: { minUnits: 2, skillTargets: { education: 1 }, difficulty: 0.06, retryDays: 0 },
    qualification: {
      id: 'qual_first_aid',
      label: 'Erste-Hilfe-Schein',
      short: 'Erste Hilfe',
      tier: 1,
    },
    careerPathIds: ['care_assistant'],
    // The shortest route from an entry job into a qualified profession.
  },
  {
    id: 'edu_retail_certificate',
    name: 'Fachzertifikat Kundenberatung',
    type: 'certificate',
    provider: 'Handelsakademie Hafenkante',
    icon: 'education.retail',
    description:
      'Berufsbegleitendes Zertifikat für Beratung, Verkauf und Reklamation. Bezahlt wird pro Modul - du kannst also jederzeit aussteigen.',
    requirements: { minAge: 18, skills: { social: 2 }, qualifications: [], minShiftsExperience: 0 },
    totalCost: 420,
    payment: 'perUnit',
    minDurationDays: 10,
    unitsRequired: 6,
    unitMinutes: 150,
    unitCooldownMinutes: 600,
    unitEffects: { needs: { energy: -15, stress: 6, mood: -2, hunger: -7 } },
    unitSkillXp: { social: 40, education: 22 },
    relevantSkills: ['social', 'education'],
    exam: { minUnits: 6, skillTargets: { social: 3 }, difficulty: 0.24, retryDays: 2 },
    qualification: {
      id: 'qual_retail_specialist',
      label: 'Fachzertifikat Kundenberatung',
      short: 'Kundenberatung',
      tier: 2,
    },
    careerPathIds: ['customer_advisor'],
  },
  {
    id: 'edu_business_admin',
    name: 'Kaufmännische Weiterbildung',
    type: 'advanced_training',
    provider: 'Kontor Bildungswerk',
    icon: 'education.business',
    description:
      'Buchführung, Controlling und Personalwesen in zwölf Modulen. Wird in vier Monatsraten bezahlt und öffnet die Tür ins Büro.',
    requirements: {
      minAge: 18,
      skills: { education: 2 },
      qualifications: [],
      minShiftsExperience: 10,
    },
    totalCost: 980,
    payment: 'instalments',
    instalments: 4,
    minDurationDays: 45,
    unitsRequired: 12,
    unitMinutes: 180,
    unitCooldownMinutes: 720,
    unitEffects: { needs: { energy: -18, stress: 8, mood: -3, hunger: -8 } },
    unitSkillXp: { education: 48, technology: 12 },
    relevantSkills: ['education'],
    exam: { minUnits: 12, skillTargets: { education: 4 }, difficulty: 0.3, retryDays: 3 },
    qualification: {
      id: 'qual_business_admin',
      label: 'Kaufmännische Fachkraft',
      short: 'Kaufm. Fachkraft',
      tier: 3,
    },
    careerPathIds: ['accountant'],
  },
  {
    id: 'edu_it_systems',
    name: 'Technische Weiterbildung IT-Systeme',
    type: 'advanced_training',
    provider: 'Voltstadt Technikschule',
    icon: 'education.it',
    description:
      'Netzwerke, Serverbetrieb und Sicherheit. Fordernd, teuer und der direkte Weg in die IT-Administration.',
    requirements: {
      minAge: 18,
      skills: { technology: 3 },
      qualifications: [],
      minShiftsExperience: 10,
    },
    totalCost: 1250,
    payment: 'instalments',
    instalments: 3,
    minDurationDays: 55,
    unitsRequired: 14,
    unitMinutes: 180,
    unitCooldownMinutes: 720,
    unitEffects: { needs: { energy: -19, stress: 9, mood: -3, hunger: -8 } },
    unitSkillXp: { technology: 52, education: 18 },
    relevantSkills: ['technology', 'education'],
    exam: { minUnits: 14, skillTargets: { technology: 5 }, difficulty: 0.34, retryDays: 3 },
    qualification: {
      id: 'qual_it_specialist',
      label: 'IT-Fachkraft Systeme',
      short: 'IT-Fachkraft',
      tier: 3,
    },
    careerPathIds: ['it_admin'],
  },
  {
    id: 'edu_care_assistant',
    name: 'Pflegefachassistenz-Ausbildung',
    type: 'vocational',
    provider: 'Bildungszentrum Klinikum Nordlicht',
    icon: 'education.care',
    description:
      'Sechzehn Ausbildungsblöcke mit Praxisanteil. Setzt einen Erste-Hilfe-Schein voraus und führt in einen sicheren, gut bezahlten Pflegeberuf.',
    requirements: {
      minAge: 18,
      skills: { social: 2, education: 2 },
      qualifications: ['qual_first_aid'],
      minShiftsExperience: 0,
    },
    totalCost: 640,
    payment: 'perUnit',
    minDurationDays: 60,
    unitsRequired: 16,
    unitMinutes: 210,
    unitCooldownMinutes: 720,
    unitEffects: { needs: { energy: -21, stress: 10, mood: -2, hunger: -10, hygiene: -6 } },
    unitSkillXp: { social: 34, education: 40, fitness: 10 },
    relevantSkills: ['social', 'education'],
    exam: { minUnits: 16, skillTargets: { education: 4, social: 4 }, difficulty: 0.32, retryDays: 4 },
    qualification: {
      id: 'qual_care_assistant',
      label: 'Pflegefachassistenz',
      short: 'Pflegeassistenz',
      tier: 3,
    },
    careerPathIds: ['care_specialist'],
  },
  {
    id: 'edu_media_design',
    name: 'Diplom Mediengestaltung',
    type: 'advanced_training',
    provider: 'Studio Halbmond Akademie',
    icon: 'education.media',
    description:
      'Gestaltung, Typografie und digitale Produktion mit Abschlussmappe. Teuer, aber die einzige Qualifikation für gestaltende Spitzenberufe.',
    requirements: {
      minAge: 18,
      skills: { creativity: 3 },
      qualifications: [],
      minShiftsExperience: 0,
    },
    totalCost: 1450,
    payment: 'instalments',
    instalments: 3,
    minDurationDays: 60,
    unitsRequired: 15,
    unitMinutes: 180,
    unitCooldownMinutes: 660,
    unitEffects: { needs: { energy: -16, stress: 7, mood: 2, hunger: -7 } },
    unitSkillXp: { creativity: 55, technology: 16 },
    relevantSkills: ['creativity', 'technology'],
    exam: {
      minUnits: 15,
      skillTargets: { creativity: 5, technology: 3 },
      difficulty: 0.33,
      retryDays: 3,
    },
    qualification: {
      id: 'qual_media_designer',
      label: 'Diplom Mediengestaltung',
      short: 'Mediengestaltung',
      tier: 3,
    },
    careerPathIds: ['ux_designer'],
  },
  {
    id: 'edu_distance_bachelor',
    name: 'Fernstudium B.Sc. Wirtschaftsinformatik',
    type: 'distance_degree',
    provider: 'Fernhochschule Meridian',
    icon: 'education.distance',
    description:
      'Berufsbegleitender Bachelor über 30 Studienblöcke. Zwölf Monatsraten, viel Zeit - dafür der Schlüssel zu den analytischen Berufen.',
    requirements: {
      minAge: 18,
      skills: { education: 3, technology: 2 },
      qualifications: [],
      minShiftsExperience: 20,
    },
    totalCost: 4800,
    payment: 'instalments',
    instalments: 6,
    minDurationDays: 180,
    unitsRequired: 30,
    unitMinutes: 180,
    unitCooldownMinutes: 720,
    unitEffects: { needs: { energy: -18, stress: 10, mood: -4, hunger: -8 } },
    unitSkillXp: { education: 58, technology: 30 },
    relevantSkills: ['education', 'technology'],
    exam: {
      minUnits: 30,
      skillTargets: { education: 6, technology: 5 },
      difficulty: 0.38,
      retryDays: 7,
    },
    qualification: {
      id: 'qual_bachelor_bis',
      label: 'B.Sc. Wirtschaftsinformatik',
      short: 'B.Sc.',
      tier: 4,
    },
    careerPathIds: ['data_analyst'],
  },
  {
    id: 'edu_master_management',
    name: 'M.A. Management & Führung',
    type: 'degree',
    provider: 'Meridian Graduate School',
    icon: 'education.master',
    description:
      'Der anspruchsvollste Abschluss im Spiel: 36 Blöcke, ein Bachelor als Zugangsvoraussetzung und ein Preis, den man erst verdienen muss.',
    requirements: {
      minAge: 21,
      skills: { education: 5, social: 4 },
      qualifications: ['qual_bachelor_bis'],
      minShiftsExperience: 60,
    },
    totalCost: 7200,
    payment: 'instalments',
    instalments: 8,
    minDurationDays: 240,
    unitsRequired: 36,
    unitMinutes: 210,
    unitCooldownMinutes: 720,
    unitEffects: { needs: { energy: -20, stress: 12, mood: -4, hunger: -9 } },
    unitSkillXp: { education: 64, social: 26 },
    relevantSkills: ['education', 'social'],
    exam: {
      minUnits: 36,
      skillTargets: { education: 7, social: 6 },
      difficulty: 0.42,
      retryDays: 10,
    },
    qualification: {
      id: 'qual_master_management',
      label: 'M.A. Management & Führung',
      short: 'M.A.',
      tier: 5,
    },
    careerPathIds: ['department_head'],
  },
]);

/** @type {Record<string, typeof EDUCATION_PROGRAMMES[number]>} */
export const PROGRAMME_BY_ID = Object.freeze(
  Object.fromEntries(EDUCATION_PROGRAMMES.map((programme) => [programme.id, programme])),
);

/** Every qualification that can be earned, keyed by its id. */
export const QUALIFICATION_BY_ID = Object.freeze(
  Object.fromEntries(
    EDUCATION_PROGRAMMES.map((programme) => [
      programme.qualification.id,
      { ...programme.qualification, programmeId: programme.id, icon: programme.icon },
    ]),
  ),
);

/** @param {string} id */
export function getProgramme(id) {
  return PROGRAMME_BY_ID[id];
}

/** @param {string} id */
export function getQualification(id) {
  return QUALIFICATION_BY_ID[id];
}

/**
 * Human readable label of a qualification id, with a safe fallback so an
 * unknown id from a modified save never renders as `undefined`.
 * @param {string} id
 */
export function qualificationLabel(id) {
  return QUALIFICATION_BY_ID[id]?.label ?? id;
}

/**
 * Cost of a single learning unit for a programme (only for `perUnit` payment).
 * @param {typeof EDUCATION_PROGRAMMES[number]} programme
 */
export function unitFee(programme) {
  if (!programme || programme.payment !== 'perUnit') return 0;
  return Math.round((programme.totalCost / programme.unitsRequired) * 100) / 100;
}

/**
 * Amount of a single monthly instalment (only for `instalments` payment).
 * @param {typeof EDUCATION_PROGRAMMES[number]} programme
 */
export function instalmentFee(programme) {
  if (!programme || programme.payment !== 'instalments') return 0;
  return Math.round((programme.totalCost / (programme.instalments || 1)) * 100) / 100;
}

/**
 * Total in-game minutes a programme requires (units + exam).
 * @param {typeof EDUCATION_PROGRAMMES[number]} programme
 */
export function programmeMinutes(programme) {
  if (!programme) return 0;
  return programme.unitsRequired * programme.unitMinutes;
}
