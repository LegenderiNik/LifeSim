import { describe, it, expect } from 'vitest';
import { createTestGame, createEmptyGame, advanceHours, advanceToHour } from '../helpers.js';
import { validateSaveState } from '../../src/services/SaveService.js';
import { migrate, MIGRATIONS, reconcileWithDefaults } from '../../src/services/migrations.js';
import { SAVE_VERSION, STORAGE_KEYS } from '../../src/config/version.js';

/** Fields that only exist from save version 2 on. */
const V2_CAREER_FIELDS = [
  'shiftsAtJob',
  'missedShiftsAtJob',
  'employmentModel',
  'modelChangedDay',
  'probation',
  'references',
  'interview',
];
const V2_STATISTICS_FIELDS = [
  'programmesStarted',
  'learningUnitsCompleted',
  'examsPassed',
  'examsFailed',
  'degreesEarned',
  'educationSpending',
  'interviewsAttended',
  'probationsPassed',
  'referencesEarned',
];

/**
 * Build an authentic version 1 payload from a played game by stripping every
 * field that v0.1.0 did not know. The result is byte-for-byte the shape an old
 * save has in a player's browser.
 *
 * @param {import('../../src/core/Game.js').Game} game
 */
function buildV1Payload(game) {
  const state = structuredClone(game.state.toJSON());
  delete state.education;
  for (const key of V2_CAREER_FIELDS) delete state.career[key];
  for (const key of V2_STATISTICS_FIELDS) delete state.statistics[key];
  for (const application of state.career.applications) delete application.kind;
  state.meta.saveVersion = 1;
  state.meta.gameVersion = '0.1.0';

  return {
    saveVersion: 1,
    gameVersion: '0.1.0',
    savedAt: Date.now(),
    summary: {
      name: `${state.player.firstName} ${state.player.lastName}`,
      age: state.player.age,
      balance: state.finance.balance,
      job: 'Kassierer:in',
      dateLabel: '',
      absoluteDay: 0,
    },
    state,
  };
}

/** Play a short but varied v0.1.0 session and return its v1 payload. */
function createV1Save() {
  const game = createTestGame({ firstName: 'Alt', lastName: 'Spielstand' });
  game.get('career').acceptJob('cashier');
  advanceToHour(game, 9);
  game.get('actions').execute('work');
  game.get('inventory').add('item_laptop', 1, 'Test');
  game.get('skills').addXp('technology', 400, { reason: 'Test' });
  game.get('relationships').meet('npc_mila');
  game.get('finance').charge(42.5, { description: 'Test', category: 'shopping' });
  advanceHours(game, 20);

  const payload = buildV1Payload(game);
  const snapshot = structuredClone(game.state.toJSON());
  game.destroy();
  return { payload, snapshot };
}

