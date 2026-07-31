/**
 * Gameplay integration: the complete MVP loop through public system APIs.
 */
import { describe, it, expect } from 'vitest';
import {
  createTestGame,
  createEmptyGame,
  advanceHours,
  advanceToHour,
  advanceToWeekday,
  autoResolveEvents,
  raiseSkill,
  sustainNeeds,
  workShifts,
} from '../helpers.js';
import { EVENTS } from '../../src/core/events.js';
import { MINUTES_PER_DAY } from '../../src/config/balance.js';
import { STARTER_APARTMENT_ID } from '../../src/data/apartments.js';
import { getJob } from '../../src/data/jobs.js';
import { INTERVIEW_STEPS } from '../../src/systems/CareerSystem.js';

describe('Kern-Gameplay-Loop', () => {
  it('erstellt einen Charakter mit Startwohnung und Ausstattung', () => {
    const game = createTestGame({ firstName: 'Mara', lastName: 'Ling' });
    expect(game.isRunning).toBe(true);
    expect(game.get('player').fullName).toBe('Mara Ling');
    expect(game.state.player.age).toBe(18);
    expect(game.state.housing.apartmentId).toBe(STARTER_APARTMENT_ID);
    expect(game.get('inventory').totalUnits).toBeGreaterThan(0);
    game.destroy();
  });

  it('lehnt unvollständige Charakterdaten ab', () => {
    const game = createEmptyGame();
    const result = game.newGame({ firstName: 'A', lastName: '', backgroundId: 'graduate' });
    expect(result.ok).toBe(false);
    expect(game.isRunning).toBe(false);
    game.destroy();
  });

  it('lässt Hunger entstehen und durch Essen wieder verschwinden', () => {
    const game = createTestGame();
    const needs = game.get('needs');
    advanceHours(game, 10);
    const hungry = needs.get('hunger');
    const result = game.get('actions').useItem('food_sandwich');
    expect(result.ok).toBe(true);
    expect(needs.get('hunger')).toBeGreaterThan(hungry);
    expect(game.get('statistics').get('mealsEaten')).toBe(1);
    game.destroy();
  });

  it('kauft Lebensmittel im Supermarkt und isst sie', () => {
    const game = createTestGame();
    advanceToHour(game, 10);
    const inventory = game.get('inventory');
    const buy = game.get('shop').buy('supermarket', 'food_salad', 1);
    expect(buy.ok).toBe(true);
    expect(inventory.has('food_salad')).toBe(true);

    const nutritionBefore = game.get('needs').nutrition;
    const eat = game.get('actions').useItem('food_salad');
    expect(eat.ok).toBe(true);
    expect(game.get('needs').nutrition).toBeGreaterThan(nutritionBefore);
    expect(inventory.has('food_salad')).toBe(false);
    game.destroy();
  });

  it('kocht aus Zutaten eine Mahlzeit', () => {
    const game = createTestGame();
    const inventory = game.get('inventory');
    const needs = game.get('needs');
    advanceHours(game, 8);
    const ingredientsBefore = inventory.getQuantity('food_pasta_kit');
    const hungerBefore = needs.get('hunger');

    const result = game.get('actions').execute('cook', { ingredientId: 'food_pasta_kit' });
    expect(result.ok).toBe(true);
    expect(inventory.getQuantity('food_pasta_kit')).toBe(ingredientsBefore - 1);
    expect(needs.get('hunger')).toBeGreaterThan(hungerBefore);
    expect(game.get('skills').getXp('cooking')).toBeGreaterThan(0);
    game.destroy();
  });

  it('stellt durch Schlafen Energie wieder her', () => {
    const game = createTestGame();
    const needs = game.get('needs');
    needs.modify('energy', -60, 'Test');
    const before = needs.get('energy');
    const result = game.get('actions').execute('sleep');
    expect(result.ok).toBe(true);
    expect(needs.get('energy')).toBeGreaterThan(before);
    expect(game.get('statistics').get('hoursSlept')).toBeGreaterThan(0);
    game.destroy();
  });

  it('stellt durch Duschen die Hygiene wieder her', () => {
    const game = createTestGame();
    const needs = game.get('needs');
    needs.modify('hygiene', -60, 'Test');
    const before = needs.get('hygiene');
    game.get('actions').execute('shower');
    expect(needs.get('hygiene')).toBeGreaterThan(before);
    game.destroy();
  });

  it('führt den kompletten Arbeits- und Lohnzyklus durch', () => {
    const game = createTestGame();
    sustainNeeds(game);
    const career = game.get('career');
    const finance = game.get('finance');

    career.acceptJob('cashier');
    advanceToHour(game, 9);

    const shift = game.get('actions').execute('work');
    expect(shift.ok).toBe(true);
    expect(game.state.career.pendingWages).toBeGreaterThan(0);

    const balanceBefore = finance.balance;
    advanceToWeekday(game, 0, 9);
    expect(finance.balance).toBeGreaterThan(balanceBefore);
    expect(finance.getTransactions(50).some((tx) => tx.category === 'salary')).toBe(true);
    game.destroy();
  });

  it('bucht Miete ab und wechselt die Wohnung', () => {
    const game = createTestGame();
    sustainNeeds(game);
    const finance = game.get('finance');
    const housing = game.get('housing');

    game.get('time').advance(31 * MINUTES_PER_DAY, { reason: 'Test' });
    expect(finance.getTransactions(60).some((tx) => tx.category === 'rent')).toBe(true);

    finance.deposit(5000, { description: 'Testkapital', category: 'bonus' });
    const moved = housing.moveIn('micro_flat');
    expect(moved.ok).toBe(false); // Einkommensnachweis fehlt

    game.get('career').acceptJob('cashier');
    const moved2 = housing.moveIn('micro_flat');
    expect(moved2.ok).toBe(true);
    expect(housing.current.id).toBe('micro_flat');
    expect(game.get('statistics').get('movesCompleted')).toBe(1);
    game.destroy();
  });

  it('verbessert Skills durch Lernen', () => {
    const game = createTestGame();
    const skills = game.get('skills');
    advanceToHour(game, 10);
    const before = skills.getXp('education') + (skills.getLevel('education') - 1) * 1000;
    const result = game.get('actions').execute('study');
    expect(result.ok).toBe(true);
    const after = skills.getXp('education') + (skills.getLevel('education') - 1) * 1000;
    expect(after).toBeGreaterThan(before);
    game.destroy();
  });

  it('lernt NPCs kennen und baut Freundschaft auf', () => {
    const game = createTestGame();
    const relationships = game.get('relationships');
    relationships.meet('npc_mila');
    expect(relationships.knows('npc_mila')).toBe(true);
    const before = relationships.getValue('npc_mila');

    advanceToHour(game, 14);
    const result = game.get('actions').execute('hang_out', { npcId: 'npc_mila' });
    expect(result.ok).toBe(true);
    expect(relationships.getValue('npc_mila')).toBeGreaterThan(before);
    expect(game.get('statistics').get('socialInteractions')).toBeGreaterThan(0);
    game.destroy();
  });

  it('löst Ereignisse mit Entscheidungen aus', () => {
    const game = createTestGame();
    const events = game.get('events');
    let triggered = null;
    game.bus.on(EVENTS.EVENT_TRIGGERED, (payload) => {
      triggered = payload;
    });

    const result = events.trigger('event_charity');
    expect(result.ok).toBe(true);
    expect(triggered).toBeTruthy();
    expect(events.pending).toBeTruthy();

    const balanceBefore = game.get('finance').balance;
    const resolved = events.resolveChoice('donate');
    expect(resolved.ok).toBe(true);
    expect(events.pending).toBeNull();
    expect(game.get('finance').balance).toBe(balanceBefore - 40);
    expect(events.getLog().length).toBe(1);
    game.destroy();
  });

  it('wendet automatische Ereigniseffekte an', () => {
    const game = createTestGame();
    const finance = game.get('finance');
    const before = finance.balance;
    const result = game.get('events').trigger('event_found_money');
    expect(result.ok).toBe(true);
    expect(finance.balance).toBeGreaterThan(before);
    game.destroy();
  });

  it('schließt Lebensziele ab', () => {
    const game = createTestGame();
    let completed = null;
    game.bus.on(EVENTS.GOAL_COMPLETED, (payload) => {
      completed = payload;
    });
    game.get('career').acceptJob('cashier');
    game.get('goals').evaluate();
    expect(completed?.goalId).toBe('goal_first_job');
    expect(game.get('statistics').get('goalsCompleted')).toBeGreaterThan(0);
    game.destroy();
  });

  it('altert den Charakter nach einem vollen Jahr', () => {
    const game = createTestGame();
    sustainNeeds(game);
    let aged = null;
    game.bus.on(EVENTS.PLAYER_AGED, (payload) => {
      aged = payload;
    });
    game.get('time').advance(365 * MINUTES_PER_DAY, { reason: 'Test' });
    expect(aged?.age).toBe(19);
    expect(game.state.player.age).toBe(19);
    game.destroy();
  });

  it('überlebt einen vollständigen Speicher-/Ladezyklus mitten im Spiel', () => {
    const game = createTestGame();
    raiseSkill(game, 'education', 3);
    game.get('career').acceptJob('cashier');
    advanceToHour(game, 9);
    game.get('actions').execute('work');
    advanceHours(game, 20);
    game.get('relationships').meet('npc_jonas');

    const snapshot = {
      minutes: game.get('time').totalMinutes,
      balance: game.get('finance').balance,
      job: game.state.career.jobId,
      shifts: game.state.career.shiftsTotal,
      education: game.get('skills').getLevel('education'),
      friend: game.get('relationships').getValue('npc_jonas'),
      apartment: game.state.housing.apartmentId,
    };
    expect(game.saveGame().ok).toBe(true);
    game.destroy();

    const loaded = createEmptyGame();
    expect(loaded.loadGame().ok).toBe(true);
    expect(loaded.get('time').totalMinutes).toBe(snapshot.minutes);
    expect(loaded.get('finance').balance).toBe(snapshot.balance);
    expect(loaded.state.career.jobId).toBe(snapshot.job);
    expect(loaded.state.career.shiftsTotal).toBe(snapshot.shifts);
    expect(loaded.get('skills').getLevel('education')).toBe(snapshot.education);
    expect(loaded.get('relationships').getValue('npc_jonas')).toBeCloseTo(snapshot.friend, 5);
    expect(loaded.state.housing.apartmentId).toBe(snapshot.apartment);

    // Weiterspielen funktioniert nach dem Laden.
    advanceHours(loaded, 5);
    expect(loaded.get('actions').execute('shower').ok).toBe(true);
    loaded.destroy();
  });

  it('blockiert Aktionen mit unerfüllten Voraussetzungen und nennt den Grund', () => {
    const game = createTestGame();
    const actions = game.get('actions');
    const result = actions.execute('work');
    expect(result.ok).toBe(false);
    expect(result.reason).toBeTruthy();
    const yoga = actions.execute('yoga');
    expect(yoga.ok).toBe(false);
    expect(yoga.code).toBe('missing_item');
    game.destroy();
  });

  it('respektiert Abklingzeiten', () => {
    const game = createTestGame();
    const actions = game.get('actions');
    expect(actions.execute('shower').ok).toBe(true);
    const second = actions.execute('shower');
    expect(second.ok).toBe(false);
    expect(second.code).toBe('cooldown');
    game.destroy();
  });

  it('überlebt eine realistisch gespielte Woche', () => {
    const game = createTestGame();
    const actions = game.get('actions');
    const shop = game.get('shop');
    const inventory = game.get('inventory');
    const failures = [];
    game.bus.on(EVENTS.SAVE_FAILED, (payload) => failures.push(payload));
    game.get('career').acceptJob('cashier');

    for (let day = 0; day < 7; day += 1) {
      advanceToHour(game, 7);
      actions.execute('shower');

      if (inventory.getQuantity('food_sandwich') < 2) {
        shop.buy('supermarket', 'food_sandwich', 4);
      }
      if (!inventory.has('food_salad')) shop.buy('supermarket', 'food_salad', 2);
      actions.useItem('food_sandwich');

      advanceToHour(game, 9);
      actions.execute('work');

      actions.useItem('food_salad');
      advanceToHour(game, 20);
      actions.useItem('food_sandwich');
      advanceToHour(game, 22);
      actions.execute('sleep');
    }

    expect(failures).toEqual([]);
    expect(game.state.player.alive).toBe(true);
    expect(game.get('needs').get('health')).toBeGreaterThan(0);
    expect(game.get('statistics').get('daysLived')).toBeGreaterThanOrEqual(6);
    expect(game.state.career.shiftsTotal).toBeGreaterThanOrEqual(4);
    game.destroy();
  });
});

