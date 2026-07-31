/**
 * The single source of truth for a running game.
 *
 * Ownership rule (enforced by convention, documented in CLAUDE.md):
 * every top level slice has exactly one owning system that is allowed to
 * mutate it. Everything else reads. UI never writes.
 *
 *   player / needs / body -> PlayerSystem, NeedsSystem
 *   time                  -> TimeSystem
 *   finance               -> FinanceSystem
 *   career                -> CareerSystem
 *   housing               -> HousingSystem
 *   inventory             -> InventorySystem
 *   skills                -> SkillSystem
 *   education             -> EducationSystem
 *   relationships         -> RelationshipSystem
 *   events                -> EventSystem
 *   actions               -> ActionSystem
 *   notifications         -> NotificationSystem
 *   statistics            -> StatisticsSystem
 *   goals                 -> GoalSystem
 *   world                 -> WorldSystem / ShopSystem
 *   settings              -> SettingsService
 */
import { SAVE_VERSION, GAME_VERSION } from '../config/version.js';
import { DEFAULT_SETTINGS } from '../config/gameConfig.js';
import {
  CALENDAR_START,
  DEFAULT_EMPLOYMENT_MODEL,
  DEFAULT_SPEED_ID,
  MINUTES_PER_HOUR,
  FITNESS_START,
  NUTRITION_START,
  PERFORMANCE_START,
  RELIABILITY_START,
  START_AGE,
  DEFAULT_START_MONEY,
} from '../config/balance.js';
import { RNG } from '../utils/rng.js';

/** Ordered list of every need id. Also the render order in the UI. */
export const NEED_IDS = Object.freeze([
  'hunger',
  'energy',
  'hygiene',
  'mood',
  'health',
  'stress',
  'social',
]);

/**
 * Build the state of a brand new game (before character creation fills it in).
 * @returns {object}
 */
