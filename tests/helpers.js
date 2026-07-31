/**
 * Shared test helpers.
 *
 * Tests drive the game exclusively through public system APIs - never by
 * writing state directly - so they stay valid when internals change.
 */
import { Game } from '../src/core/Game.js';
import { MINUTES_PER_HOUR } from '../src/config/balance.js';
import { EVENTS } from '../src/core/events.js';
import { getProgramme } from '../src/data/education.js';
import { RNG } from '../src/utils/rng.js';

/** Fixed seed so simulation tests are reproducible run after run. */
export const TEST_SEED = 20310301;

export const TEST_CHARACTER = Object.freeze({
  firstName: 'Test',
  lastName: 'Person',
  gender: 'diverse',
  backgroundId: 'graduate',
  startMoney: 1000,
});

/**
 * Create an initialised game with a character, with the real-time clock
 * stopped so tests control time deterministically.
 *
 * @param {object} [character]
 * @param {object} [options]
 * @param {number} [options.seed]
 * @returns {Game}
 */
export function createTestGame(character = TEST_CHARACTER, { seed = TEST_SEED } = {}) {
  const game = new Game({ debug: false });
  game.init();
  const result = game.newGame({ ...TEST_CHARACTER, ...character });
  if (!result.ok) throw new Error(`Testcharakter konnte nicht erstellt werden: ${result.reason}`);
  game.pause();
  // Deterministic randomness: identical runs produce identical simulations.
  game.state.rng = new RNG(seed);
  return game;
}

/**
 * Create a game without a character (main menu state).
 * @returns {Game}
 */
export function createEmptyGame() {
  const game = new Game({ debug: false });
  game.init();
  return game;
}

/**
 * Advance the simulation by whole hours.
 * @param {Game} game
 * @param {number} hours
 */
export function advanceHours(game, hours) {
  game.get('time').advance(hours * MINUTES_PER_HOUR, { reason: 'Test' });
}

/**
 * Advance to a specific hour of the current or next day.
 * @param {Game} game
 * @param {number} hour
 */
export function advanceToHour(game, hour) {
  const time = game.get('time');
  const current = time.minuteOfDay;
  const target = hour * MINUTES_PER_HOUR;
  const delta = target >= current ? target - current : 1440 - current + target;
  if (delta > 0) time.advance(delta, { reason: 'Test' });
}

/**
 * Advance to the *next* occurrence of a weekday (0 = Monday) at a given hour.
 * Always moves strictly forward, even when today already is that weekday.
 * @param {Game} game
 * @param {number} weekdayIndex
 * @param {number} hour
 */
export function advanceToWeekday(game, weekdayIndex, hour) {
  const time = game.get('time');
  advanceToHour(game, 0); // always lands on the next midnight
  let guard = 0;
  while (time.weekdayIndex !== weekdayIndex && guard < 14) {
    time.advance(1440, { reason: 'Test' });
    guard += 1;
  }
  advanceToHour(game, hour);
}

/**
 * Emulate a character who takes care of themselves while time is fast
 * forwarded: tops needs up through the regular NeedsSystem API whenever they
 * get low, exactly like eating, sleeping or showering would.
 *
 * Used by tests that fast forward days or months and are not about survival.
 * No game logic is bypassed - decay, interactions and events all still run.
 *
 * @param {Game} game
 * @returns {() => void} stop function
 */
export function sustainNeeds(game) {
  const needs = game.get('needs');
  return game.bus.on('time:tick', () => {
    if (needs.get('energy') < 40) needs.modify('energy', 60, 'Testpflege');
    if (needs.get('hunger') < 40) needs.modify('hunger', 60, 'Testpflege');
    if (needs.get('hygiene') < 40) needs.modify('hygiene', 60, 'Testpflege');
    if (needs.get('health') < 55) needs.modify('health', 45, 'Testpflege');
    if (needs.get('stress') > 60) needs.modify('stress', -40, 'Testpflege');
  });
}

/**
 * Give a skill enough XP to reach a level (through the public API).
 * @param {Game} game
 * @param {string} skillId
 * @param {number} level
 */
export function raiseSkill(game, skillId, level) {
  const skills = game.get('skills');
  let guard = 0;
  while (skills.getLevel(skillId) < level && guard < 200) {
    skills.addXp(skillId, 500, { reason: 'Test' });
    guard += 1;
  }
}