describe('Bildungs- und Karriere-Loop (v0.2.0)', () => {
  it('führt vom Einstiegsjob über einen Kurs in einen qualifizierten Beruf mit Probezeit', () => {
    const game = createTestGame({ firstName: 'Ida', lastName: 'Berg' });
    const career = game.get('career');
    const education = game.get('education');
    const finance = game.get('finance');
    const actions = game.get('actions');
    const events = game.get('events');
    autoResolveEvents(game, { skip: INTERVIEW_STEPS });
    // Der Charakter kümmert sich über die reguläre NeedsSystem-API um sich
    // selbst, während der Test Wochen überspringt.
    sustainNeeds(game);

    // 1. Einstiegsjob annehmen und Geld verdienen.
    expect(career.acceptJob('cashier').ok).toBe(true);
    const balanceBeforeWork = finance.balance;
    expect(workShifts(game, 3)).toBe(3);
    advanceToWeekday(game, 0, 9);
    expect(finance.balance).toBeGreaterThan(balanceBeforeWork);

    // 2. Bildungsangebot vergleichen und beginnen.
    const offer = education
      .getProgrammes()
      .find((entry) => entry.id === 'edu_first_aid');
    expect(offer.eligible).toBe(true);
    expect(offer.qualification.id).toBe('qual_first_aid');
    expect(offer.careerPathIds).toContain('care_assistant');

    const balanceBeforeCourse = finance.balance;
    expect(education.enroll('edu_first_aid').ok).toBe(true);
    expect(finance.balance).toBeLessThan(balanceBeforeCourse);

    // 3. Lerneinheiten absolvieren.
    const needs = game.get('needs');
    let guard = 0;
    while (education.getStatus().unitsCompleted < education.getStatus().unitsRequired && guard < 20) {
      guard += 1;
      if (needs.get('energy') < 45) needs.modify('energy', 70, 'Testpflege');
      if (education.canStudy().ok) actions.execute('study_unit');
      else advanceHours(game, 6);
    }
    expect(education.getStatus().unitsCompleted).toBe(education.getStatus().unitsRequired);

    // 4. Prüfung bestehen und Abschluss erhalten.
    let exam = education.takeExam();
    let attempts = 0;
    while (exam.ok && !exam.value.passed && attempts < 8) {
      attempts += 1;
      needs.modify('energy', 70, 'Testpflege');
      needs.modify('mood', 40, 'Testpflege');
      exam = education.takeExam();
    }
    expect(exam.value.passed).toBe(true);
    expect(education.hasQualification('qual_first_aid')).toBe(true);
    expect(game.get('statistics').get('degreesEarned')).toBe(1);

    // 5. Qualifizierter Beruf ist jetzt erreichbar.
    const listing = career.getListings().find((entry) => entry.id === 'care_assistant');
    expect(listing.eligible).toBe(true);
    expect(listing.missingQualifications).toHaveLength(0);
    expect(listing.baseHourlyWage).toBeGreaterThan(getJob('cashier').baseHourlyWage);

    // 6. Bewerbungsgespräch mit Entscheidungen führen.
    expect(career.apply('care_assistant').ok).toBe(true);
    let interviewGuard = 0;
    while (game.state.career.jobId !== 'care_assistant' && interviewGuard < 30) {
      interviewGuard += 1;
      const pending = game.state.events.pending;
      if (pending && INTERVIEW_STEPS.includes(pending.eventId)) {
        const choice = pending.choices.find((entry) => entry.available);
        expect(events.resolveChoice(choice.id).ok).toBe(true);
        continue;
      }
      if (!career.getPendingApplication('care_assistant') && !career.getInterview()) {
        // Absage: erneut bewerben, sobald die Sperrfrist abgelaufen ist.
        if (career.checkEligibility('care_assistant').ok) career.apply('care_assistant');
      }
      game.get('time').advance(MINUTES_PER_DAY, { reason: 'Test' });
    }
    expect(game.get('statistics').get('interviewsAttended')).toBeGreaterThanOrEqual(1);
    expect(career.state.career.jobId).toBe('care_assistant');

    // 7. Probezeit durchlaufen.
    const probation = career.getProbation();
    expect(probation).toBeTruthy();
    expect(probation.requiredShifts).toBeGreaterThan(0);

    let passed = null;
    game.bus.on(EVENTS.CAREER_PROBATION_PASSED, (payload) => {
      passed = payload;
    });
    workShifts(game, probation.requiredShifts);

    expect(passed).toBeTruthy();
    expect(career.getProbation()).toBeNull();
    expect(career.isEmployed).toBe(true);
    expect(game.get('statistics').get('probationsPassed')).toBe(1);

    // 8. Lebensziele haben reagiert.
    const goals = game.get('goals');
    expect(goals.getGoal('goal_first_degree').completed).toBe(true);
    expect(goals.getGoal('goal_qualified_job').completed).toBe(true);
    game.destroy();
  });

  it('rechnet Teilzeit und Vollzeit unterschiedlich ab', () => {
    const game = createTestGame();
    const career = game.get('career');
    career.acceptJob('cashier');

    const fullWeekly = career.getWeeklyWageEstimate();
    const fullHours = career.getCurrentEmployment().weeklyHours;
    expect(career.setEmploymentModel('parttime').ok).toBe(true);

    expect(career.getCurrentEmployment().weeklyHours).toBeLessThan(fullHours);
    expect(career.getWeeklyWageEstimate()).toBeLessThan(fullWeekly);
    expect(game.get('education').getWorkload().id).toBe('parttime');
    game.destroy();
  });
});
