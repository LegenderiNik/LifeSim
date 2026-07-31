/**
 * Owns `state.player`.
 *
 * Character creation, ageing and the end-of-life condition. Everything about
 * the character that is not a need, skill or relationship lives here.
 */
import { System } from '../core/System.js';
import { EVENTS } from '../core/events.js';
import {
  AGE_MODIFIERS,
  DAYS_PER_YEAR,
  DEFAULT_START_MONEY,
  MAX_AGE,
  START_AGE,
  START_MONEY_MAX,
  START_MONEY_MIN,
} from '../config/balance.js';
import { getBackground } from '../data/backgrounds.js';
import { fail, ok, sanitizeName } from '../utils/guards.js';
import { clamp, clamp100, roundMoney } from '../utils/math.js';
import { createRandomAppearance, normaliseAppearance } from '../assets/characters/appearance.js';

/** Items every character starts with so the first day is playable. */
const STARTER_KIT = Object.freeze([
  { id: 'food_sandwich', quantity: 3 },
  { id: 'food_apple', quantity: 4 },
  { id: 'food_pasta_kit', quantity: 2 },
  { id: 'item_shower_gel', quantity: 1 },
  { id: 'item_basic_outfit', quantity: 1 },
]);

export class PlayerSystem extends System {
  static get id() {
    return 'player';
  }

  init() {
    super.init();
    this.subs.on(EVENTS.DAY_CHANGED, (payload) => this._onDayChanged(payload));
    this.subs.on(EVENTS.PLAYER_NEED_CHANGED, (payload) => this._onNeedChanged(payload));
  }

  // --------------------------------------------------------------- reading

  get fullName() {
    const { firstName, lastName } = this.state.player;
    return [firstName, lastName].filter(Boolean).join(' ') || 'Unbenannt';
  }

  get age() {
    return this.state.player.age;
  }

  get isAlive() {
    return this.state.player.alive !== false;
  }

  /** Age bracket modifiers currently in effect. */
  getAgeModifier() {
    let current = AGE_MODIFIERS[0];
    for (const bracket of AGE_MODIFIERS) {
      if (this.state.player.age >= bracket.from) current = bracket;
    }
    return current;
  }

  /** Days until the next birthday. */
  getDaysUntilBirthday() {
    const time = this.game.get('time');
    if (!time) return DAYS_PER_YEAR;
    return Math.max(0, this.state.player.nextBirthdayDay - time.absoluteDay);
  }

  /** Life stage label for the character screen. */
  getLifeStage() {
    const age = this.state.player.age;
    if (age < 25) return 'Junges Erwachsenenalter';
    if (age < 35) return 'Aufbauphase';
    if (age < 50) return 'Etablierte Lebensmitte';
    if (age < 65) return 'Späte Berufsjahre';
    if (age < 80) return 'Ruhestand';
    return 'Hohes Alter';
  }

  // --------------------------------------------------------------- writing

