import { describe, it, expect } from 'vitest';
import {
  createTestGame,
  advanceToHour,
  advanceToWeekday,
  autoResolveEvents,
  earnQualification,
  raiseSkill,
  sustainNeeds,
  workShifts,
} from '../helpers.js';
import { EVENTS } from '../../src/core/events.js';
import {
  EMPLOYMENT_MODEL_COOLDOWN_DAYS,
  MINUTES_PER_DAY,
  PROMOTION_SHIFTS_REQUIRED,
  REFERENCE_MIN_SHIFTS,
} from '../../src/config/balance.js';
import { getJob, shiftHours, weeklyHours } from '../../src/data/jobs.js';
import { INTERVIEW_STEPS } from '../../src/systems/CareerSystem.js';

/** Put the player into a job without going through the RNG. */
function employ(game, jobId = 'cashier') {
  const result = game.get('career').acceptJob(jobId);
  expect(result.ok).toBe(true);
  return getJob(jobId);
}

describe('CareerSystem', () => {
  it('startet arbeitslos', () => {
    const game = createTestGame();
    expect(game.get('career').isEmployed).toBe(false);
    expect(game.get('career').getJobTitle()).toBe('Arbeitslos');
    game.destroy();
  });

  it('listet den Stellenmarkt mit Eignungsinformationen', () => {
    const game = createTestGame();
    const listings = game.get('career').getListings();
    expect(listings.length).toBeGreaterThanOrEqual(6);
    const developer = listings.find((entry) => entry.id === 'software_developer');
    expect(developer.eligible).toBe(false);
    expect(developer.missingSkills.length).toBeGreaterThan(0);
    const courier = listings.find((entry) => entry.id === 'bike_courier');
    expect(courier.eligible).toBe(true);
    game.destroy();
  });

  it('verhindert Bewerbungen ohne Qualifikation', () => {
    const game = createTestGame();
    const result = game.get('career').apply('software_developer');
    expect(result.ok).toBe(false);
    expect(result.code).toBe('missing_skills');
    game.destroy();
  });

  it('nimmt Bewerbungen an und löst sie am Folgetag auf', () => {
    const game = createTestGame();
    const career = game.get('career');
    const applied = career.apply('cashier');
    expect(applied.ok).toBe(true);
    expect(career.getPendingApplication('cashier')).toBeTruthy();

    let resolved = null;
    game.bus.on(EVENTS.CAREER_APPLICATION_RESOLVED, (payload) => {
      resolved = payload;
    });
    game.get('time').advance(2 * MINUTES_PER_DAY, { reason: 'Test' });
    expect(resolved).toBeTruthy();
    expect(['accepted', 'rejected']).toContain(resolved.application.status);
    game.destroy();
  });

  it('setzt beim Jobantritt alle Kennwerte', () => {
    const game = createTestGame();
    const job = employ(game);
    const employment = game.get('career').getCurrentEmployment();
    expect(employment.hourlyWage).toBe(job.baseHourlyWage);
    expect(employment.level).toBe(1);
    expect(employment.weeklyHours).toBe(job.schedule.days.length * job.schedule.hours);
    expect(game.get('statistics').get('jobsHeld')).toBe(1);
    game.destroy();
  });

  it('erlaubt Arbeiten nur im Schichtfenster', () => {
    const game = createTestGame();
    sustainNeeds(game);
    employ(game, 'cashier'); // Schichtbeginn 9 Uhr
    const career = game.get('career');

    advanceToHour(game, 3);
    expect(career.canWorkNow(false).ok).toBe(false);

    advanceToHour(game, 9);
    expect(career.canWorkNow(false).ok).toBe(true);

    advanceToHour(game, 20);
    expect(career.canWorkNow(false).ok).toBe(false);
    game.destroy();
  });

  it('sammelt Lohn pro Schicht und zahlt montags aus', () => {
    const game = createTestGame();
    sustainNeeds(game);
    employ(game, 'cashier');
    advanceToHour(game, 9);

    const result = game.get('actions').execute('work');
    expect(result.ok).toBe(true);
    expect(game.state.career.pendingWages).toBeGreaterThan(0);

    let paid = null;
    game.bus.on(EVENTS.CAREER_SALARY_PAID, (payload) => {
      paid = payload;
    });
    advanceToWeekday(game, 0, 9);
    expect(paid).toBeTruthy();
    expect(paid.amount).toBeGreaterThan(0);
    expect(game.state.career.pendingWages).toBe(0);
    game.destroy();
  });

  it('erhöht Erfahrung und Leistung nach einer Schicht', () => {
    const game = createTestGame();
    employ(game, 'cashier');
    const career = game.get('career');
    advanceToHour(game, 9);
    game.get('actions').execute('work');
    expect(career.state.career.shiftsTotal).toBe(1);
    expect(game.get('statistics').get('hoursWorked')).toBeGreaterThan(0);
    game.destroy();
  });

  it('senkt Zuverlässigkeit bei versäumten Schichten', () => {
    const game = createTestGame();
    employ(game, 'cashier');
    const before = game.state.career.reliability;
    let missed = false;
    game.bus.on(EVENTS.CAREER_SHIFT_MISSED, () => {
      missed = true;
    });
    game.get('time').advance(MINUTES_PER_DAY, { reason: 'Test' });
    expect(missed).toBe(true);
    expect(game.state.career.reliability).toBeLessThan(before);
    game.destroy();
  });

  it('befördert bei genügend Schichten und guter Leistung', () => {
    const game = createTestGame();
    employ(game, 'cashier');
    const career = game.get('career');
    let promoted = null;
    game.bus.on(EVENTS.CAREER_PROMOTED, (payload) => {
      promoted = payload;
    });
    game.state.career.performance = 90;
    career.addPromotionProgress(PROMOTION_SHIFTS_REQUIRED);
    expect(promoted).toBeTruthy();
    expect(career.getCurrentEmployment().level).toBe(2);
    expect(game.get('statistics').get('promotions')).toBe(1);
    game.destroy();
  });

  it('erlaubt Kündigen und zahlt Restlohn aus', () => {
    const game = createTestGame();
    employ(game, 'cashier');
    advanceToHour(game, 9);
    game.get('actions').execute('work');
    const balanceBefore = game.get('finance').balance;

    const result = game.get('career').quit();
    expect(result.ok).toBe(true);
    expect(game.get('career').isEmployed).toBe(false);
    expect(game.get('finance').balance).toBeGreaterThan(balanceBefore);
    expect(game.state.career.history.length).toBe(1);
    game.destroy();
  });

  it('lässt qualifizierte Bewerbungen zu', () => {
    const game = createTestGame();
    raiseSkill(game, 'education', 4);
    raiseSkill(game, 'social', 3);
    game.state.career.shiftsTotal = 40;
    const listing = game.get('career').getListings().find((entry) => entry.id === 'nurse');
    expect(listing.eligible).toBe(true);
    expect(listing.chance).toBeGreaterThan(0);
    game.destroy();
  });
});

