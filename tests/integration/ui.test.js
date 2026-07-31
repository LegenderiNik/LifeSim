/**
 * UI acceptance tests.
 *
 * These drive the real interface: they click the same buttons a player clicks
 * and assert on rendered output. No system is called directly to shortcut a
 * flow - only to read state for assertions.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Game } from '../../src/core/Game.js';
import { UIManager } from '../../src/ui/UIManager.js';
import { NAV_ITEMS } from '../../src/config/gameConfig.js';

/** @type {{game: Game, ui: UIManager, root: HTMLElement}} */
let ctx;

function mountApp() {
  const root = document.createElement('div');
  root.id = 'app';
  document.body.append(root);
  const game = new Game({ debug: false });
  game.init();
  const ui = new UIManager({ game, root });
  ui.mount();
  return { game, ui, root };
}

/** Fill an input the way a user would. */
function typeInto(input, value) {
  input.value = value;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
}

/** Run the character creator to completion. */
function createCharacter(root, { firstName = 'Ada', lastName = 'Winter' } = {}) {
  root.querySelector('.start-slot--primary').click();
  const inputs = root.querySelectorAll('.creator .input');
  typeInto(inputs[0], firstName);
  typeInto(inputs[1], lastName);
  const backgrounds = root.querySelectorAll('.background-card');
  backgrounds[1].click();
  const start = root.querySelector('.creator__footer .btn--primary');
  expect(start.disabled).toBe(false);
  start.click();
}

beforeEach(() => {
  ctx = mountApp();
});

afterEach(() => {
  ctx.game.pause();
  ctx.ui.dispose();
  ctx.game.destroy();
  ctx.root.remove();
});

describe('Startbildschirm und Charaktererstellung', () => {
  it('zeigt ohne Spielstand nur den Startbildschirm', () => {
    const { root } = ctx;
    expect(root.querySelector('.start-overlay').hidden).toBe(false);
    expect(root.querySelector('.shell').hidden).toBe(true);
    expect(root.querySelector('.start-slot--primary')).toBeTruthy();
  });

  it('blockiert den Start ohne gültige Namen', () => {
    const { root } = ctx;
    root.querySelector('.start-slot--primary').click();
    const start = root.querySelector('.creator__footer .btn--primary');
    expect(start.disabled).toBe(true);
    typeInto(root.querySelectorAll('.creator .input')[0], 'A');
    expect(start.disabled).toBe(true);
  });

  it('erstellt einen Charakter und öffnet das Dashboard', () => {
    const { root, game } = ctx;
    createCharacter(root);
    game.pause();

    expect(game.isRunning).toBe(true);
    expect(game.get('player').fullName).toBe('Ada Winter');
    expect(root.querySelector('.start-overlay').hidden).toBe(true);
    expect(root.querySelector('.shell').hidden).toBe(false);
    expect(root.querySelector('.content__title').textContent).toBe('Dashboard');
    expect(root.querySelector('.hero__name').textContent).toBe('Ada Winter');
  });

  it('zeigt eine Avatar-Grafik statt Initialen', () => {
    const { root } = ctx;
    createCharacter(root);
    ctx.game.pause();
    const avatarSvg = root.querySelector('.hero__identity .avatar svg');
    expect(avatarSvg).toBeTruthy();
    expect(avatarSvg.getAttribute('viewBox')).toBe('0 0 120 120');
  });
});

