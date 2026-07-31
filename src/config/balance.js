/**
 * Central balancing constants.
 *
 * Every number that tunes gameplay lives here or in a `src/data/*.js` content
 * file. Systems must never inline a magic number - import it from this module
 * so that balancing can be reasoned about in one place (see docs/BALANCING.md).
 */

/** Simulation granularity: the smallest slice of time the simulation applies. */
export const TICK_MINUTES = 10;

export const MINUTES_PER_HOUR = 60;
export const HOURS_PER_DAY = 24;
export const MINUTES_PER_DAY = MINUTES_PER_HOUR * HOURS_PER_DAY;
export const DAYS_PER_WEEK = 7;

/** Fixed 12 month calendar. February is always 28 days - no leap years (see DECISIONS.md). */
export const MONTH_LENGTHS = Object.freeze([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
export const DAYS_PER_YEAR = MONTH_LENGTHS.reduce((sum, days) => sum + days, 0);

export const MONTH_NAMES = Object.freeze([
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
]);

export const WEEKDAY_NAMES = Object.freeze([
  'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag',
]);
export const WEEKDAY_SHORT = Object.freeze(['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']);

/** Game start: 1st of March, weekday index 0 (Monday). */
export const CALENDAR_START = Object.freeze({
  year: 2031,
  monthIndex: 2,
  day: 1,
  hour: 7,
  minute: 0,
});

/**
 * Real-time speed presets.
 * `gameMinutesPerSecond` is how much in-game time elapses per real second while
 * the clock runs freely (i.e. the player is not executing a timed action).
 */
export const TIME_SPEEDS = Object.freeze([
  { id: 'paused', label: 'Pause', gameMinutesPerSecond: 0 },
  { id: 'normal', label: '1x', gameMinutesPerSecond: 6 },
  { id: 'fast', label: '2x', gameMinutesPerSecond: 15 },
  { id: 'ultra', label: '4x', gameMinutesPerSecond: 40 },
]);
export const DEFAULT_SPEED_ID = 'normal';

/** Real milliseconds between clock updates while running. */
export const CLOCK_INTERVAL_MS = 250;

// ---------------------------------------------------------------------------
// Needs
// ---------------------------------------------------------------------------

export const NEED_MIN = 0;
export const NEED_MAX = 100;

/**
 * Base decay per in-game hour while awake. Positive numbers *reduce* the need
 * value (need values are "satisfaction": 100 = perfectly satisfied).
 * `stress` is inverted: it is a burden, so it *grows* passively by a small amount.
 */
export const NEED_DECAY_PER_HOUR = Object.freeze({
  hunger: 3.1,
  energy: 3.4,
  hygiene: 2.0,
  social: 1.1,
  mood: 0.8,
  health: 0.0,
  stress: -0.35, // negative decay => stress slowly recovers when nothing happens
});

/** Multiplier applied to decay while the player sleeps. */
export const SLEEP_DECAY_MULTIPLIER = Object.freeze({
  hunger: 0.45,
  energy: 0,
  hygiene: 0.35,
  social: 0.4,
  mood: 0,
  health: 0,
  stress: 1,
});

/** Energy regained per hour of sleep, before comfort/quality modifiers. */
export const SLEEP_ENERGY_PER_HOUR = 14.5;
/** Stress removed per hour of sleep. */
export const SLEEP_STRESS_PER_HOUR = 3.2;

/** Below this value a need is "critical" and produces warnings + penalties. */
export const NEED_CRITICAL_THRESHOLD = 20;
/** Below this value a need is "low" and produces a soft warning. */
export const NEED_LOW_THRESHOLD = 35;
/** Stress above this value counts as critical (stress is inverted). */
export const STRESS_CRITICAL_THRESHOLD = 80;
export const STRESS_HIGH_THRESHOLD = 65;

/**
 * Cross-need interactions applied once per in-game hour.
 * Each entry: when `source` need is beyond `threshold`, `target` changes by `amount`.
 */
export const NEED_INTERACTIONS = Object.freeze([
  { source: 'hunger', below: 25, target: 'mood', amount: -2.2, reason: 'Starker Hunger' },
  { source: 'hunger', below: 10, target: 'health', amount: -0.9, reason: 'Unterernährung' },
  { source: 'hygiene', below: 25, target: 'mood', amount: -1.4, reason: 'Schlechte Hygiene' },
  { source: 'hygiene', below: 15, target: 'health', amount: -0.4, reason: 'Schlechte Hygiene' },
  { source: 'energy', below: 20, target: 'mood', amount: -1.6, reason: 'Erschöpfung' },
  { source: 'energy', below: 20, target: 'stress', amount: 1.4, reason: 'Erschöpfung' },
  { source: 'social', below: 25, target: 'mood', amount: -1.5, reason: 'Einsamkeit' },
  { source: 'health', below: 40, target: 'energy', amount: -1.2, reason: 'Angeschlagene Gesundheit' },
]);

/** Stress above STRESS_HIGH_THRESHOLD damages health by this much per hour. */
export const STRESS_HEALTH_DAMAGE_PER_HOUR = 0.55;
/** Mood recovers towards this baseline when nothing else influences it. */
export const MOOD_BASELINE_PULL_PER_HOUR = 0.35;

/** Health drift per hour derived from fitness and nutrition scores (both 0-100). */
export const HEALTH_REGEN_PER_HOUR = 0.32;
export const FITNESS_DECAY_PER_DAY = 0.55;
export const NUTRITION_DECAY_PER_DAY = 1.1;
export const NUTRITION_START = 60;
export const FITNESS_START = 45;

/** If a need hits zero the player collapses: forced sleep + health penalty. */
export const COLLAPSE_HEALTH_PENALTY = 6;
export const COLLAPSE_SLEEP_HOURS = 7;

// ---------------------------------------------------------------------------
// Player / progression
// ---------------------------------------------------------------------------

export const START_AGE = 18;
export const MAX_AGE = 90;
export const DEFAULT_START_MONEY = 850;
export const START_MONEY_MIN = 250;
export const START_MONEY_MAX = 2500;

/** Age brackets that modify base stats. `from` is inclusive. */
export const AGE_MODIFIERS = Object.freeze([
  { from: 18, energyFactor: 1.0, healthDriftPerYear: 0.0, fitnessCeiling: 100 },
  { from: 30, energyFactor: 0.97, healthDriftPerYear: -0.4, fitnessCeiling: 98 },
  { from: 40, energyFactor: 0.93, healthDriftPerYear: -0.9, fitnessCeiling: 94 },
  { from: 50, energyFactor: 0.88, healthDriftPerYear: -1.6, fitnessCeiling: 88 },
  { from: 60, energyFactor: 0.8, healthDriftPerYear: -2.4, fitnessCeiling: 80 },
  { from: 70, energyFactor: 0.7, healthDriftPerYear: -3.4, fitnessCeiling: 70 },
  { from: 80, energyFactor: 0.58, healthDriftPerYear: -4.8, fitnessCeiling: 60 },
]);

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------

export const SKILL_MAX_LEVEL = 10;
/** XP required to advance *from* level n to n+1: BASE * GROWTH^(n-1). */
export const SKILL_XP_BASE = 100;
export const SKILL_XP_GROWTH = 1.45;

// ---------------------------------------------------------------------------
// Career
// ---------------------------------------------------------------------------

/** Wages are paid out every Monday morning for the previous week. */
export const PAYDAY_WEEKDAY = 0; // 0 = Monday
export const PAYDAY_HOUR = 8;

/** Performance score bounds and drift. */
export const PERFORMANCE_MIN = 0;
export const PERFORMANCE_MAX = 100;
export const PERFORMANCE_START = 60;
/** Performance moves towards the score of the last shift by this factor. */
export const PERFORMANCE_SMOOTHING = 0.28;
/** Reliability lost for every missed shift, regained per completed shift. */
export const RELIABILITY_START = 75;
export const RELIABILITY_PENALTY_MISSED_SHIFT = 12;
export const RELIABILITY_GAIN_PER_SHIFT = 2.2;
/** Below this reliability the employer starts issuing warnings, then fires. */
export const RELIABILITY_WARNING_THRESHOLD = 45;
export const RELIABILITY_FIRE_THRESHOLD = 22;
export const PERFORMANCE_FIRE_THRESHOLD = 20;
export const MAX_WARNINGS_BEFORE_FIRING = 3;

/** Promotion requires this much accumulated performance-weighted experience. */
export const PROMOTION_SHIFTS_REQUIRED = 22;
export const PROMOTION_MIN_PERFORMANCE = 68;
export const PROMOTION_SALARY_FACTOR = 1.16;
export const PROMOTION_MAX_LEVELS = 4;

/** Shift outcome weights (sum used for the performance score of one shift). */
export const SHIFT_SCORE_WEIGHTS = Object.freeze({
  energy: 0.34,
  stress: 0.22,
  health: 0.12,
  skills: 0.32,
});

/** Application success is clamped into this window so nothing is ever certain. */
export const APPLICATION_MIN_CHANCE = 0.05;
export const APPLICATION_MAX_CHANCE = 0.94;
/** Cooldown in days before you may re-apply to the same job. */
export const APPLICATION_COOLDOWN_DAYS = 3;
/** Days until an application is answered. */
export const APPLICATION_RESPONSE_DAYS = 1;

/** Work drains needs per worked hour. */
export const WORK_COST_PER_HOUR = Object.freeze({
  energy: 2.6,
  hunger: 1.6,
  hygiene: 1.8,
  social: -0.9, // work provides a little social contact => need improves
});
/** Additional stress per hour = base * job.stressFactor. */
export const WORK_STRESS_PER_HOUR = 3.1;
/** Skill XP granted per worked hour for each skill the job trains. */
export const WORK_SKILL_XP_PER_HOUR = 7;

// ---------------------------------------------------------------------------
// Employment models (v0.2.0)
// ---------------------------------------------------------------------------

/** Identifiers of the two working-time models. */
export const EMPLOYMENT_MODELS = Object.freeze([
  {
    id: 'fulltime',
    label: 'Vollzeit',
    description: 'Volle Schichtlänge, volles Einkommen, hohe Belastung.',
  },
  {
    id: 'parttime',
    label: 'Teilzeit',
    description: 'Kürzere Schichten, deutlich weniger Einkommen, mehr Zeit zum Lernen.',
  },
]);
export const DEFAULT_EMPLOYMENT_MODEL = 'fulltime';

/** Part time shortens a shift to this share of the full-time hours (min 3 h). */
export const PART_TIME_HOUR_FACTOR = 0.6;
export const PART_TIME_MIN_HOURS = 3;
/** Part time is calmer: the job's stress factor is multiplied by this. */
export const PART_TIME_STRESS_FACTOR = 0.78;
/** A part time shift counts less towards the next promotion. */
export const PART_TIME_PROMOTION_FACTOR = 0.6;
/** Days that must pass before the working-time model may be changed again. */
export const EMPLOYMENT_MODEL_COOLDOWN_DAYS = 14;

// ---------------------------------------------------------------------------
// Probation (v0.2.0)
// ---------------------------------------------------------------------------

/** Default probation contract used when a job does not define its own. */
export const PROBATION_DEFAULT = Object.freeze({
  shifts: 8,
  minPerformance: 52,
  minReliability: 55,
  maxMissedShifts: 2,
});
/** Borderline results extend the probation by this many shifts (once). */
export const PROBATION_EXTENSION_SHIFTS = 5;
/** How far below the target a result may be and still only extend probation. */
export const PROBATION_EXTENSION_TOLERANCE = 12;

// ---------------------------------------------------------------------------
// Work references / Arbeitszeugnisse (v0.2.0)
// ---------------------------------------------------------------------------

/** A reference is only issued after this many shifts at the employer. */
export const REFERENCE_MIN_SHIFTS = 8;
/** Rating ceiling when the employment ended with a dismissal. */
export const REFERENCE_DISMISSAL_CEILING = 45;
/** Reference grades, highest `min` first match wins. */
export const REFERENCE_GRADES = Object.freeze([
  { min: 88, grade: 1, label: 'Sehr gut' },
  { min: 72, grade: 2, label: 'Gut' },
  { min: 55, grade: 3, label: 'Befriedigend' },
  { min: 38, grade: 4, label: 'Ausreichend' },
  { min: 0, grade: 5, label: 'Mangelhaft' },
]);
/** Maximum application bonus a top reference can contribute. */
export const REFERENCE_MAX_BONUS = 0.12;

// ---------------------------------------------------------------------------
// Job interviews (v0.2.0)
// ---------------------------------------------------------------------------

/** Interview score bounds. 50 is a neutral, unremarkable interview. */
export const INTERVIEW_SCORE_MIN = 0;
export const INTERVIEW_SCORE_MAX = 100;
export const INTERVIEW_SCORE_START = 20;
/** Score contributions of the candidate's profile. */
export const INTERVIEW_WEIGHTS = Object.freeze({
  qualification: 16,
  skills: 18,
  experience: 12,
  reference: 12,
  reliability: 8,
  mood: 6,
  stress: 6,
});
/** Final acceptance chance = clamp(score / 100, min, max). */
export const INTERVIEW_MIN_CHANCE = 0.05;
export const INTERVIEW_MAX_CHANCE = 0.95;
/** Minutes the interview itself consumes. */
export const INTERVIEW_MINUTES = 90;

// ---------------------------------------------------------------------------
// Education (v0.2.0)
// ---------------------------------------------------------------------------

/** Minutes spent on enrolling (paperwork, first appointment). */
export const EDUCATION_ENROLMENT_MINUTES = 30;
/** Minutes an exam takes. */
export const EDUCATION_EXAM_MINUTES = 90;
/** Minimum energy required to start a learning unit. */
export const EDUCATION_MIN_ENERGY = 15;
/** Minimum energy required to sit an exam. */
export const EDUCATION_EXAM_MIN_ENERGY = 22;

/** Learning units may be repeated after this cooldown unless the programme overrides it. */
export const EDUCATION_DEFAULT_UNIT_COOLDOWN_MINUTES = 240;
/** Days that must pass before a failed exam may be repeated. */
export const EDUCATION_EXAM_RETRY_DAYS = 2;
/** Share of the total cost charged again for every exam retry. */
export const EDUCATION_EXAM_RETRY_FEE_RATE = 0.08;
/** Days before a dropped programme can be started again. */
export const EDUCATION_DROP_COOLDOWN_DAYS = 7;
/** Share of already paid fees refunded when dropping out. */
export const EDUCATION_DROP_REFUND_RATE = 0.15;

/** Exam scoring weights - all components are visible to the player. */
export const EXAM_WEIGHTS = Object.freeze({
  progress: 40,
  skills: 26,
  mood: 10,
  energy: 10,
  stress: 10,
  attempts: 4,
});
/** Bonus points per previous attempt at the same exam (capped by the weight). */
export const EXAM_ATTEMPT_BONUS = 4;
/** Exam chance is clamped into this window - nothing is ever certain. */
export const EXAM_MIN_CHANCE = 0.04;
export const EXAM_MAX_CHANCE = 0.96;
/** Perfect preparation always pays off: at or above this score the exam is passed. */
export const EXAM_AUTO_PASS_SCORE = 94;
/** Below this score the exam is failed without a roll. */
export const EXAM_AUTO_FAIL_SCORE = 22;
/** The programme difficulty is subtracted from the chance with this factor. */
export const EXAM_DIFFICULTY_WEIGHT = 0.6;
/** Grade boundaries evaluated against the exam score (0-100). */
export const EXAM_GRADES = Object.freeze([
  { min: 88, grade: 1, label: 'Sehr gut' },
  { min: 74, grade: 2, label: 'Gut' },
  { min: 60, grade: 3, label: 'Befriedigend' },
  { min: 0, grade: 4, label: 'Ausreichend' },
]);

/**
 * How well studying fits the current working-time model.
 * `xp` multiplies the skill XP of a unit, `stress` multiplies its stress cost.
 */
export const EDUCATION_WORKLOAD = Object.freeze({
  unemployed: { xp: 1.15, stress: 0.85, label: 'Ohne Job' },
  parttime: { xp: 1.0, stress: 1.0, label: 'Teilzeit' },
  fulltime: { xp: 0.78, stress: 1.45, label: 'Vollzeit' },
});

// ---------------------------------------------------------------------------
// Finance
// ---------------------------------------------------------------------------

export const CURRENCY = '€';
export const CURRENCY_LOCALE = 'de-DE';

/** Rent, utilities and subscriptions are charged on this day of the month. */
export const BILLING_DAY = 1;
export const BILLING_HOUR = 9;

/** Moving in costs `deposit = rent * factor` and is refunded at 70% on move-out. */
export const DEPOSIT_RENT_FACTOR = 2;
export const DEPOSIT_REFUND_RATE = 0.7;

/** Overdraft: balance may go negative down to this limit, with daily interest. */
export const OVERDRAFT_LIMIT = -1500;
export const OVERDRAFT_DAILY_INTEREST = 0.0006; // ~ 0.06 % per day
/** Unpaid bills become debt and add a fee. */
export const LATE_PAYMENT_FEE = 25;

export const TRANSACTION_LOG_LIMIT = 400;

// ---------------------------------------------------------------------------
// Housing
// ---------------------------------------------------------------------------

/** Comfort of the home scales sleep quality between these factors. */
export const SLEEP_QUALITY_MIN_FACTOR = 0.72;
export const SLEEP_QUALITY_MAX_FACTOR = 1.22;
/** Mood granted per day by living in a comfortable home (scaled by comfort). */
export const HOUSING_DAILY_MOOD = 2.4;

// ---------------------------------------------------------------------------
// Relationships
// ---------------------------------------------------------------------------

export const RELATIONSHIP_MIN = 0;
export const RELATIONSHIP_MAX = 100;
/** Friendship decays if you do not stay in touch. */
export const RELATIONSHIP_DECAY_PER_DAY = 0.85;
/** No decay for this many days after the last interaction. */
export const RELATIONSHIP_GRACE_DAYS = 2;

export const RELATIONSHIP_STAGES = Object.freeze([
  { id: 'acquaintance', label: 'Bekanntschaft', min: 0 },
  { id: 'casual', label: 'Lockerer Kontakt', min: 25 },
  { id: 'friend', label: 'Freund:in', min: 50 },
  { id: 'goodFriend', label: 'Gute:r Freund:in', min: 72 },
  { id: 'bestFriend', label: 'Beste:r Freund:in', min: 90 },
]);

/** Meeting new people: chance and cost of the "Leute kennenlernen" action. */
export const SOCIALISING_MEET_CHANCE = 0.62;

// ---------------------------------------------------------------------------
// Random events
// ---------------------------------------------------------------------------

/** Probability that the event system rolls for an event on each new day. */
export const EVENT_DAILY_ROLL_CHANCE = 0.55;
/** Minimum in-game days between two random events. */
export const EVENT_MIN_DAYS_BETWEEN = 1;
/** Default cooldown in days before the same event may fire again. */
export const EVENT_DEFAULT_COOLDOWN_DAYS = 14;

// ---------------------------------------------------------------------------
// Shops / items
// ---------------------------------------------------------------------------

/** Buying food adds this much nutrition weight per quality point. */
export const NUTRITION_WEIGHT = 0.32;
export const SHOP_RESTOCK_DAYS = 3;

// ---------------------------------------------------------------------------
// Save system
// ---------------------------------------------------------------------------

export const AUTOSAVE_INTERVAL_MINUTES = 6 * MINUTES_PER_HOUR;
export const AUTOSAVE_ON_DAY_CHANGE = true;

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export const NOTIFICATION_LOG_LIMIT = 120;
export const TOAST_DURATION_MS = 4200;
export const TOAST_MAX_VISIBLE = 4;
/** Same warning is not repeated within this many in-game hours. */
export const NEED_WARNING_COOLDOWN_HOURS = 6;
