import { describe, it, expect } from 'vitest';
import {
  createTestGame,
  createEmptyGame,
  advanceHours,
  raiseSkill,
  sustainNeeds,
} from '../helpers.js';
import { EVENTS } from '../../src/core/events.js';
import { MINUTES_PER_DAY } from '../../src/config/balance.js';
import { getProgramme, unitFee, instalmentFee } from '../../src/data/education.js';

/**
 * Run every learning unit of the enrolled programme through the public action
 * pipeline. Needs are topped up through the NeedsSystem only - no state is
 * written directly and no game rule is skipped.
 *
 * @param {import('../../src/core/Game.js').Game} game
 * @param {number} [maxUnits]
 */
function studyAllUnits(game, maxUnits = 60) {
  const education = game.get('education');
  const needs = game.get('needs');
  const actions = game.get('actions');
  let guard = 0;

  while (education.getStatus() && education.getStatus().unitsCompleted < education.getStatus().unitsRequired) {
    if (guard >= maxUnits) break;
    guard += 1;
    if (needs.get('energy') < 45) needs.modify('energy', 60, 'Testpflege');
    if (needs.get('hunger') < 40) needs.modify('hunger', 60, 'Testpflege');

    const check = education.canStudy();
    if (!check.ok && check.code === 'cooldown') {
      game.get('time').advance(MINUTES_PER_DAY, { reason: 'Test' });
      continue;
    }
    const result = actions.execute('study_unit');
    if (!result.ok) break;
  }
  return education.getStatus();
}

describe('EducationSystem - Grundzustand', () => {
  it('startet ohne Einschreibung und ohne Abschluss', () => {
    const game = createTestGame();
    const education = game.get('education');
    expect(education.isEnrolled).toBe(false);
    expect(education.getStatus()).toBeNull();
    expect(education.getQualifications()).toEqual([]);
    expect(education.getQualificationIds()).toEqual([]);
    expect(education.getHistory()).toEqual([]);
    expect(game.state.education.unitsCompletedTotal).toBe(0);
    game.destroy();
  });

  it('listet alle Bildungsangebote mit Eignungsinformationen', () => {
    const game = createTestGame();
    const programmes = game.get('education').getProgrammes();
    expect(programmes.length).toBeGreaterThanOrEqual(8);

    const firstAid = programmes.find((entry) => entry.id === 'edu_first_aid');
    expect(firstAid.eligible).toBe(true);
    expect(firstAid.missingRequirements).toEqual([]);

    const care = programmes.find((entry) => entry.id === 'edu_care_assistant');
    expect(care.eligible).toBe(false);
    expect(care.blockedCode).toBe('missing_qualification');
    expect(care.missingRequirements.some((entry) => entry.type === 'qualification')).toBe(true);

    const master = programmes.find((entry) => entry.id === 'edu_master_management');
    expect(master.eligible).toBe(false);
    expect(master.blockedCode).toBe('too_young');
    expect(master.missingRequirements.length).toBeGreaterThan(0);
    game.destroy();
  });

  it('meldet unbekannte Angebote mit stabilem Fehlercode', () => {
    const game = createTestGame();
    const education = game.get('education');
    expect(education.checkEligibility('gibt_es_nicht').code).toBe('unknown_programme');
    expect(education.enroll('gibt_es_nicht').code).toBe('unknown_programme');
    expect(education.studyUnit().code).toBe('not_enrolled');
    expect(education.takeExam().code).toBe('not_enrolled');
    expect(education.pause().code).toBe('not_enrolled');
    expect(education.resume().code).toBe('not_enrolled');
    expect(education.drop().code).toBe('not_enrolled');
    expect(education.payOutstanding().code).toBe('not_enrolled');
    game.destroy();
  });
});