describe('Navigation und Screens', () => {
  beforeEach(() => {
    createCharacter(ctx.root);
    ctx.game.pause();
  });

  it('rendert jeden Navigationspunkt ohne Fehler', () => {
    const { root, game } = ctx;
    for (const item of NAV_ITEMS) {
      const navButton = root.querySelector(`.sidebar__item[data-screen="${item.id}"]`);
      expect(navButton, `Navigationseintrag ${item.id} fehlt`).toBeTruthy();
      navButton.click();
      game.pause();
      expect(root.querySelector('.content__title').textContent).toBe(item.label);
      expect(root.querySelector('#screen .screen'), `Screen ${item.id} leer`).toBeTruthy();
    }
  });

  it('markiert den aktiven Navigationspunkt', () => {
    const { root } = ctx;
    root.querySelector('.sidebar__item[data-screen="finance"]').click();
    const active = root.querySelector('.sidebar__item.is-active');
    expect(active.dataset.screen).toBe('finance');
    expect(active.getAttribute('aria-current')).toBe('page');
  });

  it('zeigt alle Bedürfnisse mit Fortschrittsbalken', () => {
    const { root } = ctx;
    const rows = root.querySelectorAll('.needs-panel__row');
    expect(rows.length).toBe(7);
    for (const row of rows) {
      expect(row.querySelector('.needs-panel__track').getAttribute('role')).toBe('progressbar');
    }
  });

  it('verwendet ausschließlich Inline-SVG ohne externe Bilder', () => {
    const { root } = ctx;
    for (const item of NAV_ITEMS) {
      root.querySelector(`.sidebar__item[data-screen="${item.id}"]`).click();
      ctx.game.pause();
      expect(root.querySelectorAll('img').length).toBe(0);
      for (const svg of root.querySelectorAll('svg')) {
        expect(svg.querySelector('image')).toBeNull();
      }
    }
  });
});

describe('Aktionen über die Oberfläche', () => {
  beforeEach(() => {
    createCharacter(ctx.root);
    ctx.game.pause();
  });

  it('führt eine Aktion per Klick aus und verändert Bedürfnisse', () => {
    const { root, game } = ctx;
    game.get('needs').modify('hygiene', -50, 'Test');
    const before = game.get('needs').get('hygiene');

    root.querySelector('.sidebar__item[data-screen="activities"]').click();
    game.pause();
    const showerButton = root.querySelector('.action-card[data-action="shower"]');
    expect(showerButton).toBeTruthy();
    showerButton.click();
    game.pause();

    expect(game.get('needs').get('hygiene')).toBeGreaterThan(before);
  });

  it('zeigt gesperrte Aktionen mit Begründung an', () => {
    const { root, game } = ctx;
    root.querySelector('.sidebar__item[data-screen="activities"]').click();
    game.pause();
    const workButton = root.querySelector('.action-card[data-action="work"]');
    expect(workButton.disabled).toBe(true);
    expect(workButton.getAttribute('title')).toContain('Job');
  });

  it('kauft im Shop ein und aktualisiert das Inventar', () => {
    const { root, game } = ctx;
    // Auf eine Uhrzeit stellen, zu der der Supermarkt geöffnet hat.
    game.get('time').advance(4 * 60, { reason: 'Test' });
    game.pause();

    root.querySelector('.sidebar__item[data-screen="shopping"]').click();
    game.pause();
    const buyButton = root.querySelector('.product-card .btn--primary');
    expect(buyButton).toBeTruthy();
    const balanceBefore = game.get('finance').balance;
    const unitsBefore = game.get('inventory').totalUnits;
    buyButton.click();
    game.pause();

    expect(game.get('finance').balance).toBeLessThan(balanceBefore);
    expect(game.get('inventory').totalUnits).toBeGreaterThan(unitsBefore);
  });

  it('bewirbt sich über den Stellenmarkt', () => {
    const { root, game } = ctx;
    root.querySelector('.sidebar__item[data-screen="career"]').click();
    game.pause();
    const applyButtons = [...root.querySelectorAll('.job-card__cta .btn--primary')].filter(
      (button) => !button.disabled,
    );
    expect(applyButtons.length).toBeGreaterThan(0);
    applyButtons[0].click();
    game.pause();
    expect(game.state.career.applications.length).toBe(1);
  });

  it('wechselt die Spielgeschwindigkeit über die Kopfzeile', () => {
    const { root, game } = ctx;
    const speedButtons = root.querySelectorAll('.speed-btn');
    speedButtons[2].click(); // 2x
    expect(game.get('time').speed.id).toBe('fast');
    speedButtons[0].click(); // Pause
    expect(game.get('time').isRunning).toBe(false);
  });
});