describe('CareerSystem - Abschlüsse als Jobanforderung', () => {
  it('bietet mindestens sechs qualifizierte Berufe an', () => {
    const game = createTestGame();
    const qualified = game
      .get('career')
      .getListings()
      .filter((entry) => (entry.requirements.qualifications ?? []).length > 0);
    expect(qualified.length).toBeGreaterThanOrEqual(6);
    for (const job of qualified) {
      expect(job.interview).toBe(true);
      expect(job.probation).toBeTruthy();
      expect(job.baseHourlyWage).toBeGreaterThan(14);
    }
    game.destroy();
  });

  it('sperrt qualifizierte Berufe ohne den passenden Abschluss', () => {
    const game = createTestGame();
    const career = game.get('career');
    const result = career.checkEligibility('care_assistant');
    expect(result.ok).toBe(false);
    expect(result.code).toBe('missing_qualification');
    expect(result.reason).toContain('Erste-Hilfe-Schein');
    expect(career.apply('care_assistant').code).toBe('missing_qualification');
    game.destroy();
  });

  it('zeigt die konkrete Qualifikationslücke im Stellenmarkt', () => {
    const game = createTestGame();
    const listing = game.get('career').getListings().find((entry) => entry.id === 'accountant');
    expect(listing.eligible).toBe(false);
    expect(listing.missingQualifications).toHaveLength(1);
    expect(listing.missingQualifications[0].label).toBe('Kaufmännische Fachkraft');
    expect(listing.requiredQualifications[0].held).toBe(false);
    game.destroy();
  });

  it('gibt den qualifizierten Beruf nach dem Abschluss frei', () => {
    const game = createTestGame();
    autoResolveEvents(game);
    earnQualification(game, 'edu_first_aid');

    const career = game.get('career');
    const listing = career.getListings().find((entry) => entry.id === 'care_assistant');
    expect(listing.missingQualifications).toHaveLength(0);
    expect(listing.requiredQualifications[0].held).toBe(true);
    expect(listing.eligible).toBe(true);
    expect(career.checkEligibility('care_assistant').ok).toBe(true);
    game.destroy();
  });
});