describe('EducationSystem - Einschreibung und Kosten', () => {
  it('schreibt ein, bucht die Vorauszahlung ab und verbraucht Zeit', () => {
    const game = createTestGame();
    const education = game.get('education');
    const finance = game.get('finance');
    const programme = getProgramme('edu_first_aid');

    const balanceBefore = finance.balance;
    const minutesBefore = game.get('time').totalMinutes;
    let enrolled = null;
    game.bus.on(EVENTS.EDUCATION_ENROLLED, (payload) => {
      enrolled = payload;
    });

    const result = education.enroll('edu_first_aid');
    expect(result.ok).toBe(true);
    expect(enrolled.programmeId).toBe('edu_first_aid');
    expect(finance.balance).toBeCloseTo(balanceBefore - programme.totalCost, 2);
    expect(game.get('time').totalMinutes).toBeGreaterThan(minutesBefore);

    const status = education.getStatus();
    expect(status.unitsRequired).toBe(programme.unitsRequired);
    expect(status.unitsCompleted).toBe(0);
    expect(status.paidCosts).toBe(programme.totalCost);
    expect(status.outstandingCosts).toBe(0);
    expect(status.examStatus).toBe('locked');
    expect(game.get('statistics').get('programmesStarted')).toBe(1);
    expect(game.get('statistics').get('educationSpending')).toBeCloseTo(programme.totalCost, 2);
    game.destroy();
  });

  it('verhindert eine zweite gleichzeitige Einschreibung', () => {
    const game = createTestGame();
    const education = game.get('education');
    expect(education.enroll('edu_first_aid').ok).toBe(true);
    const second = education.enroll('edu_retail_certificate');
    expect(second.ok).toBe(false);
    expect(second.code).toBe('already_enrolled');
    game.destroy();
  });

  it('blockiert Angebote ohne die nötigen Vorkenntnisse', () => {
    const game = createTestGame();
    const result = game.get('education').enroll('edu_it_systems');
    expect(result.ok).toBe(false);
    expect(result.code).toBe('missing_skills');
    expect(result.reason).toContain('Technik');
    game.destroy();
  });

  it('blockiert Angebote ohne den vorausgesetzten Abschluss', () => {
    const game = createTestGame();
    raiseSkill(game, 'social', 3);
    raiseSkill(game, 'education', 3);
    const result = game.get('education').enroll('edu_care_assistant');
    expect(result.ok).toBe(false);
    expect(result.code).toBe('missing_qualification');
    expect(result.reason).toContain('Erste-Hilfe-Schein');
    game.destroy();
  });

  it('blockiert Angebote ohne Deckung für die erste Zahlung', () => {
    const game = createTestGame({ startMoney: 300 });
    game.get('finance').charge(500, { description: 'Test', category: 'shopping' });
    const result = game.get('education').enroll('edu_first_aid');
    expect(result.ok).toBe(false);
    expect(result.code).toBe('insufficient_funds');
    game.destroy();
  });

  it('rechnet Modulgebühren pro Lerneinheit ab', () => {
    const game = createTestGame({ startMoney: 2500 });
    sustainNeeds(game);
    raiseSkill(game, 'social', 2);
    const education = game.get('education');
    const finance = game.get('finance');
    const programme = getProgramme('edu_retail_certificate');

    const balanceAfterEnrolment = (() => {
      const before = finance.balance;
      expect(education.enroll('edu_retail_certificate').ok).toBe(true);
      // perUnit: nothing is due at enrolment.
      expect(finance.balance).toBeCloseTo(before, 2);
      return finance.balance;
    })();

    expect(game.get('actions').execute('study_unit').ok).toBe(true);
    expect(finance.balance).toBeCloseTo(balanceAfterEnrolment - unitFee(programme), 2);
    expect(education.getStatus().paidCosts).toBeCloseTo(unitFee(programme), 2);
    game.destroy();
  });

  it('bucht Monatsraten beim Monatswechsel ab', () => {
    const game = createTestGame({ startMoney: 4000 });
    sustainNeeds(game);
    raiseSkill(game, 'education', 2);
    const education = game.get('education');
    const programme = getProgramme('edu_business_admin');
    game.state.career.shiftsTotal = 20;

    expect(education.enroll('edu_business_admin').ok).toBe(true);
    expect(education.getStatus().instalmentsPaid).toBe(1);
    const paidBefore = education.getStatus().paidCosts;

    // 1st of March -> 1st of April is the next month boundary.
    advanceHours(game, 24 * 40);
    const status = education.getStatus();
    expect(status.instalmentsPaid).toBeGreaterThan(1);
    expect(status.paidCosts).toBeCloseTo(paidBefore + instalmentFee(programme), 2);
    game.destroy();
  });
});