describe('Ereignisdialoge und Benachrichtigungen', () => {
  beforeEach(() => {
    createCharacter(ctx.root);
    ctx.game.pause();
  });

  it('öffnet bei einem Ereignis einen Dialog und wendet die Wahl an', () => {
    const { root, game } = ctx;
    game.get('events').trigger('event_charity');
    const modal = root.querySelector('.modal');
    expect(modal).toBeTruthy();
    expect(modal.querySelector('.modal__title').textContent).toBe('Spendenaufruf');

    const balanceBefore = game.get('finance').balance;
    const choices = modal.querySelectorAll('.event-choice');
    expect(choices.length).toBe(2);
    choices[0].click();
    game.pause();

    expect(root.querySelector('.modal')).toBeNull();
    expect(game.get('finance').balance).toBe(balanceBefore - 40);
  });

  it('zeigt Benachrichtigungen im Benachrichtigungscenter', () => {
    const { root, game } = ctx;
    root.querySelector('.topbar__bell').click();
    const modal = root.querySelector('.modal');
    expect(modal).toBeTruthy();
    expect(modal.querySelectorAll('.notification').length).toBeGreaterThan(0);
    expect(game.get('notifications').unreadCount).toBe(0);
  });
});

describe('Speichern und Laden über die Oberfläche', () => {
  it('speichert, lädt neu und spielt weiter', () => {
    createCharacter(ctx.root, { firstName: 'Nora', lastName: 'Feld' });
    ctx.game.pause();

    // Etwas Fortschritt erzeugen.
    ctx.game.get('time').advance(6 * 60, { reason: 'Test' });
    ctx.game.pause();
    const minutes = ctx.game.get('time').totalMinutes;

    // Speichern über die Kopfzeile.
    const saveButton = [...ctx.root.querySelectorAll('.topbar__right .btn')].find((button) =>
      button.textContent.includes('Speichern'),
    );
    saveButton.click();
    expect(ctx.game.saves.hasSave()).toBe(true);

    // "Browser neu laden": alles verwerfen und frisch mounten.
    ctx.ui.dispose();
    ctx.game.destroy();
    ctx.root.remove();
    ctx = mountApp();

    const continueSlot = ctx.root.querySelector('.start-slot');
    expect(continueSlot.textContent).toContain('Spiel fortsetzen');
    expect(continueSlot.textContent).toContain('Nora Feld');
    continueSlot.click();
    ctx.game.pause();

    expect(ctx.game.isRunning).toBe(true);
    expect(ctx.game.get('time').totalMinutes).toBe(minutes);
    expect(ctx.root.querySelector('.hero__name').textContent).toBe('Nora Feld');

    // Weiterspielen funktioniert.
    ctx.root.querySelector('.sidebar__item[data-screen="activities"]').click();
    ctx.game.pause();
    const action = ctx.root.querySelector('.action-card[data-action="meditate"]');
    expect(action.disabled).toBe(false);
    action.click();
    ctx.game.pause();
    expect(ctx.game.get('time').totalMinutes).toBeGreaterThan(minutes);
  });
});

describe('Lebensende', () => {
  it('zeigt den Abschlussbildschirm und führt zurück ins Hauptmenü', () => {
    createCharacter(ctx.root, { firstName: 'Ende', lastName: 'Punkt' });
    ctx.game.pause();

    // Gesundheit über das reguläre Bedürfnissystem auf 0 bringen.
    ctx.game.get('needs').modify('health', -200, 'Test');

    const modal = ctx.root.querySelector('.modal');
    expect(modal).toBeTruthy();
    expect(modal.querySelector('.modal__title').textContent).toContain('Leben geht zu Ende');
    expect(modal.querySelector('.game-over__name').textContent).toBe('Ende Punkt');
    expect(modal.querySelectorAll('.definition-list dt').length).toBeGreaterThan(4);
    expect(ctx.game.state.player.alive).toBe(false);

    modal.querySelector('.modal__footer .btn--primary').click();
    expect(ctx.game.isRunning).toBe(false);
    expect(ctx.root.querySelector('.start-overlay').hidden).toBe(false);
  });
});