describe('CareerSystem - Bewerbungsgespräch', () => {
  /** Drive one interview and return the resolved application. */
  function runInterview(game, answers) {
    const career = game.get('career');
    const events = game.get('events');
    autoResolveEvents(game, { skip: INTERVIEW_STEPS });
    earnQualification(game, 'edu_first_aid');

    expect(career.apply('care_assistant').ok).toBe(true);
    game.get('time').advance(2 * MINUTES_PER_DAY, { reason: 'Test' });

    for (const answer of answers) {
      const pending = game.state.events.pending;
      expect(pending).toBeTruthy();
      expect(INTERVIEW_STEPS).toContain(pending.eventId);
      expect(pending.choices.length).toBeGreaterThanOrEqual(3);
      expect(events.resolveChoice(answer).ok).toBe(true);
    }

    return career.getApplications().find((entry) => entry.jobId === 'care_assistant');
  }

  it('führt statt eines Würfelwurfs ein Gespräch mit Entscheidungen', () => {
    const game = createTestGame();
    const career = game.get('career');
    let started = null;
    let finished = null;
    game.bus.on(EVENTS.CAREER_INTERVIEW_STARTED, (payload) => {
      started = payload;
    });
    game.bus.on(EVENTS.CAREER_INTERVIEW_FINISHED, (payload) => {
      finished = payload;
    });

    const application = runInterview(game, ['qualification', 'questions']);

    expect(started).toBeTruthy();
    expect(started.jobId).toBe('care_assistant');
    expect(finished).toBeTruthy();
    expect(finished.score).toBeGreaterThan(0);
    expect(career.getInterview()).toBeNull();
    expect(['accepted', 'rejected']).toContain(application.status);
    expect(application.interviewScore).toBe(finished.score);
    expect(game.get('statistics').get('interviewsAttended')).toBe(1);
    game.destroy();
  });

  it('setzt den Gesprächswert aus Antworten zusammen', () => {
    const strong = createTestGame();
    const strongApplication = runInterview(strong, ['qualification', 'questions']);
    const weak = createTestGame();
    const weakApplication = runInterview(weak, ['honest', 'modest']);

    expect(strongApplication.interviewScore).toBeGreaterThan(weakApplication.interviewScore);
    strong.destroy();
    weak.destroy();
  });

  it('zeigt den Arbeitgeber im Gesprächstext', () => {
    const game = createTestGame();
    autoResolveEvents(game, { skip: INTERVIEW_STEPS });
    earnQualification(game, 'edu_first_aid');
    game.get('career').apply('care_assistant');
    game.get('time').advance(2 * MINUTES_PER_DAY, { reason: 'Test' });

    const pending = game.state.events.pending;
    expect(pending.title).toContain('Klinikum Nordlicht');
    expect(pending.body).toContain('Pflegehilfskraft');
    game.destroy();
  });

  it('rollt Bewerbungsgespräche nie zufällig aus', () => {
    const game = createTestGame();
    const candidates = game.get('events').getCandidates();
    for (const stepId of INTERVIEW_STEPS) {
      expect(candidates.some((entry) => entry.id === stepId)).toBe(false);
    }
    game.destroy();
  });
});