describe('SaveService', () => {
  it('speichert und meldet einen vorhandenen Spielstand', () => {
    const game = createTestGame();
    expect(game.saves.hasSave()).toBe(true); // Autosave beim Spielstart
    const result = game.saveGame();
    expect(result.ok).toBe(true);
    game.destroy();
  });

  it('erstellt eine Zusammenfassung für das Hauptmenü', () => {
    const game = createTestGame({ firstName: 'Lena', lastName: 'Sommer' });
    game.saveGame();
    const summary = game.saves.getSummary();
    expect(summary.name).toBe('Lena Sommer');
    expect(summary.age).toBe(18);
    expect(summary.saveVersion).toBe(SAVE_VERSION);
    game.destroy();
  });

  it('lädt einen Spielstand mit identischem Zustand', () => {
    const game = createTestGame();
    advanceHours(game, 30);
    game.get('finance').charge(100, { description: 'Test', category: 'shopping' });
    const expectedMinutes = game.get('time').totalMinutes;
    const expectedBalance = game.get('finance').balance;
    const expectedHunger = game.get('needs').get('hunger');
    game.saveGame();
    game.destroy();

    const loaded = createEmptyGame();
    const result = loaded.loadGame();
    expect(result.ok).toBe(true);
    expect(loaded.get('time').totalMinutes).toBe(expectedMinutes);
    expect(loaded.get('finance').balance).toBe(expectedBalance);
    expect(loaded.get('needs').get('hunger')).toBeCloseTo(expectedHunger, 5);
    loaded.destroy();
  });

  it('stellt Inventar, Skills und Beziehungen wieder her', () => {
    const game = createTestGame();
    game.get('inventory').add('item_laptop', 1, 'Test');
    game.get('skills').addXp('technology', 400, { reason: 'Test' });
    game.get('relationships').meet('npc_mila');
    game.saveGame();
    const technologyLevel = game.get('skills').getLevel('technology');
    game.destroy();

    const loaded = createEmptyGame();
    loaded.loadGame();
    expect(loaded.get('inventory').has('item_laptop')).toBe(true);
    expect(loaded.get('skills').getLevel('technology')).toBe(technologyLevel);
    expect(loaded.get('relationships').knows('npc_mila')).toBe(true);
    loaded.destroy();
  });

  it('löscht Spielstände', () => {
    const game = createTestGame();
    game.saveGame();
    expect(game.saves.hasSave()).toBe(true);
    game.saves.deleteSave();
    expect(game.saves.hasSave()).toBe(false);
    game.destroy();
  });

  it('meldet fehlende Spielstände sauber', () => {
    const game = createEmptyGame();
    const result = game.loadGame();
    expect(result.ok).toBe(false);
    expect(result.code).toBe('not_found');
    game.destroy();
  });

  it('lehnt beschädigte Spielstände ab, ohne das Spiel zu zerstören', () => {
    const game = createTestGame();
    globalThis.localStorage.setItem(STORAGE_KEYS.SAVE, '{ kein valides json');
    const result = game.loadGame();
    expect(result.ok).toBe(false);
    expect(result.code).toBe('corrupt');
    expect(game.isRunning).toBe(true);
    game.destroy();
  });

  it('lehnt Spielstände aus neueren Versionen ab', () => {
    const game = createTestGame();
    globalThis.localStorage.setItem(
      STORAGE_KEYS.SAVE,
      JSON.stringify({ saveVersion: SAVE_VERSION + 5, state: {} }),
    );
    const result = game.loadGame();
    expect(result.ok).toBe(false);
    expect(result.code).toBe('too_new');
    game.destroy();
  });

  it('lehnt Spielstände mit fehlenden Bereichen ab', () => {
    const game = createTestGame();
    globalThis.localStorage.setItem(
      STORAGE_KEYS.SAVE,
      JSON.stringify({ saveVersion: SAVE_VERSION, state: { player: {} } }),
    );
    const result = game.loadGame();
    expect(result.ok).toBe(false);
    game.destroy();
  });

  it('respektiert die Autosave-Einstellung', () => {
    const game = createTestGame();
    game.settings.set('autosave', false);
    const result = game.saves.autosave('Test');
    expect(result.ok).toBe(false);
    expect(result.code).toBe('disabled');
    game.destroy();
  });

  it('autospeichert beim Tageswechsel', () => {
    const game = createTestGame();
    game.saves.deleteSave();
    expect(game.saves.hasSave()).toBe(false);
    advanceHours(game, 25);
    expect(game.saves.hasSave()).toBe(true);
    game.destroy();
  });
});

describe('Save-Validierung und Migration', () => {
  it('erkennt ungültige Zustände', () => {
    expect(validateSaveState(null).ok).toBe(false);
    expect(validateSaveState({}).ok).toBe(false);
  });

  it('akzeptiert die aktuelle Save-Version ohne Migration', () => {
    const result = migrate({ saveVersion: SAVE_VERSION, state: {} });
    expect(result.ok).toBe(true);
    expect(result.value.appliedMigrations).toEqual([]);
  });

  it('meldet fehlende Migrationen für alte Versionen', () => {
    const result = migrate({ saveVersion: 0, state: {} });
    expect(result.ok).toBe(false);
    expect(result.code).toBe('missing_migration');
  });

  it('ergänzt fehlende Felder aus dem Standardzustand', () => {
    const reconciled = reconcileWithDefaults({ player: { firstName: 'A' } });
    expect(reconciled.needs).toBeTruthy();
    expect(reconciled.finance).toBeTruthy();
    expect(reconciled.player.firstName).toBe('A');
    expect(reconciled.player.age).toBe(18);
  });
});

