/**
 * Job catalogue.
 *
 * All employers are fictional and exist only inside the game world.
 * Wages are *net* hourly wages in euro - the simulation deliberately skips
 * taxes and social security to keep the finance model readable.
 *
 * `schedule.days` uses 0 = Monday … 6 = Sunday.
 * `titles[level - 1]` is the job title at that career level.
 *
 * Fields added in v0.2.0
 * ----------------------
 * requirements.qualifications  ids from `src/data/education.js` that must be held
 * employmentModels             which working-time models the employer offers
 * probation                    { shifts, minPerformance, minReliability, maxMissedShifts }
 * interview                    true => the application ends in a real interview
 *                              with decisions instead of a single dice roll
 */
import { PART_TIME_HOUR_FACTOR, PART_TIME_MIN_HOURS } from '../config/balance.js';

export const JOBS = Object.freeze([
  {
    id: 'bike_courier',
    title: 'Fahrradkurier:in',
    employerId: 'velocity',
    employerName: 'Velocity Kurier',
    icon: 'jobs.courier',
    category: 'Einstieg',
    description:
      'Pakete und Essen quer durch die Stadt. Körperlich fordernd, dafür ohne Vorkenntnisse - der klassische erste Job.',
    baseHourlyWage: 12.2,
    schedule: { days: [0, 1, 2, 3, 4], startHour: 16, hours: 5 },
    requirements: { skills: {}, qualifications: [], minShiftsExperience: 0, minAge: 18 },
    stressFactor: 0.85,
    trainsSkills: ['fitness'],
    applicationDifficulty: 0.4,
    employmentModels: ['fulltime', 'parttime'],
    probation: null,
    interview: false,
    titles: ['Fahrradkurier:in', 'Erfahrene:r Kurier:in', 'Tourenverantwortliche:r', 'Schichtleitung Kurier', 'Regionalkoordination'],
    perks: ['Kein Abschluss nötig', 'Trainiert Fitness'],
  },
  {
    id: 'cashier',
    title: 'Kassierer:in',
    employerId: 'nordmarkt',
    employerName: 'NordMarkt',
    icon: 'jobs.cashier',
    category: 'Einstieg',
    description:
      'Kasse, Regale, Kundschaft. Geregelte Zeiten, überschaubarer Stress und ein solides Sprungbrett in den Einzelhandel.',
    baseHourlyWage: 12.8,
    schedule: { days: [0, 1, 2, 3, 4], startHour: 9, hours: 6 },
    requirements: { skills: {}, qualifications: [], minShiftsExperience: 0, minAge: 18 },
    stressFactor: 1.0,
    trainsSkills: ['social'],
    applicationDifficulty: 0.5,
    employmentModels: ['fulltime', 'parttime'],
    probation: null,
    interview: false,
    titles: ['Kassierer:in', 'Kassenkraft mit Verantwortung', 'Teamkoordination Kasse', 'Stellvertretende Marktleitung', 'Marktleitung'],
    perks: ['Feste Arbeitszeiten', 'Trainiert Sozialkompetenz'],
  },
  {
    id: 'warehouse',
    title: 'Lagerarbeiter:in',
    employerId: 'zentralwerk',
    employerName: 'Zentralwerk Logistik',
    icon: 'jobs.warehouse',
    category: 'Einstieg',
    description:
      'Kommissionieren, scannen, verladen. Vier lange Schichten pro Woche - dafür bleibt ein zusätzlicher freier Tag.',
    baseHourlyWage: 13.4,
    schedule: { days: [0, 1, 2, 3], startHour: 6, hours: 8 },
    requirements: { skills: { fitness: 1 }, qualifications: [], minShiftsExperience: 0, minAge: 18 },
    stressFactor: 1.1,
    trainsSkills: ['fitness'],
    applicationDifficulty: 0.5,
    employmentModels: ['fulltime'],
    probation: null,
    interview: false,
    titles: ['Lagerarbeiter:in', 'Fachkraft Lagerlogistik', 'Vorarbeiter:in', 'Schichtleitung Logistik', 'Lagerleitung'],
    perks: ['3 freie Tage pro Woche', 'Trainiert Fitness'],
  },
  {
    id: 'sales_associate',
    title: 'Verkäufer:in',
    employerId: 'fadenwerk',
    employerName: 'Fadenwerk Mode',
    icon: 'jobs.sales',
    category: 'Handel',
    description:
      'Beratung im Modehandel. Wer gut mit Menschen kann, verkauft mehr - und steigt schneller auf.',
    baseHourlyWage: 13.1,
    schedule: { days: [1, 2, 3, 4, 5], startHour: 10, hours: 7 },
    requirements: { skills: { social: 2 }, qualifications: [], minShiftsExperience: 0, minAge: 18 },
    stressFactor: 0.95,
    trainsSkills: ['social', 'creativity'],
    applicationDifficulty: 0.55,
    employmentModels: ['fulltime', 'parttime'],
    probation: null,
    interview: false,
    titles: ['Verkäufer:in', 'Fachverkäufer:in', 'Erstkraft', 'Stellvertretende Filialleitung', 'Filialleitung'],
    perks: ['Montag frei', 'Trainiert Sozial & Kreativität'],
  },
  {
    id: 'office_clerk',
    title: 'Büroangestellte:r',
    employerId: 'kontor',
    employerName: 'Kontor & Partner',
    icon: 'jobs.office',
    category: 'Büro',
    description:
      'Verwaltung, Korrespondenz, Abrechnungen. Planbare 40 Stunden mit gutem Aufstiegspotenzial.',
    baseHourlyWage: 15.9,
    schedule: { days: [0, 1, 2, 3, 4], startHour: 8, hours: 8 },
    requirements: { skills: { education: 3 }, qualifications: [], minShiftsExperience: 15, minAge: 18 },
    stressFactor: 1.0,
    trainsSkills: ['education', 'technology'],
    applicationDifficulty: 0.7,
    employmentModels: ['fulltime', 'parttime'],
    probation: null,
    interview: false,
    titles: ['Sachbearbeiter:in', 'Sachbearbeiter:in Senior', 'Teamleitung Verwaltung', 'Abteilungsleitung', 'Prokurist:in'],
    perks: ['Wochenende frei', 'Trainiert Bildung & Technik'],
  },
  {
    id: 'graphic_designer',
    title: 'Grafikdesigner:in',
    employerId: 'halbmond',
    employerName: 'Studio Halbmond',
    icon: 'jobs.designer',
    category: 'Kreativ',
    description:
      'Layouts, Kampagnen, Markenauftritte. Kreativer Job mit angenehmen Zeiten und hohem Anspruch.',
    baseHourlyWage: 18.2,
    schedule: { days: [0, 1, 2, 3, 4], startHour: 10, hours: 7 },
    requirements: {
      skills: { creativity: 4, technology: 2 },
      qualifications: [],
      minShiftsExperience: 20,
      minAge: 18,
    },
    stressFactor: 1.05,
    trainsSkills: ['creativity', 'technology'],
    applicationDifficulty: 0.78,
    employmentModels: ['fulltime', 'parttime'],
    probation: null,
    interview: false,
    titles: ['Junior Designer:in', 'Designer:in', 'Senior Designer:in', 'Art Direction', 'Creative Direction'],
    perks: ['Später Arbeitsbeginn', 'Trainiert Kreativität & Technik'],
  },
  {
    id: 'nurse',
    title: 'Krankenpfleger:in',
    employerId: 'nordlicht',
    employerName: 'Klinikum Nordlicht',
    icon: 'jobs.nurse',
    category: 'Gesundheit',
    description:
      'Verantwortungsvoll, sinnstiftend und fordernd. Der Stresspegel ist hoch, die Bezahlung ebenfalls.',
    baseHourlyWage: 19.4,
    schedule: { days: [0, 1, 2, 3, 4], startHour: 7, hours: 8 },
    requirements: {
      skills: { education: 4, social: 3 },
      qualifications: [],
      minShiftsExperience: 25,
      minAge: 18,
    },
    stressFactor: 1.45,
    trainsSkills: ['education', 'social'],
    applicationDifficulty: 0.8,
    employmentModels: ['fulltime', 'parttime'],
    probation: null,
    interview: false,
    titles: ['Pflegekraft', 'Fachpflegekraft', 'Stationsleitung', 'Pflegedienstleitung', 'Leitung Pflegemanagement'],
    perks: ['Sehr gutes Gehalt', 'Hoher Stressfaktor'],
  },
  {
    id: 'software_developer',
    title: 'Softwareentwickler:in',
    employerId: 'helion',
    employerName: 'Helion Systems',
    icon: 'jobs.developer',
    category: 'Technik',
    description:
      'Entwicklung interner Plattformen. Bestbezahlter Beruf im Spiel - verlangt aber deutliche Vorkenntnisse.',
    baseHourlyWage: 23.5,
    schedule: { days: [0, 1, 2, 3, 4], startHour: 9, hours: 8 },
    requirements: {
      skills: { technology: 5, education: 3 },
      qualifications: [],
      minShiftsExperience: 30,
      minAge: 18,
    },
    stressFactor: 1.2,
    trainsSkills: ['technology', 'education'],
    applicationDifficulty: 0.85,
    employmentModels: ['fulltime', 'parttime'],
    probation: null,
    interview: false,
    titles: ['Junior Developer', 'Developer', 'Senior Developer', 'Tech Lead', 'Principal Engineer'],
    perks: ['Bestbezahlter Einstieg ohne Abschluss', 'Trainiert Technik & Bildung'],
  },

  // ------------------------------------------------------------ qualified
  // Every job below requires a formal qualification from src/data/education.js
  // and starts with a probation period after a real job interview.
  {
    id: 'care_assistant',
    title: 'Pflegehilfskraft',
    employerId: 'nordlicht',
    employerName: 'Klinikum Nordlicht',
    icon: 'jobs.care_assistant',
    category: 'Qualifiziert',
    description:
      'Betten, Betreuung, Begleitung auf Station. Der Erste-Hilfe-Schein reicht als Nachweis - körperlich und emotional fordernd, dafür deutlich besser bezahlt als jeder Einstiegsjob.',
    baseHourlyWage: 15.2,
    schedule: { days: [0, 1, 2, 3, 4], startHour: 7, hours: 7 },
    requirements: {
      skills: {},
      qualifications: ['qual_first_aid'],
      minShiftsExperience: 0,
      minAge: 18,
    },
    stressFactor: 1.35,
    trainsSkills: ['social', 'fitness'],
    applicationDifficulty: 0.55,
    employmentModels: ['fulltime', 'parttime'],
    probation: { shifts: 8, minPerformance: 50, minReliability: 55, maxMissedShifts: 2 },
    interview: true,
    titles: [
      'Pflegehilfskraft',
      'Erfahrene Pflegehilfskraft',
      'Springer:in Station',
      'Koordination Hilfskräfte',
      'Leitung Servicepflege',
    ],
    perks: ['Nur ein Abendkurs nötig', 'Teilzeit möglich'],
  },
  {
    id: 'care_specialist',
    title: 'Pflegefachassistent:in',
    employerId: 'nordlicht',
    employerName: 'Klinikum Nordlicht',
    icon: 'jobs.care_specialist',
    category: 'Qualifiziert',
    description:
      'Grundpflege, Dokumentation und Medikamentengabe. Verlangt die abgeschlossene Pflegefachassistenz-Ausbildung und echte Stationserfahrung.',
    baseHourlyWage: 21.5,
    schedule: { days: [0, 1, 2, 3, 4], startHour: 7, hours: 8 },
    requirements: {
      skills: { social: 4 },
      qualifications: ['qual_care_assistant'],
      minShiftsExperience: 40,
      minAge: 18,
    },
    stressFactor: 1.4,
    trainsSkills: ['social', 'education'],
    applicationDifficulty: 0.68,
    employmentModels: ['fulltime', 'parttime'],
    probation: { shifts: 10, minPerformance: 55, minReliability: 58, maxMissedShifts: 2 },
    interview: true,
    titles: [
      'Pflegefachassistent:in',
      'Erfahrene Pflegeassistenz',
      'Praxisanleitung Assistenz',
      'Teamkoordination Station',
      'Leitung Assistenzteam',
    ],
    perks: ['Sicherer Arbeitsplatz', 'Sehr gutes Gehalt in der Pflege'],
  },
  {
    id: 'customer_advisor',
    title: 'Kundenberater:in',
    employerId: 'nordkap',
    employerName: 'Nordkap Bank',
    icon: 'jobs.advisor',
    category: 'Qualifiziert',
    description:
      'Beratung zu Konten, Krediten und Vorsorge. Das Fachzertifikat Kundenberatung ist Pflicht, Sozialkompetenz entscheidet über den Erfolg.',
    baseHourlyWage: 19.2,
    schedule: { days: [0, 1, 2, 3, 4], startHour: 9, hours: 8 },
    requirements: {
      skills: { social: 4 },
      qualifications: ['qual_retail_specialist'],
      minShiftsExperience: 20,
      minAge: 18,
    },
    stressFactor: 1.1,
    trainsSkills: ['social', 'education'],
    applicationDifficulty: 0.66,
    employmentModels: ['fulltime', 'parttime'],
    probation: { shifts: 8, minPerformance: 54, minReliability: 56, maxMissedShifts: 2 },
    interview: true,
    titles: [
      'Kundenberater:in',
      'Senior Kundenberater:in',
      'Teamleitung Beratung',
      'Filialleitung',
      'Regionalleitung',
    ],
    perks: ['Wochenende frei', 'Trainiert Sozial & Bildung'],
  },
  {
    id: 'accountant',
    title: 'Buchhalter:in',
    employerId: 'kontor',
    employerName: 'Kontor & Partner',
    icon: 'jobs.accountant',
    category: 'Qualifiziert',
    description:
      'Debitoren, Kreditoren und Monatsabschlüsse. Ruhiger Bürojob mit gutem Gehalt - setzt die kaufmännische Weiterbildung voraus.',
    baseHourlyWage: 20.4,
    schedule: { days: [0, 1, 2, 3, 4], startHour: 8, hours: 8 },
    requirements: {
      skills: { education: 4 },
      qualifications: ['qual_business_admin'],
      minShiftsExperience: 20,
      minAge: 18,
    },
    stressFactor: 0.95,
    trainsSkills: ['education', 'technology'],
    applicationDifficulty: 0.65,
    employmentModels: ['fulltime', 'parttime'],
    probation: { shifts: 8, minPerformance: 55, minReliability: 58, maxMissedShifts: 2 },
    interview: true,
    titles: [
      'Buchhalter:in',
      'Bilanzbuchhalter:in',
      'Teamleitung Buchhaltung',
      'Leitung Rechnungswesen',
      'Kaufmännische Leitung',
    ],
    perks: ['Wochenende frei', 'Niedriger Stressfaktor'],
  },
  {
    id: 'it_admin',
    title: 'IT-Systemadministrator:in',
    employerId: 'nordpol_it',
    employerName: 'Nordpol IT-Service',
    icon: 'jobs.it_admin',
    category: 'Qualifiziert',
    description:
      'Serverbetrieb, Netzwerke und Rufbereitschaft. Verlangt die technische Weiterbildung und solide Technikkenntnisse.',
    baseHourlyWage: 22.6,
    schedule: { days: [0, 1, 2, 3, 4], startHour: 9, hours: 8 },
    requirements: {
      skills: { technology: 5 },
      qualifications: ['qual_it_specialist'],
      minShiftsExperience: 20,
      minAge: 18,
    },
    stressFactor: 1.15,
    trainsSkills: ['technology', 'education'],
    applicationDifficulty: 0.7,
    employmentModels: ['fulltime', 'parttime'],
    probation: { shifts: 10, minPerformance: 56, minReliability: 60, maxMissedShifts: 2 },
    interview: true,
    titles: [
      'Systemadministrator:in',
      'Senior Administrator:in',
      'Teamleitung IT-Betrieb',
      'Leitung Infrastruktur',
      'Head of IT',
    ],
    perks: ['Hoher Stundenlohn', 'Trainiert Technik & Bildung'],
  },
  {
    id: 'ux_designer',
    title: 'UX Designer:in',
    employerId: 'halbmond',
    employerName: 'Studio Halbmond',
    icon: 'jobs.ux_designer',
    category: 'Qualifiziert',
    description:
      'Nutzerforschung, Prototypen und Designsysteme. Nur mit dem Diplom Mediengestaltung - dafür kreativ und exzellent bezahlt.',
    baseHourlyWage: 24.1,
    schedule: { days: [0, 1, 2, 3, 4], startHour: 10, hours: 7 },
    requirements: {
      skills: { creativity: 5, technology: 3 },
      qualifications: ['qual_media_designer'],
      minShiftsExperience: 20,
      minAge: 18,
    },
    stressFactor: 1.05,
    trainsSkills: ['creativity', 'technology'],
    applicationDifficulty: 0.72,
    employmentModels: ['fulltime', 'parttime'],
    probation: { shifts: 8, minPerformance: 58, minReliability: 55, maxMissedShifts: 2 },
    interview: true,
    titles: [
      'UX Designer:in',
      'Senior UX Designer:in',
      'Lead Designer:in',
      'Head of Design',
      'Design Direction',
    ],
    perks: ['Später Arbeitsbeginn', '35-Stunden-Woche'],
  },
  {
    id: 'data_analyst',
    title: 'Data Analyst:in',
    employerId: 'helion',
    employerName: 'Helion Systems',
    icon: 'jobs.data_analyst',
    category: 'Qualifiziert',
    description:
      'Datenmodelle, Reports und Prognosen. Der Bachelor Wirtschaftsinformatik ist Pflicht - das Gehalt entschädigt dafür.',
    baseHourlyWage: 27.5,
    schedule: { days: [0, 1, 2, 3, 4], startHour: 9, hours: 8 },
    requirements: {
      skills: { technology: 4, education: 5 },
      qualifications: ['qual_bachelor_bis'],
      minShiftsExperience: 40,
      minAge: 18,
    },
    stressFactor: 1.15,
    trainsSkills: ['technology', 'education'],
    applicationDifficulty: 0.78,
    employmentModels: ['fulltime', 'parttime'],
    probation: { shifts: 10, minPerformance: 60, minReliability: 60, maxMissedShifts: 1 },
    interview: true,
    titles: [
      'Data Analyst:in',
      'Senior Analyst:in',
      'Lead Analyst:in',
      'Leitung Business Intelligence',
      'Head of Data',
    ],
    perks: ['Sehr hoher Stundenlohn', 'Setzt einen Bachelor voraus'],
  },
  {
    id: 'department_head',
    title: 'Abteilungsleitung',
    employerId: 'auriga',
    employerName: 'Auriga Group',
    icon: 'jobs.manager',
    category: 'Führung',
    description:
      'Budget, Personal und Strategie einer ganzen Abteilung. Der Master ist Zugangsvoraussetzung, das Gehalt das höchste im Spiel.',
    baseHourlyWage: 34,
    schedule: { days: [0, 1, 2, 3, 4], startHour: 8, hours: 9 },
    requirements: {
      skills: { education: 6, social: 5 },
      qualifications: ['qual_master_management'],
      minShiftsExperience: 90,
      minAge: 21,
    },
    stressFactor: 1.5,
    trainsSkills: ['social', 'education'],
    applicationDifficulty: 0.85,
    employmentModels: ['fulltime'],
    probation: { shifts: 12, minPerformance: 62, minReliability: 65, maxMissedShifts: 1 },
    interview: true,
    titles: [
      'Abteilungsleitung',
      'Senior Abteilungsleitung',
      'Bereichsleitung',
      'Geschäftsbereichsleitung',
      'Geschäftsführung',
    ],
    perks: ['Höchstes Gehalt im Spiel', 'Sehr hoher Stressfaktor'],
  },
]);

/** @type {Record<string, typeof JOBS[number]>} */
export const JOB_BY_ID = Object.freeze(Object.fromEntries(JOBS.map((job) => [job.id, job])));

/** @param {string} id */
export function getJob(id) {
  return JOB_BY_ID[id];
}

/**
 * Hours of a single shift under a working-time model.
 * @param {typeof JOBS[number]} job
 * @param {string} [model] 'fulltime' | 'parttime'
 */
export function shiftHours(job, model = 'fulltime') {
  const full = job?.schedule.hours ?? 0;
  if (model !== 'parttime') return full;
  return Math.max(PART_TIME_MIN_HOURS, Math.round(full * PART_TIME_HOUR_FACTOR));
}

/**
 * Weekly scheduled hours of a job under a working-time model.
 * @param {typeof JOBS[number]} job
 * @param {string} [model]
 */
export function weeklyHours(job, model = 'fulltime') {
  if (!job) return 0;
  return job.schedule.days.length * shiftHours(job, model);
}

/**
 * Does the employer offer this working-time model?
 * @param {typeof JOBS[number]} job
 * @param {string} model
 */
export function supportsModel(job, model) {
  const models = job?.employmentModels ?? ['fulltime'];
  return models.includes(model);
}