  /**
   * Create the player character. Called once per new game.
   *
   * @param {object} input
   * @param {string} input.firstName
   * @param {string} input.lastName
   * @param {string} input.gender
   * @param {string} input.backgroundId
   * @param {object} [input.appearance]
   * @param {number} [input.startMoney]
   * @returns {import('../utils/guards.js').Result}
   */
  createCharacter(input) {
    const firstName = sanitizeName(input?.firstName, 20);
    const lastName = sanitizeName(input?.lastName, 24);
    if (firstName.length < 2) return fail('Bitte gib einen Vornamen mit mindestens 2 Zeichen ein.', 'invalid_first_name');
    if (lastName.length < 2) return fail('Bitte gib einen Nachnamen mit mindestens 2 Zeichen ein.', 'invalid_last_name');

    const background = getBackground(input?.backgroundId);
    if (!background) return fail('Bitte wähle einen Hintergrund.', 'invalid_background');

    const player = this.state.player;
    player.firstName = firstName;
    player.lastName = lastName;
    player.gender = ['female', 'male', 'diverse'].includes(input?.gender)
      ? input.gender
      : 'diverse';
    player.age = START_AGE;
    player.alive = true;
    player.background = background.id;
    player.appearance = normaliseAppearance(
      input?.appearance ?? createRandomAppearance(this.state.rng, player.gender),
    );
    player.nextBirthdayDay = DAYS_PER_YEAR;

    // Personality: base 50 plus background modifiers.
    player.personality = {
      discipline: clamp100(50 + (background.personality?.discipline ?? 0)),
      charisma: clamp100(50 + (background.personality?.charisma ?? 0)),
      intellect: clamp100(50 + (background.personality?.intellect ?? 0)),
      resilience: clamp100(50 + (background.personality?.resilience ?? 0)),
    };

    // Starting money.
    const requested = Number.isFinite(input?.startMoney) ? input.startMoney : DEFAULT_START_MONEY;
    const startMoney = clamp(
      roundMoney(requested + (background.startMoneyBonus ?? 0)),
      START_MONEY_MIN,
      START_MONEY_MAX,
    );
    this.state.finance.balance = startMoney;
    this.state.statistics.highestBalance = startMoney;

    // Background bonuses.
    const skills = this.game.get('skills');
    if (skills) {
      for (const [skillId, xp] of Object.entries(background.startSkillXp ?? {})) {
        skills.addXp(skillId, xp, { reason: 'Hintergrund' });
      }
    }
    const needs = this.game.get('needs');
    if (needs) {
      needs.applyDeltas(background.startNeeds ?? {}, 'Hintergrund');
      if (background.startFitness) needs.modifyFitness(background.startFitness);
    }
    if (background.startShiftsExperience) {
      this.state.career.shiftsTotal += background.startShiftsExperience;
    }

    // Starter inventory and home.
    const inventory = this.game.get('inventory');
    if (inventory) {
      for (const entry of STARTER_KIT) inventory.add(entry.id, entry.quantity, 'Startausstattung');
    }
    this.game.get('housing')?.assignStarterHome();

    this.bus.emit(EVENTS.PLAYER_CREATED, {
      player: { ...player },
      startMoney,
      background,
    });
    return ok({ player, startMoney });
  }

  /**
   * Replace the character's appearance (character screen).
   * @param {object} appearance
   */
  setAppearance(appearance) {
    this.state.player.appearance = normaliseAppearance(appearance);
    this.bus.emit(EVENTS.PLAYER_CREATED, { player: { ...this.state.player }, updated: true });
    return ok({ appearance: this.state.player.appearance });
  }

  // ------------------------------------------------------------ simulation

  /** @private */
  _onDayChanged({ absoluteDay }) {
    const player = this.state.player;
    if (!player.alive) return;

    if (absoluteDay >= player.nextBirthdayDay) {
      player.age += 1;
      player.nextBirthdayDay += DAYS_PER_YEAR;
      this._applyAgeing();
      this.bus.emit(EVENTS.PLAYER_AGED, { age: player.age, absoluteDay });

      if (player.age >= MAX_AGE) {
        this._endLife('Hohes Alter');
      }
    }
  }

  /** @private */
  _applyAgeing() {
    const needs = this.game.get('needs');
    if (!needs) return;
    const modifier = this.getAgeModifier();
    if (modifier.healthDriftPerYear) {
      needs.modify('health', modifier.healthDriftPerYear, 'Alterung');
    }
    // Fitness ceiling drops with age - trim the current value if needed.
    if (needs.fitness > modifier.fitnessCeiling) {
      needs.modifyFitness(modifier.fitnessCeiling - needs.fitness);
    }
  }

  /** @private */
  _onNeedChanged({ needId, value }) {
    if (needId !== 'health' || value > 0) return;
    if (!this.state.player.alive) return;
    this._endLife('Gesundheitlicher Zusammenbruch');
  }

  /** @private */
  _endLife(cause) {
    this.state.player.alive = false;
    this.state.player.causeOfDeath = cause;
    this.game.get('time')?.pause();
    this.bus.emit(EVENTS.GAME_OVER, {
      cause,
      age: this.state.player.age,
      name: this.fullName,
    });
  }
}