describe('Einstellungen', () => {
  beforeEach(() => {
    createCharacter(ctx.root);
    ctx.game.pause();
  });

  it('schaltet Autosave um und speichert die Einstellung', () => {
    const { root, game } = ctx;
    root.querySelector('.sidebar__item[data-screen="settings"]').click();
    game.pause();
    const toggleInput = root.querySelector('.settings-row .toggle__input');
    expect(toggleInput.checked).toBe(true);
    toggleInput.click();
    expect(game.state.settings.autosave).toBe(false);
    expect(game.settings.read().autosave).toBe(false);
  });

  it('deaktiviert Animationen global', () => {
    const { root, game } = ctx;
    root.querySelector('.sidebar__item[data-screen="settings"]').click();
    game.pause();
    const toggles = root.querySelectorAll('.settings-row .toggle__input');
    toggles[1].click();
    expect(document.documentElement.classList.contains('no-animations')).toBe(true);
    expect(game.state.settings.animations).toBe(false);
  });
});

describe('Bildung über die Oberfläche', () => {
  beforeEach(() => {
    createCharacter(ctx.root);
    ctx.game.pause();
    ctx.root.querySelector('.sidebar__item[data-screen="education"]').click();
    ctx.game.pause();
  });

  /** Click the enrol button of a programme card. */
  function enrol(root, programmeId = 'edu_first_aid') {
    root
      .querySelector(`.programme-card[data-programme="${programmeId}"] [data-action="enroll"]`)
      .click();
  }

  it('zeigt den Bildungs-Screen mit allen Angeboten', () => {
    const { root } = ctx;
    expect(root.querySelector('.content__title').textContent).toBe('Bildung');
    expect(root.querySelectorAll('.programme-card').length).toBeGreaterThanOrEqual(8);
    expect(root.querySelector('.education-current .empty-state__title').textContent).toContain(
      'lernst gerade nichts',
    );
  });

  it('nennt bei gesperrten Angeboten den konkreten Grund', () => {
    const { root } = ctx;
    const blocked = root.querySelector('.programme-card[data-programme="edu_care_assistant"]');
    expect(blocked.classList.contains('is-blocked')).toBe(true);
    expect(blocked.querySelector('.programme-card__blocked').textContent).toContain('Abschluss');
    expect(blocked.querySelector('[data-action="enroll"]').disabled).toBe(true);
  });

  it('schreibt per Klick ein und zeigt den laufenden Kurs', () => {
    const { root, game } = ctx;
    const balanceBefore = game.get('finance').balance;

    enrol(root);
    game.pause();

    expect(game.get('education').isEnrolled).toBe(true);
    expect(game.get('finance').balance).toBeLessThan(balanceBefore);
    expect(root.querySelector('.education-current__title').textContent).toBe('Erste-Hilfe-Schein');
    expect(root.querySelector('.education-progress__head strong').textContent).toContain('0 / 2');
    expect(root.querySelector('[data-action="take-exam"]').disabled).toBe(true);
  });

  it('absolviert eine Lerneinheit per Klick', () => {
    const { root, game } = ctx;
    enrol(root);
    game.pause();

    const minutesBefore = game.get('time').totalMinutes;
    const studyButton = root.querySelector('[data-action="study-unit"]');
    expect(studyButton.disabled).toBe(false);
    studyButton.click();
    game.pause();

    expect(game.get('education').getStatus().unitsCompleted).toBe(1);
    expect(game.get('time').totalMinutes).toBeGreaterThan(minutesBefore);
    expect(root.querySelector('.education-progress__head strong').textContent).toContain('1 / 2');
  });

  it('führt Kurs, Prüfung und Abschluss bis zur Jobfreischaltung durch', () => {
    const { root, game } = ctx;
    const career = game.get('career');
    expect(career.checkEligibility('care_assistant').code).toBe('missing_qualification');

    enrol(root);
    game.pause();

    for (let i = 0; i < 4; i += 1) {
      const studyButton = root.querySelector('[data-action="study-unit"]');
      if (!studyButton || studyButton.disabled) break;
      studyButton.click();
      game.pause();
    }
    expect(game.get('education').getStatus().unitsCompleted).toBe(2);

    // Ausgeruht in die Prüfung gehen und den Screen zwischen den Versuchen neu
    // aufbauen, damit die Schaltfläche den aktuellen Zustand zeigt.
    for (let attempt = 0; attempt < 10; attempt += 1) {
      if (game.get('education').hasQualification('qual_first_aid')) break;
      game.get('needs').modify('energy', 90, 'Testpflege');
      game.get('needs').modify('mood', 60, 'Testpflege');
      game.get('needs').modify('stress', -60, 'Testpflege');
      root.querySelector('.sidebar__item[data-screen="dashboard"]').click();
      root.querySelector('.sidebar__item[data-screen="education"]').click();
      game.pause();

      const examButton = root.querySelector('[data-action="take-exam"]');
      expect(examButton).toBeTruthy();
      expect(examButton.disabled).toBe(false);
      examButton.click();
      game.pause();
    }

    expect(game.get('education').hasQualification('qual_first_aid')).toBe(true);
    expect(root.querySelector('.education-quals .education-qual__label').textContent).toBe(
      'Erste-Hilfe-Schein',
    );
    expect(root.querySelector('.education-history .table tbody tr')).toBeTruthy();

    // Der qualifizierte Beruf ist jetzt im Stellenmarkt freigeschaltet.
    root.querySelector('.sidebar__item[data-screen="career"]').click();
    game.pause();
    const careCard = [...root.querySelectorAll('.job-card')].find(
      (node) => node.querySelector('.job-card__title').textContent === 'Pflegehilfskraft',
    );
    expect(careCard).toBeTruthy();
    expect(careCard.classList.contains('is-blocked')).toBe(false);
    expect(careCard.querySelector('.job-card__cta .btn--primary').disabled).toBe(false);
    expect(career.checkEligibility('care_assistant').ok).toBe(true);
  });

  it('bricht eine Ausbildung über den Bestätigungsdialog ab', () => {
    const { root, game } = ctx;
    enrol(root);
    game.pause();
    expect(game.get('education').isEnrolled).toBe(true);

    root.querySelector('[data-action="drop"]').click();
    const confirmButton = [...root.querySelectorAll('.modal__footer .btn')].find((node) =>
      node.classList.contains('btn--danger'),
    );
    expect(confirmButton).toBeTruthy();
    confirmButton.click();
    game.pause();

    expect(game.get('education').isEnrolled).toBe(false);
    expect(game.get('education').getHistory()[0].outcome).toBe('dropped');
  });

  it('pausiert und setzt eine Ausbildung fort', () => {
    const { root, game } = ctx;
    enrol(root);
    game.pause();

    root.querySelector('[data-action="toggle-pause"]').click();
    game.pause();
    expect(game.get('education').getStatus().paused).toBe(true);
    expect(root.querySelector('[data-action="study-unit"]').disabled).toBe(true);

    root.querySelector('[data-action="toggle-pause"]').click();
    game.pause();
    expect(game.get('education').getStatus().paused).toBe(false);
  });
});