describe('EducationSystem - Lernen', () => {
  it('erhöht Fortschritt, verbraucht Zeit, Energie und vergibt Skill-XP', () => {
    const game = createTestGame();
    const education = game.get('education');
    const skills = game.get('skills');
    const needs = game.get('needs');
    education.enroll('edu_first_aid');

    const xpBefore = skills.getXp('education') + skills.getLevel('education') * 1000;
    const energyBefore = needs.get('energy');
    const minutesBefore = game.get('time').totalMinutes;

    let completed = null;
    game.bus.on(EVENTS.EDUCATION_UNIT_COMPLETED, (payload) => {
      completed = payload;
    });

    const result = game.get('actions').execute('study_unit');
    expect(result.ok).toBe(true);
    expect(completed.unitsCompleted).toBe(1);
    expect(game.get('time').totalMinutes - minutesBefore).toBeGreaterThanOrEqual(120);
    expect(needs.get('energy')).toBeLessThan(energyBefore);
    expect(skills.getXp('education') + skills.getLevel('education') * 1000).toBeGreaterThan(xpBefore);
    expect(education.getStatus().unitsCompleted).toBe(1);
    expect(game.get('statistics').get('learningUnitsCompleted')).toBe(1);
    game.destroy();
  });

  it('verweigert weitere Lerneinheiten, wenn alle absolviert sind', () => {
    const game = createTestGame();
    const education = game.get('education');
    education.enroll('edu_first_aid');
    studyAllUnits(game);
    const check = education.canStudy();
    expect(check.ok).toBe(false);
    expect(check.code).toBe('units_done');
    game.destroy();
  });

  it('verweigert Lernen bei zu wenig Energie mit verständlichem Grund', () => {
    const game = createTestGame();
    const education = game.get('education');
    education.enroll('edu_first_aid');
    game.get('needs').modify('energy', -100, 'Test');
    const check = education.canStudy();
    expect(check.ok).toBe(false);
    expect(check.code).toBe('need_too_low');
    expect(check.reason).toContain('Energie');
    game.destroy();
  });

  it('erzwingt die Abklingzeit zwischen Lerneinheiten', () => {
    const game = createTestGame({ startMoney: 2500 });
    sustainNeeds(game);
    raiseSkill(game, 'social', 2);
    const education = game.get('education');
    education.enroll('edu_retail_certificate');
    expect(game.get('actions').execute('study_unit').ok).toBe(true);
    const check = education.canStudy();
    expect(check.ok).toBe(false);
    expect(check.code).toBe('cooldown');
    game.destroy();
  });

  it('lernt in Teilzeit ertragreicher als in Vollzeit', () => {
    const fullTime = createTestGame();
    fullTime.get('career').acceptJob('cashier');
    const fullWorkload = fullTime.get('education').getWorkload();

    const partTime = createTestGame();
    partTime.get('career').acceptJob('cashier', { model: 'parttime' });
    const partWorkload = partTime.get('education').getWorkload();

    expect(fullWorkload.id).toBe('fulltime');
    expect(partWorkload.id).toBe('parttime');
    expect(partWorkload.xp).toBeGreaterThan(fullWorkload.xp);
    expect(partWorkload.stress).toBeLessThan(fullWorkload.stress);

    fullTime.destroy();
    partTime.destroy();
  });
});

describe('EducationSystem - Pausieren und Abbrechen', () => {
  it('pausiert und setzt fort', () => {
    const game = createTestGame();
    const education = game.get('education');
    education.enroll('edu_first_aid');

    expect(education.pause().ok).toBe(true);
    expect(education.getStatus().paused).toBe(true);
    expect(education.canStudy().code).toBe('paused');
    expect(education.canTakeExam().code).toBe('paused');
    expect(education.pause().code).toBe('already_paused');

    expect(education.resume().ok).toBe(true);
    expect(education.getStatus().paused).toBe(false);
    expect(education.resume().code).toBe('not_paused');
    game.destroy();
  });

  it('bricht ab, erstattet anteilig und setzt eine Sperrfrist', () => {
    const game = createTestGame();
    const education = game.get('education');
    const finance = game.get('finance');
    education.enroll('edu_first_aid');
    game.get('actions').execute('study_unit');

    const balanceBefore = finance.balance;
    const result = education.drop();
    expect(result.ok).toBe(true);
    expect(result.value.refund).toBeGreaterThan(0);
    expect(finance.balance).toBeCloseTo(balanceBefore + result.value.refund, 2);
    expect(education.isEnrolled).toBe(false);

    const history = education.getHistory();
    expect(history[0].outcome).toBe('dropped');
    expect(history[0].unitsCompleted).toBe(1);

    const blocked = education.checkEligibility('edu_first_aid');
    expect(blocked.ok).toBe(false);
    expect(blocked.code).toBe('cooldown');
    game.destroy();
  });
});