describe('CareerSystem - Teilzeit und Vollzeit', () => {
  it('startet in Vollzeit und wechselt in Teilzeit', () => {
    const game = createTestGame();
    const career = game.get('career');
    career.acceptJob('cashier');
    expect(career.employmentModel).toBe('fulltime');

    const fullHours = career.getCurrentEmployment().weeklyHours;
    const fullWage = career.getWeeklyWageEstimate();

    let changed = null;
    game.bus.on(EVENTS.CAREER_MODEL_CHANGED, (payload) => {
      changed = payload;
    });
    expect(career.setEmploymentModel('parttime').ok).toBe(true);
    expect(changed.model).toBe('parttime');
    expect(career.employmentModel).toBe('parttime');

    const partHours = career.getCurrentEmployment().weeklyHours;
    expect(partHours).toBeLessThan(fullHours);
    expect(career.getWeeklyWageEstimate()).toBeLessThan(fullWage);
    expect(career.getShiftHours()).toBe(shiftHours(getJob('cashier'), 'parttime'));
    game.destroy();
  });

  it('lehnt Modelle ab, die der Arbeitgeber nicht anbietet', () => {
    const game = createTestGame();
    const career = game.get('career');
    career.acceptJob('warehouse');
    const result = career.setEmploymentModel('parttime');
    expect(result.ok).toBe(false);
    expect(result.code).toBe('not_offered');
    expect(career.employmentModel).toBe('fulltime');
    game.destroy();
  });

  it('erzwingt eine Sperrfrist zwischen zwei Modellwechseln', () => {
    const game = createTestGame();
    const career = game.get('career');
    career.acceptJob('cashier');
    expect(career.setEmploymentModel('parttime').ok).toBe(true);
    const blocked = career.setEmploymentModel('fulltime');
    expect(blocked.ok).toBe(false);
    expect(blocked.code).toBe('cooldown');

    const changedDay = game.state.career.modelChangedDay;
    // Keep working so the employment survives the waiting period.
    workShifts(game, 12);
    expect(game.get('time').absoluteDay - changedDay).toBeGreaterThanOrEqual(
      EMPLOYMENT_MODEL_COOLDOWN_DAYS,
    );
    expect(career.setEmploymentModel('fulltime').ok).toBe(true);
    game.destroy();
  });

  it('zahlt in Teilzeit spürbar weniger als in Vollzeit', () => {
    const full = createTestGame();
    sustainNeeds(full);
    full.get('career').acceptJob('cashier');
    advanceToHour(full, 9);
    expect(full.get('actions').execute('work').ok).toBe(true);
    const fullWage = full.state.career.pendingWages;

    const part = createTestGame();
    sustainNeeds(part);
    part.get('career').acceptJob('cashier', { model: 'parttime' });
    advanceToHour(part, 9);
    expect(part.get('actions').execute('work').ok).toBe(true);
    const partWage = part.state.career.pendingWages;

    expect(partWage).toBeGreaterThan(0);
    expect(partWage).toBeLessThan(fullWage);
    expect(weeklyHours(getJob('cashier'), 'parttime')).toBeLessThan(
      weeklyHours(getJob('cashier'), 'fulltime'),
    );
    full.destroy();
    part.destroy();
  });

  it('bringt in Teilzeit langsamer Beförderungsfortschritt', () => {
    const game = createTestGame();
    sustainNeeds(game);
    const career = game.get('career');
    career.acceptJob('cashier', { model: 'parttime' });
    advanceToHour(game, 9);
    game.get('actions').execute('work');
    expect(game.state.career.shiftsAtLevel).toBeLessThan(1);
    expect(game.state.career.shiftsTotal).toBe(1);
    game.destroy();
  });
});

describe('CareerSystem - Probezeit', () => {
  it('startet qualifizierte Jobs mit einer Probezeit', () => {
    const game = createTestGame();
    const career = game.get('career');
    career.acceptJob('care_assistant');
    const probation = career.getProbation();
    expect(probation).toBeTruthy();
    expect(probation.requiredShifts).toBe(getJob('care_assistant').probation.shifts);
    expect(probation.shiftsDone).toBe(0);
    expect(career.getCurrentEmployment().probation).toBeTruthy();
    game.destroy();
  });

  it('lässt Einstiegsjobs ohne Probezeit starten', () => {
    const game = createTestGame();
    game.get('career').acceptJob('cashier');
    expect(game.get('career').getProbation()).toBeNull();
    game.destroy();
  });

  it('besteht die Probezeit bei guter Leistung', () => {
    const game = createTestGame();
    const career = game.get('career');
    career.acceptJob('care_assistant');

    let passed = null;
    game.bus.on(EVENTS.CAREER_PROBATION_PASSED, (payload) => {
      passed = payload;
    });

    const shifts = workShifts(game, getJob('care_assistant').probation.shifts);
    expect(shifts).toBe(getJob('care_assistant').probation.shifts);
    expect(passed).toBeTruthy();
    expect(career.getProbation()).toBeNull();
    expect(career.isEmployed).toBe(true);
    expect(game.get('statistics').get('probationsPassed')).toBe(1);
    game.destroy();
  });

  it('verlängert die Probezeit bei grenzwertiger Leistung', () => {
    const game = createTestGame();
    const career = game.get('career');
    const contract = getJob('care_assistant').probation;
    career.acceptJob('care_assistant');

    let extended = null;
    game.bus.on(EVENTS.CAREER_PROBATION_EXTENDED, (payload) => {
      extended = payload;
    });

    workShifts(game, contract.shifts - 1);
    // Land the performance just below the target for the final shift.
    const current = career.getCurrentEmployment().performance;
    career.modifyPerformance(33 - current);
    workShifts(game, 1);

    expect(extended).toBeTruthy();
    expect(career.getProbation().extended).toBe(true);
    expect(career.getProbation().requiredShifts).toBeGreaterThan(contract.shifts);
    expect(career.isEmployed).toBe(true);
    game.destroy();
  });

  it('beendet das Arbeitsverhältnis bei zu vielen versäumten Schichten', () => {
    const game = createTestGame();
    const career = game.get('career');
    career.acceptJob('care_assistant');

    let failed = null;
    game.bus.on(EVENTS.CAREER_PROBATION_FAILED, (payload) => {
      failed = payload;
    });

    const maxMissed = getJob('care_assistant').probation.maxMissedShifts;
    game.get('time').advance((maxMissed + 2) * MINUTES_PER_DAY, { reason: 'Test' });

    expect(failed).toBeTruthy();
    expect(career.isEmployed).toBe(false);
    expect(game.state.career.history[0].reason).toBe('Probezeit nicht bestanden');
    game.destroy();
  });
});