describe('Migration von Save-Version 1 auf 2', () => {
  it('stellt eine Migration für Version 1 bereit', () => {
    expect(typeof MIGRATIONS[1]).toBe('function');
    expect(SAVE_VERSION).toBe(2);
  });

  it('hebt einen echten v1-Spielstand ohne education-Slice auf Version 2', () => {
    const { payload } = createV1Save();
    expect(payload.state.education).toBeUndefined();

    const result = migrate(payload);
    expect(result.ok).toBe(true);
    expect(result.value.appliedMigrations).toEqual([1]);
    expect(result.value.version).toBe(2);
    expect(result.value.data.saveVersion).toBe(2);
    expect(result.value.data.state.education).toBeTruthy();
    expect(result.value.data.state.education.current).toBeNull();
    expect(result.value.data.state.education.qualifications).toEqual([]);
    expect(result.value.data.state.education.history).toEqual([]);
  });

  it('lädt einen v1-Spielstand und erhält alle vorhandenen Daten', () => {
    const { payload, snapshot } = createV1Save();
    globalThis.localStorage.setItem(STORAGE_KEYS.SAVE, JSON.stringify(payload));

    const game = createEmptyGame();
    const loadResult = game.saves.load();
    expect(loadResult.ok).toBe(true);
    expect(loadResult.value.appliedMigrations).toEqual([1]);

    expect(game.loadGame().ok).toBe(true);
    const state = game.state;

    // Spieler, Zeit, Geld, Karriere, Wohnung, Inventar, Skills, Beziehungen,
    // Ereignisse, Statistiken, Ziele und RNG bleiben vollständig erhalten.
    expect(state.player.firstName).toBe('Alt');
    expect(state.player.lastName).toBe('Spielstand');
    expect(state.player.age).toBe(snapshot.player.age);
    expect(game.get('time').totalMinutes).toBe(snapshot.time.totalMinutes);
    expect(game.get('finance').balance).toBe(snapshot.finance.balance);
    expect(state.finance.transactions.length).toBe(snapshot.finance.transactions.length);
    expect(state.career.jobId).toBe('cashier');
    expect(state.career.shiftsTotal).toBe(snapshot.career.shiftsTotal);
    expect(state.career.pendingWages).toBe(snapshot.career.pendingWages);
    expect(state.housing.apartmentId).toBe(snapshot.housing.apartmentId);
    expect(game.get('inventory').has('item_laptop')).toBe(true);
    expect(game.get('skills').getLevel('technology')).toBe(
      snapshot.skills.levels.technology.level,
    );
    expect(game.get('relationships').knows('npc_mila')).toBe(true);
    expect(state.events.log.length).toBe(snapshot.events.log.length);
    expect(state.statistics.hoursWorked).toBe(snapshot.statistics.hoursWorked);
    expect(Object.keys(state.goals.entries).length).toBeGreaterThan(0);
    expect(state.rng.toJSON()).toEqual(snapshot.rng);

    game.destroy();
  });

  it('initialisiert das Bildungssystem nach der Migration korrekt', () => {
    const { payload } = createV1Save();
    globalThis.localStorage.setItem(STORAGE_KEYS.SAVE, JSON.stringify(payload));

    const game = createEmptyGame();
    expect(game.loadGame().ok).toBe(true);
    const education = game.get('education');

    expect(education.isEnrolled).toBe(false);
    expect(education.getStatus()).toBeNull();
    expect(education.getQualifications()).toEqual([]);
    expect(education.getProgrammes().length).toBeGreaterThanOrEqual(8);
    expect(education.getProgrammes().find((entry) => entry.id === 'edu_first_aid').eligible).toBe(
      true,
    );
    expect(game.get('statistics').get('degreesEarned')).toBe(0);
    game.destroy();
  });

  it('ergänzt die neuen Karrierefelder ohne die Anstellung zu verändern', () => {
    const { payload, snapshot } = createV1Save();
    globalThis.localStorage.setItem(STORAGE_KEYS.SAVE, JSON.stringify(payload));

    const game = createEmptyGame();
    expect(game.loadGame().ok).toBe(true);
    const career = game.get('career');

    expect(career.isEmployed).toBe(true);
    expect(career.employmentModel).toBe('fulltime');
    // Old employments were permanent - the migration must not invent a probation.
    expect(career.getProbation()).toBeNull();
    expect(career.getReferences()).toEqual([]);
    expect(career.getInterview()).toBeNull();
    expect(game.state.career.shiftsAtJob).toBe(snapshot.career.shiftsTotal);
    expect(game.state.career.missedShiftsAtJob).toBe(0);
    game.destroy();
  });

  it('speichert nach der Migration wieder als Version 2', () => {
    const { payload } = createV1Save();
    globalThis.localStorage.setItem(STORAGE_KEYS.SAVE, JSON.stringify(payload));

    const game = createEmptyGame();
    expect(game.loadGame().ok).toBe(true);
    expect(game.saveGame().ok).toBe(true);

    const stored = JSON.parse(globalThis.localStorage.getItem(STORAGE_KEYS.SAVE));
    expect(stored.saveVersion).toBe(2);
    expect(stored.gameVersion).toBe('0.2.0');
    expect(stored.state.education).toBeTruthy();

    // Der migrierte Stand lädt danach ohne weitere Migration.
    const reload = createEmptyGame();
    const result = reload.saves.load();
    expect(result.ok).toBe(true);
    expect(result.value.appliedMigrations).toEqual([]);
    reload.destroy();
    game.destroy();
  });

  it('lässt sich nach der Migration normal weiterspielen', () => {
    const { payload } = createV1Save();
    globalThis.localStorage.setItem(STORAGE_KEYS.SAVE, JSON.stringify(payload));

    const game = createEmptyGame();
    expect(game.loadGame().ok).toBe(true);
    game.pause();

    const balanceBefore = game.get('finance').balance;
    const enrolled = game.get('education').enroll('edu_first_aid');
    expect(enrolled.ok).toBe(true);
    expect(game.get('finance').balance).toBeLessThan(balanceBefore);

    const studied = game.get('actions').execute('study_unit');
    expect(studied.ok).toBe(true);
    expect(game.get('education').getStatus().unitsCompleted).toBe(1);

    advanceHours(game, 12);
    expect(game.get('player').isAlive).not.toBe(false);
    game.destroy();
  });

  it('zerstört bei einer fehlgeschlagenen Migration das laufende Spiel nicht', () => {
    const game = createTestGame();
    const minutesBefore = game.get('time').totalMinutes;
    globalThis.localStorage.setItem(
      STORAGE_KEYS.SAVE,
      JSON.stringify({ saveVersion: 0, state: { player: { firstName: 'X' } } }),
    );

    const result = game.loadGame();
    expect(result.ok).toBe(false);
    expect(result.code).toBe('missing_migration');
    expect(game.isRunning).toBe(true);
    expect(game.get('time').totalMinutes).toBe(minutesBefore);
    expect(game.state.player.firstName).toBe('Test');
    game.destroy();
  });

  it('lehnt einen zu neuen Spielstand weiterhin ab', () => {
    const game = createTestGame();
    globalThis.localStorage.setItem(
      STORAGE_KEYS.SAVE,
      JSON.stringify({ saveVersion: SAVE_VERSION + 1, state: {} }),
    );
    const result = game.loadGame();
    expect(result.ok).toBe(false);
    expect(result.code).toBe('too_new');
    expect(game.isRunning).toBe(true);
    game.destroy();
  });

  it('lehnt einen v1-Spielstand mit zerstörten Daten ab', () => {
    const { payload } = createV1Save();
    payload.state.time.totalMinutes = 'kaputt';

    const game = createTestGame();
    globalThis.localStorage.setItem(STORAGE_KEYS.SAVE, JSON.stringify(payload));
    const result = game.loadGame();
    expect(result.ok).toBe(false);
    expect(result.code).toBe('invalid_time');
    expect(game.isRunning).toBe(true);
    game.destroy();
  });

  it('behält den bestehenden Speicherschlüssel bei', () => {
    expect(STORAGE_KEYS.SAVE).toBe('lifesim.save.v1');
  });
});