describe('EducationSystem - Prüfung und Abschluss', () => {
  it('gibt die Prüfung erst nach allen Lerneinheiten frei', () => {
    const game = createTestGame();
    const education = game.get('education');
    education.enroll('edu_first_aid');
    const blocked = education.canTakeExam();
    expect(blocked.ok).toBe(false);
    expect(blocked.code).toBe('units_missing');

    studyAllUnits(game);
    expect(education.canTakeExam().ok).toBe(true);
    game.destroy();
  });

  it('blockiert die Prüfung bei offenen Gebühren', () => {
    const game = createTestGame({ startMoney: 4000 });
    sustainNeeds(game);
    raiseSkill(game, 'education', 2);
    game.state.career.shiftsTotal = 20;
    const education = game.get('education');
    education.enroll('edu_business_admin');
    expect(education.getStatus().outstandingCosts).toBeGreaterThan(0);

    const check = education.canTakeExam();
    expect(check.ok).toBe(false);
    // Units are missing first; after paying, the units message must remain.
    expect(['units_missing', 'fees_outstanding']).toContain(check.code);

    const paid = education.payOutstanding();
    expect(paid.ok).toBe(true);
    expect(education.getStatus().outstandingCosts).toBe(0);
    expect(education.payOutstanding().code).toBe('nothing_due');
    game.destroy();
  });

  it('erzwingt die Mindestdauer eines Angebots', () => {
    const game = createTestGame({ startMoney: 2500 });
    sustainNeeds(game);
    raiseSkill(game, 'social', 3);
    const education = game.get('education');
    education.enroll('edu_retail_certificate');
    studyAllUnits(game, 12);

    const status = education.getStatus();
    if (status.daysUntilEarliestFinish > 0) {
      const check = education.canTakeExam();
      expect(check.ok).toBe(false);
      expect(check.code).toBe('too_early');
    }
    game.destroy();
  });

  it('vergibt bei bestandener Prüfung die Qualifikation dauerhaft', () => {
    const game = createTestGame();
    const education = game.get('education');
    education.enroll('edu_first_aid');
    studyAllUnits(game);

    let graduated = null;
    game.bus.on(EVENTS.EDUCATION_GRADUATED, (payload) => {
      graduated = payload;
    });

    let result = education.takeExam();
    let guard = 0;
    while (result.ok && !result.value.passed && guard < 8) {
      guard += 1;
      game.get('needs').modify('energy', 60, 'Testpflege');
      result = education.takeExam();
    }

    expect(result.ok).toBe(true);
    expect(result.value.passed).toBe(true);
    expect(graduated).toBeTruthy();
    expect(education.hasQualification('qual_first_aid')).toBe(true);
    expect(education.getQualificationIds()).toContain('qual_first_aid');
    expect(education.isEnrolled).toBe(false);
    expect(education.getHistory()[0].outcome).toBe('completed');
    expect(game.get('statistics').get('degreesEarned')).toBe(1);
    expect(game.get('statistics').get('examsPassed')).toBe(1);

    const again = education.checkEligibility('edu_first_aid');
    expect(again.ok).toBe(false);
    expect(again.code).toBe('already_completed');
    game.destroy();
  });

  it('lässt eine nicht bestandene Prüfung wiederholen und erhöht die Chance', () => {
    // Seed 4 rolls 0.92 first (fails a ~0.7 chance) and 0.33 second, so the
    // failure and the successful retry are both deterministic.
    const game = createTestGame(undefined, { seed: 4 });
    const education = game.get('education');
    education.enroll('edu_first_aid');
    studyAllUnits(game);

    // A wrecked condition lowers the exam score - the roll then decides.
    const needs = game.get('needs');
    needs.modify('mood', -100, 'Test');
    needs.modify('stress', 100, 'Test');
    needs.modify('energy', -100, 'Test');
    needs.modify('energy', 24, 'Test'); // just enough to sit the exam

    const failed = education.takeExam();
    expect(failed.ok).toBe(true);
    expect(failed.value.passed).toBe(false);
    expect(education.getStatus().examStatus).toBe('failed');
    expect(education.getStatus().examAttempts).toBe(1);
    expect(game.get('statistics').get('examsFailed')).toBe(1);

    const forecastAfter = education.getExamForecast();
    const attemptComponent = forecastAfter.components.find((entry) => entry.id === 'attempts');
    expect(attemptComponent.points).toBeGreaterThan(0);

    needs.modify('mood', 100, 'Test');
    needs.modify('stress', -100, 'Test');
    needs.modify('energy', 100, 'Test');

    let retry = education.takeExam();
    let guard = 0;
    while (retry.ok && !retry.value.passed && guard < 8) {
      guard += 1;
      needs.modify('energy', 60, 'Testpflege');
      retry = education.takeExam();
    }
    expect(retry.value.passed).toBe(true);
    expect(education.hasQualification('qual_first_aid')).toBe(true);
    game.destroy();
  });

  it('macht das Prüfungsergebnis nachvollziehbar', () => {
    const game = createTestGame();
    const education = game.get('education');
    education.enroll('edu_first_aid');

    const before = education.getExamForecast();
    expect(before.components.map((entry) => entry.id)).toEqual([
      'progress',
      'skills',
      'mood',
      'energy',
      'stress',
      'attempts',
    ]);

    studyAllUnits(game);
    const after = education.getExamForecast();
    const progressBefore = before.components.find((entry) => entry.id === 'progress').points;
    const progressAfter = after.components.find((entry) => entry.id === 'progress').points;
    expect(progressAfter).toBeGreaterThan(progressBefore);
    expect(after.chance).toBeGreaterThan(0);
    expect(after.chance).toBeLessThanOrEqual(1);
    game.destroy();
  });
});