export function createInitialState() {
  const seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
  const startMinutes =
    CALENDAR_START.hour * MINUTES_PER_HOUR + CALENDAR_START.minute;

  return {
    meta: {
      saveVersion: SAVE_VERSION,
      gameVersion: GAME_VERSION,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      playtimeMs: 0,
      saveSlotName: 'Automatisch',
    },

    rng: new RNG(seed).toJSON(),

    player: {
      firstName: '',
      lastName: '',
      gender: 'diverse',
      age: START_AGE,
      /** Absolute in-game day index on which the next birthday occurs. */
      nextBirthdayDay: 0,
      alive: true,
      appearance: null,
      personality: { discipline: 50, charisma: 50, intellect: 50, resilience: 50 },
      background: null,
      traits: [],
    },

    time: {
      /** Absolute minutes elapsed since the calendar start. */
      totalMinutes: startMinutes,
      speedId: DEFAULT_SPEED_ID,
      running: false,
      isSleeping: false,
      /** Minutes consumed by the currently executing action, for the progress UI. */
      busyUntilMinutes: 0,
    },

    needs: {
      hunger: 78,
      energy: 82,
      hygiene: 85,
      mood: 70,
      health: 88,
      stress: 18,
      social: 65,
    },

    body: {
      fitness: FITNESS_START,
      nutrition: NUTRITION_START,
    },

    finance: {
      balance: DEFAULT_START_MONEY,
      transactions: [],
      /** Rolling per-month aggregation keyed by `${year}-${monthIndex}`. */
      monthlyHistory: [],
      currentMonth: { income: 0, expenses: 0, key: '' },
      lateFeesOwed: 0,
      lifetimeIncome: 0,
      lifetimeExpenses: 0,
    },

    career: {
      jobId: null,
      level: 1,
      hourlyWage: 0,
      performance: PERFORMANCE_START,
      reliability: RELIABILITY_START,
      warnings: 0,
      shiftsAtLevel: 0,
      shiftsTotal: 0,
      /** Shifts worked at the *current* employer (drives probation and references). */
      shiftsAtJob: 0,
      missedShiftsAtJob: 0,
      hoursWorkedTotal: 0,
      hoursThisWeek: 0,
      pendingWages: 0,
      lastWorkedDay: -1,
      startedOnDay: -1,
      /** 'fulltime' | 'parttime' - see EMPLOYMENT_MODELS in config/balance.js */
      employmentModel: DEFAULT_EMPLOYMENT_MODEL,
      /** Absolute day the working-time model was last changed. */
      modelChangedDay: -99,
      /**
       * Probation of the running employment, or null when there is none left.
       * @type {{requiredShifts:number, shiftsDone:number, startedDay:number,
       *         minPerformance:number, minReliability:number,
       *         maxMissedShifts:number, extended:boolean}|null}
       */
      probation: null,
      /** @type {Array<{jobId:string,level:number,startedDay:number,endedDay:number,reason:string}>} */
      history: [],
      /**
       * Work references (Arbeitszeugnisse). Persist for the whole life.
       * @type {Array<{id:string, jobId:string, jobTitle:string, employerName:string,
       *               startedDay:number, endedDay:number, shifts:number,
       *               score:number, grade:number, gradeLabel:string, reason:string}>}
       */
      references: [],
      /** @type {Array<{jobId:string,sentDay:number,resolveDay:number,chance:number,status:string}>} */
      applications: [],
      /** @type {Record<string, number>} last application day per job id */
      applicationCooldowns: {},
      /**
       * The interview currently in progress, or null.
       * @type {{jobId:string, jobTitle:string, employerName:string, score:number,
       *         step:number, answers:string[], startedDay:number, presented:boolean}|null}
       */
      interview: null,
    },

    housing: {
      apartmentId: null,
      sinceDay: 0,
      depositPaid: 0,
      rentOverride: null,
      /** @type {string[]} apartment ids the player has lived in */
      history: [],
    },

    inventory: {
      /** @type {Record<string, {id:string, quantity:number, acquiredDay:number}>} */
      items: {},
      capacity: 60,
    },

    skills: {
      /** @type {Record<string, {level:number, xp:number}>} */
      levels: {},
    },

    education: {
      /**
       * The single enrolment the player currently holds, or null.
       * Exactly one programme at a time - see DECISIONS.md D-014.
       * @type {{
       *   programmeId: string,
       *   startedDay: number,
       *   startedMinute: number,
       *   unitsCompleted: number,
       *   unitsRequired: number,
       *   lastUnitMinute: number,
       *   paidCosts: number,
       *   outstandingCosts: number,
       *   instalmentsPaid: number,
       *   instalmentsTotal: number,
       *   nextInstalmentDay: number,
       *   examStatus: 'locked'|'ready'|'failed'|'passed',
       *   examAttempts: number,
       *   lastExamDay: number,
       *   lastExamScore: number,
       *   paused: boolean
       * }|null}
       */
      current: null,
      /**
       * Every qualification the player has been awarded. Permanent.
       * @type {Array<{qualificationId:string, programmeId:string, label:string,
       *               tier:number, awardedDay:number, dateLabel:string,
       *               grade:number, gradeLabel:string, score:number}>}
       */
      qualifications: [],
      /**
       * Every finished enrolment, newest first (completed *and* dropped).
       * @type {Array<{programmeId:string, name:string, startedDay:number,
       *               endedDay:number, outcome:'completed'|'dropped',
       *               unitsCompleted:number, unitsRequired:number,
       *               costsPaid:number, grade:number|null}>}
       */
      history: [],
      /** @type {Record<string, number>} programmeId -> absolute day it may be started again */
      cooldowns: {},
      unitsCompletedTotal: 0,
      totalSpent: 0,
    },

    relationships: {
      /** @type {Record<string, object>} */
      known: {},
    },

    events: {
      /** @type {object|null} the event currently awaiting a decision */
      pending: null,
      /** @type {Array<object>} resolved event log (newest first) */
      log: [],
      /** @type {Record<string, number>} eventId -> day it may fire again */
      cooldowns: {},
      lastEventDay: -99,
      triggeredCount: 0,
    },

    actions: {
      /** @type {Record<string, number>} actionId -> absolute minute the cooldown ends */
      cooldowns: {},
      lastActionId: null,
      completedCount: 0,
    },

    notifications: {
      /** @type {Array<object>} newest first */
      list: [],
      unread: 0,
      /** @type {Record<string, number>} warning key -> absolute minute it was last shown */
      warningCooldowns: {},
    },

    statistics: {
      moneyEarned: 0,
      moneySpent: 0,
      hoursWorked: 0,
      hoursSlept: 0,
      workoutsCompleted: 0,
      mealsEaten: 0,
      itemsBought: 0,
      jobsHeld: 0,
      promotions: 0,
      timesFired: 0,
      applicationsSent: 0,
      applicationsAccepted: 0,
      npcsMet: 0,
      socialInteractions: 0,
      eventsResolved: 0,
      skillLevelsGained: 0,
      daysLived: 0,
      movesCompleted: 0,
      showersTaken: 0,
      goalsCompleted: 0,
      highestBalance: DEFAULT_START_MONEY,
      // --------------------------------------------------- education (v0.2.0)
      programmesStarted: 0,
      learningUnitsCompleted: 0,
      examsPassed: 0,
      examsFailed: 0,
      degreesEarned: 0,
      educationSpending: 0,
      interviewsAttended: 0,
      probationsPassed: 0,
      referencesEarned: 0,
    },

    goals: {
      /** @type {Record<string, {progress:number, completed:boolean, completedDay:number|null}>} */
      entries: {},
    },

    world: {
      /** @type {string[]} npc ids that have been introduced to the player */
      metNpcIds: [],
      /** @type {string[]} shop ids the player has visited at least once */
      visitedShopIds: [],
      currentLocationId: 'home',
    },

    settings: { ...DEFAULT_SETTINGS },

    /** Free-form boolean flags for one-off story/tutorial state. */
    flags: {},
  };
}