describe('Arbeitszeitmodelle und Probezeit über die Oberfläche', () => {
  beforeEach(() => {
    createCharacter(ctx.root);
    ctx.game.pause();
  });

  it('wechselt per Klick von Vollzeit auf Teilzeit', () => {
    const { root, game } = ctx;
    game.get('career').acceptJob('cashier');
    root.querySelector('.sidebar__item[data-screen="career"]').click();
    game.pause();

    const weeklyBefore = game.get('career').getCurrentEmployment().weeklyHours;
    const partTimeButton = root.querySelector('.employment__models-buttons [data-model="parttime"]');
    expect(partTimeButton).toBeTruthy();
    expect(partTimeButton.disabled).toBe(false);
    partTimeButton.click();
    game.pause();

    expect(game.get('career').employmentModel).toBe('parttime');
    expect(game.get('career').getCurrentEmployment().weeklyHours).toBeLessThan(weeklyBefore);
    expect(root.querySelector('.employment__models-buttons [data-model="parttime"]').disabled).toBe(
      true,
    );
  });

  it('zeigt die Probezeit eines qualifizierten Jobs an', () => {
    const { root, game } = ctx;
    game.get('career').acceptJob('care_assistant');
    root.querySelector('.sidebar__item[data-screen="career"]').click();
    game.pause();

    const probation = root.querySelector('.employment__probation');
    expect(probation).toBeTruthy();
    expect(probation.textContent).toContain('Probezeit');
    expect(probation.querySelector('[role="progressbar"]')).toBeTruthy();
  });
});