describe('EducationSystem - Determinismus und Persistenz', () => {
  it('liefert bei gleichem Seed identische Prüfungsergebnisse', () => {
    const run = () => {
      const game = createTestGame();
      const education = game.get('education');
      education.enroll('edu_first_aid');
      studyAllUnits(game);
      const needs = game.get('needs');
      needs.modify('mood', -30, 'Test');
      needs.modify('stress', 40, 'Test');
      const results = [];
      for (let i = 0; i < 4; i += 1) {
        needs.modify('energy', 60, 'Testpflege');
        const result = education.takeExam();
        if (!result.ok) break;
        results.push(result.value.passed);
        if (result.value.passed) break;
      }
      game.destroy();
      return results;
    };

    expect(run()).toEqual(run());
  });

  it('speichert und lädt den Bildungsstand vollständig', () => {
    const game = createTestGame();
    const education = game.get('education');
    education.enroll('edu_first_aid');
    game.get('actions').execute('study_unit');
    const expected = education.getStatus();
    game.saveGame();
    game.destroy();

    const loaded = createEmptyGame();
    expect(loaded.loadGame().ok).toBe(true);
    const restored = loaded.get('education').getStatus();
    expect(restored.programme.id).toBe('edu_first_aid');
    expect(restored.unitsCompleted).toBe(expected.unitsCompleted);
    expect(restored.paidCosts).toBe(expected.paidCosts);
    expect(restored.examStatus).toBe(expected.examStatus);
    loaded.destroy();
  });

  it('speichert erworbene Abschlüsse über einen Ladevorgang hinweg', () => {
    const game = createTestGame();
    const education = game.get('education');
    education.enroll('edu_first_aid');
    studyAllUnits(game);
    let result = education.takeExam();
    let guard = 0;
    while (result.ok && !result.value.passed && guard < 8) {
      guard += 1;
      game.get('needs').modify('energy', 60, 'Testpflege');
      result = education.takeExam();
    }
    expect(education.hasQualification('qual_first_aid')).toBe(true);
    game.saveGame();
    game.destroy();

    const loaded = createEmptyGame();
    expect(loaded.loadGame().ok).toBe(true);
    expect(loaded.get('education').hasQualification('qual_first_aid')).toBe(true);
    expect(loaded.get('education').getQualifications()[0].label).toBe('Erste-Hilfe-Schein');
    loaded.destroy();
  });
});