/**
 * Thin, typed-ish wrapper around the state object.
 * Exposes named slice getters so systems never reach through a generic path.
 */
export class GameState {
  /** @param {object} [initial] */
  constructor(initial = null) {
    /** @type {object} */
    this.data = initial ?? createInitialState();
    /** @type {RNG} */
    this.rng = RNG.fromJSON(this.data.rng);
  }

  get meta() { return this.data.meta; }
  get player() { return this.data.player; }
  get time() { return this.data.time; }
  get needs() { return this.data.needs; }
  get body() { return this.data.body; }
  get finance() { return this.data.finance; }
  get career() { return this.data.career; }
  get housing() { return this.data.housing; }
  get inventory() { return this.data.inventory; }
  get skills() { return this.data.skills; }
  get education() { return this.data.education; }
  get relationships() { return this.data.relationships; }
  get events() { return this.data.events; }
  get actions() { return this.data.actions; }
  get notifications() { return this.data.notifications; }
  get statistics() { return this.data.statistics; }
  get goals() { return this.data.goals; }
  get world() { return this.data.world; }
  get settings() { return this.data.settings; }
  get flags() { return this.data.flags; }

  /** Replace the whole state (used by load / new game). */
  replace(nextData) {
    this.data = nextData;
    this.rng = RNG.fromJSON(this.data.rng);
  }

  /** Snapshot for persistence. Keeps the RNG stream position. */
  toJSON() {
    this.data.rng = this.rng.toJSON();
    this.data.meta.updatedAt = Date.now();
    return this.data;
  }

  /**
   * Deep clone of the current state. Used by tests and the debug overlay.
   * structuredClone is available in every supported browser and in Node 17+.
   */
  clone() {
    return structuredClone(this.toJSON());
  }
}
