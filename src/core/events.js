/**
 * Central catalogue of every event name used on the {@link EventBus}.
 *
 * Rules:
 * - Event names follow the pattern `domain:pastTenseFact` (lowerCamelCase after the colon).
 * - Never emit or subscribe with a raw string literal, always import from here.
 * - Adding an event means adding it to this file *and* documenting it in docs/ARCHITECTURE.md.
 */
export const EVENTS = Object.freeze({
  // ---------------------------------------------------------------- lifecycle
  GAME_STARTED: 'game:started',
  GAME_LOADED: 'game:loaded',
  GAME_RESET: 'game:reset',
  GAME_OVER: 'game:over',
  GAME_PAUSED: 'game:paused',
  GAME_RESUMED: 'game:resumed',

  // --------------------------------------------------------------------- time
  TIME_ADVANCED: 'time:advanced',
  TIME_TICK: 'time:tick',
  TIME_SPEED_CHANGED: 'time:speedChanged',
  DAY_CHANGED: 'day:changed',
  WEEK_CHANGED: 'week:changed',
  MONTH_CHANGED: 'month:changed',
  YEAR_CHANGED: 'year:changed',

  // ------------------------------------------------------------------- player
  PLAYER_CREATED: 'player:created',
  PLAYER_AGED: 'player:aged',
  PLAYER_NEED_CHANGED: 'player:needChanged',
  PLAYER_NEED_CRITICAL: 'player:needCritical',
  PLAYER_COLLAPSED: 'player:collapsed',
  PLAYER_MONEY_CHANGED: 'player:moneyChanged',

  // ------------------------------------------------------------------ actions
  ACTION_STARTED: 'action:started',
  ACTION_COMPLETED: 'action:completed',
  ACTION_FAILED: 'action:failed',

  // ------------------------------------------------------------------ finance
  FINANCE_TRANSACTION: 'finance:transaction',
  FINANCE_BILLS_PAID: 'finance:billsPaid',
  FINANCE_PAYMENT_FAILED: 'finance:paymentFailed',
  FINANCE_DEBT_CHANGED: 'finance:debtChanged',

  // ------------------------------------------------------------------- career
  CAREER_JOB_STARTED: 'career:jobStarted',
  CAREER_JOB_ENDED: 'career:jobEnded',
  CAREER_SHIFT_COMPLETED: 'career:shiftCompleted',
  CAREER_SALARY_PAID: 'career:salaryPaid',
  CAREER_PROMOTED: 'career:promoted',
  CAREER_FIRED: 'career:fired',
  CAREER_APPLICATION_SENT: 'career:applicationSent',
  CAREER_APPLICATION_RESOLVED: 'career:applicationResolved',
  CAREER_SHIFT_MISSED: 'career:shiftMissed',
  CAREER_INTERVIEW_STARTED: 'career:interviewStarted',
  CAREER_INTERVIEW_FINISHED: 'career:interviewFinished',
  CAREER_MODEL_CHANGED: 'career:modelChanged',
  CAREER_PROBATION_PASSED: 'career:probationPassed',
  CAREER_PROBATION_EXTENDED: 'career:probationExtended',
  CAREER_PROBATION_FAILED: 'career:probationFailed',
  CAREER_REFERENCE_ISSUED: 'career:referenceIssued',

  // ---------------------------------------------------------------- education
  EDUCATION_ENROLLED: 'education:enrolled',
  EDUCATION_UNIT_COMPLETED: 'education:unitCompleted',
  EDUCATION_PAUSED: 'education:paused',
  EDUCATION_RESUMED: 'education:resumed',
  EDUCATION_DROPPED: 'education:dropped',
  EDUCATION_EXAM_TAKEN: 'education:examTaken',
  EDUCATION_GRADUATED: 'education:graduated',
  EDUCATION_FEE_PAID: 'education:feePaid',

  // ------------------------------------------------------------------ housing
  HOUSING_CHANGED: 'housing:changed',
  HOUSING_RENT_CHANGED: 'housing:rentChanged',

  // ---------------------------------------------------------------- inventory
  INVENTORY_ITEM_ADDED: 'inventory:itemAdded',
  INVENTORY_ITEM_REMOVED: 'inventory:itemRemoved',
  INVENTORY_ITEM_USED: 'inventory:itemUsed',

  // ------------------------------------------------------------------- skills
  SKILL_XP_GAINED: 'skill:xpGained',
  SKILL_LEVEL_UP: 'skill:levelUp',

  // ------------------------------------------------------------ relationships
  RELATIONSHIP_MET: 'relationship:met',
  RELATIONSHIP_CHANGED: 'relationship:changed',
  RELATIONSHIP_STAGE_CHANGED: 'relationship:stageChanged',

  // ------------------------------------------------------------------- events
  EVENT_TRIGGERED: 'event:triggered',
  EVENT_RESOLVED: 'event:resolved',

  // -------------------------------------------------------------------- goals
  GOAL_PROGRESS: 'goal:progress',
  GOAL_COMPLETED: 'goal:completed',

  // ------------------------------------------------------------ notifications
  NOTIFICATION_PUSHED: 'notification:pushed',
  NOTIFICATION_READ: 'notification:read',
  NOTIFICATION_CLEARED: 'notification:cleared',

  // --------------------------------------------------------------- statistics
  STATISTIC_CHANGED: 'statistic:changed',

  // ----------------------------------------------------------------- settings
  SETTINGS_CHANGED: 'settings:changed',

  // --------------------------------------------------------------------- save
  SAVE_WRITTEN: 'save:written',
  SAVE_FAILED: 'save:failed',
  SAVE_DELETED: 'save:deleted',

  // ----------------------------------------------------------------------- ui
  UI_SCREEN_CHANGED: 'ui:screenChanged',
  UI_MODAL_OPENED: 'ui:modalOpened',
  UI_MODAL_CLOSED: 'ui:modalClosed',
  UI_TOAST: 'ui:toast',
});

/** Every event name as a flat array - used by the debug overlay and tests. */
export const ALL_EVENT_NAMES = Object.freeze(Object.values(EVENTS));