describe('CareerSystem - Arbeitszeugnisse', () => {
  it('stellt nach genügend Schichten ein Zeugnis aus', () => {
    const game = createTestGame();
    const career = game.get('career');
    career.acceptJob('cashier');

    let issued = null;
    game.bus.on(EVENTS.CAREER_REFERENCE_ISSUED, (payload) => {
      issued = payload;
    });

    expect(workShifts(game, REFERENCE_MIN_SHIFTS)).toBe(REFERENCE_MIN_SHIFTS);
    expect(career.quit().ok).toBe(true);

    expect(issued).toBeTruthy();
    const references = career.getReferences();
    expect(references).toHaveLength(1);
    expect(references[0].employerName).toBe('NordMarkt');
    expect(references[0].jobTitle).toBeTruthy();
    expect(references[0].shifts).toBe(REFERENCE_MIN_SHIFTS);
    expect(references[0].endedDay).toBeGreaterThanOrEqual(references[0].startedDay);
    expect(references[0].grade).toBeGreaterThanOrEqual(1);
    expect(references[0].gradeLabel).toBeTruthy();
    expect(game.get('statistics').get('referencesEarned')).toBe(1);
    game.destroy();
  });

  it('stellt bei zu kurzer Beschäftigung kein Zeugnis aus', () => {
    const game = createTestGame();
    sustainNeeds(game);
    const career = game.get('career');
    career.acceptJob('cashier');
    advanceToHour(game, 9);
    game.get('actions').execute('work');
    career.quit();
    expect(career.getReferences()).toHaveLength(0);
    game.destroy();
  });

  it('verbessert mit einem Zeugnis die Bewerbungschance', () => {
    const game = createTestGame();
    const career = game.get('career');
    const chanceBefore = career.getApplicationChance('sales_associate');
    expect(career.getReferenceBonus()).toBe(0);

    career.acceptJob('cashier');
    workShifts(game, REFERENCE_MIN_SHIFTS);
    career.quit();

    expect(career.getBestReference()).toBeTruthy();
    expect(career.getReferenceBonus()).toBeGreaterThan(0);
    expect(career.getApplicationChance('sales_associate')).toBeGreaterThan(chanceBefore);
    game.destroy();
  });

  it('deckelt das Zeugnis nach einer Kündigung durch den Arbeitgeber', () => {
    const game = createTestGame();
    const career = game.get('career');
    career.acceptJob('cashier');
    workShifts(game, REFERENCE_MIN_SHIFTS);

    // Drive reliability down until the employer terminates the contract.
    let guard = 0;
    while (career.isEmployed && guard < 20) {
      guard += 1;
      career.modifyReliability(-25);
    }
    expect(career.isEmployed).toBe(false);
    const reference = career.getBestReference();
    expect(reference).toBeTruthy();
    expect(reference.score).toBeLessThanOrEqual(45);
    game.destroy();
  });
});