/**
 * Answer every random life event automatically so a long fast-forward is not
 * blocked by a waiting decision. Uses the public `resolveChoice` API.
 *
 * @param {Game} game
 * @param {object} [options]
 * @param {string[]} [options.skip] event ids the test wants to answer itself
 * @returns {() => void} stop function
 */
export function autoResolveEvents(game, { skip = [] } = {}) {
  const events = game.get('events');
  return game.bus.on(EVENTS.EVENT_TRIGGERED, ({ eventId, pending }) => {
    if (!pending || skip.includes(eventId)) return;
    const choice = pending.choices.find((entry) => entry.available);
    if (choice) events.resolveChoice(choice.id);
  });
}

/**
 * Play a whole education programme through the public API: enrol, complete
 * every learning unit, settle the fees and sit the exam until it is passed.
 * Needs are topped up through the NeedsSystem and money through the
 * FinanceSystem - no state is written directly and no rule is skipped.
 *
 * @param {Game} game
 * @param {string} programmeId
 * @returns {object} the awarded qualification record
 */
export function earnQualification(game, programmeId) {
  const education = game.get('education');
  const finance = game.get('finance');
  const needs = game.get('needs');
  const time = game.get('time');
  const actions = game.get('actions');
  const programme = getProgramme(programmeId);
  if (!programme) throw new Error(`Unbekanntes Bildungsangebot: ${programmeId}`);

  const topUp = () => {
    if (needs.get('energy') < 55) needs.modify('energy', 70, 'Testpflege');
    if (needs.get('hunger') < 45) needs.modify('hunger', 70, 'Testpflege');
    if (needs.get('hygiene') < 45) needs.modify('hygiene', 70, 'Testpflege');
    if (needs.get('health') < 60) needs.modify('health', 45, 'Testpflege');
    if (needs.get('stress') > 45) needs.modify('stress', -45, 'Testpflege');
    if (needs.get('mood') < 60) needs.modify('mood', 40, 'Testpflege');
    if (finance.balance < programme.totalCost * 1.5) {
      finance.deposit(programme.totalCost * 2, { description: 'Testbudget', category: 'bonus' });
    }
  };

  topUp();
  const enrolled = education.enroll(programmeId);
  if (!enrolled.ok) throw new Error(`Einschreibung fehlgeschlagen: ${enrolled.reason}`);

  let guard = 0;
  while (education.isEnrolled && guard < 4000) {
    guard += 1;
    topUp();

    if (education.canStudy().ok) {
      actions.execute('study_unit');
      continue;
    }
    if ((education.getStatus()?.outstandingCosts ?? 0) > 0) {
      const paid = education.payOutstanding();
      if (paid.ok) continue;
    }
    if (education.canTakeExam().ok) {
      education.takeExam();
      continue;
    }
    time.advance(6 * MINUTES_PER_HOUR, { reason: 'Test' });
  }

  const qualification = education
    .getQualifications()
    .find((entry) => entry.programmeId === programmeId);
  if (!qualification) throw new Error(`Abschluss ${programmeId} wurde nicht erreicht.`);
  return qualification;
}

/**
 * Work `count` regular shifts through the action pipeline, skipping days that
 * are not scheduled work days.
 *
 * @param {Game} game
 * @param {number} count
 * @returns {number} shifts actually completed
 */
export function workShifts(game, count) {
  const career = game.get('career');
  const actions = game.get('actions');
  const needs = game.get('needs');
  let done = 0;
  let guard = 0;

  while (done < count && guard < 90 && career.isEmployed) {
    guard += 1;
    if (needs.get('energy') < 70) needs.modify('energy', 80, 'Testpflege');
    if (needs.get('hunger') < 50) needs.modify('hunger', 70, 'Testpflege');
    if (needs.get('hygiene') < 50) needs.modify('hygiene', 70, 'Testpflege');
    if (needs.get('stress') > 35) needs.modify('stress', -45, 'Testpflege');
    if (needs.get('health') < 70) needs.modify('health', 45, 'Testpflege');
    if (needs.get('mood') < 55) needs.modify('mood', 40, 'Testpflege');
    if (needs.nutrition < 55) needs.modifyNutrition(45);

    const job = career.jobDefinition;
    if (!job) break;
    advanceToHour(game, job.schedule.startHour);
    if (career.canWorkNow(false).ok && actions.execute('work').ok) done += 1;

    advanceToHour(game, 23);
    advanceToHour(game, 1);
  }
  return done;
}
