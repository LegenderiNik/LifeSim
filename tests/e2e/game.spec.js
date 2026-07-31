/**
 * End-to-end acceptance of the full gameplay loop in a real browser.
 *
 * Every test runs against the production build served by `vite preview`.
 * Console errors and failed requests are collected globally and asserted at
 * the end of each test - this is what guarantees "no asset load errors".
 */
import { test, expect } from '@playwright/test';

/** @type {string[]} */
let consoleErrors;
/** @type {string[]} */
let failedRequests;

test.beforeEach(async ({ page }) => {
  consoleErrors = [];
  failedRequests = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`));
  page.on('requestfailed', (request) => {
    failedRequests.push(`${request.url()} (${request.failure()?.errorText ?? 'unbekannt'})`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) failedRequests.push(`${response.url()} -> ${response.status()}`);
  });

  // Playwright gives every test a fresh browser context, so localStorage is
  // already empty here - clearing on every navigation would wipe the save the
  // reload test depends on.
  await page.goto('/');
  await expect(page.locator('.start-overlay')).toBeVisible();
});

test.afterEach(() => {
  expect(consoleErrors, `Konsolenfehler: ${consoleErrors.join(' | ')}`).toEqual([]);
  expect(failedRequests, `Fehlgeschlagene Requests: ${failedRequests.join(' | ')}`).toEqual([]);
});

/** Walk through the character creator. */
async function createCharacter(page, firstName = 'Ada', lastName = 'Winter') {
  await page.locator('.start-slot--primary').click();
  await page.locator('.creator .input').first().fill(firstName);
  await page.locator('.creator .input').nth(1).fill(lastName);
  await page.locator('.background-card').nth(1).click();
  await page.locator('.creator__footer .btn--primary').click();
  await expect(page.locator('.shell')).toBeVisible();
  await pauseGame(page);
}

/** Stop the clock so assertions are stable. */
async function pauseGame(page) {
  await page.locator('.speed-btn').first().click();
}

/**
 * Answer a random life event if one is blocking the screen. Life events fire
 * on day changes, so any test that lets a night pass has to expect one.
 */
async function dismissEventModal(page) {
  const choice = page.locator('.event-choice:not(.is-disabled)').first();
  if (await choice.count()) {
    await choice.click();
    await pauseGame(page);
  }
}

/** Recover energy the way a player does: a nap, or a full night if needed. */
async function restUp(page) {
  await page.locator('.sidebar__item[data-screen="activities"]').click();
  const nap = page.locator('.action-card[data-action="nap"]');
  if (await nap.isEnabled()) await nap.click();
  else await page.locator('.action-card[data-action="sleep"]').click();
  await pauseGame(page);
  await dismissEventModal(page);
}

/** Read a need value from the needs panel. */
async function readNeed(page, needId) {
  const text = await page
    .locator(`.needs-panel__row[data-need="${needId}"] .needs-panel__value`)
    .first()
    .textContent();
  return Number(text);
}

test('Test 1-2: Neues Spiel erstellen und Charakterdaten übernehmen', async ({ page }) => {
  await createCharacter(page, 'Mara', 'Ling');
  await expect(page.locator('.hero__name')).toHaveText('Mara Ling');
  await expect(page.locator('.hero__meta')).toContainText('18 Jahre');
  await expect(page.locator('.topbar__name')).toHaveText('Mara Ling');
  await expect(page.locator('.hero__identity .avatar svg')).toBeVisible();
});

test('Test 3-4: Zeit läuft und Bedürfnisse verändern sich', async ({ page }) => {
  await createCharacter(page);
  const clock = page.locator('.topbar__clock');
  const before = await clock.textContent();
  const hunger = page.locator('.needs-panel__row[data-need="hunger"] .needs-panel__value');
  const hungerBefore = Number(await hunger.textContent());

  await page.locator('.speed-btn').last().click(); // 4x
  await page.waitForTimeout(2500);
  await pauseGame(page);

  await expect(clock).not.toHaveText(before ?? '');
  expect(Number(await hunger.textContent())).toBeLessThan(hungerBefore);
});

test('Test 5-6: Lebensmittel kaufen und konsumieren verändert Menge und Sättigung', async ({
  page,
}) => {
  await createCharacter(page);

  // Erst hungrig werden, damit "Sättigung" überhaupt steigen kann.
  await page.locator('.speed-btn').last().click(); // 4x
  await page.waitForTimeout(4000);
  await pauseGame(page);

  await page.locator('.sidebar__item[data-screen="shopping"]').click();
  await expect(page.locator('.shop-item').first()).toBeVisible();

  const balanceBefore = await page.locator('.topbar__money-value').textContent();
  const sandwich = page.locator('.product-card[data-product="food_sandwich"]');
  await expect(sandwich).toBeVisible();
  await sandwich.locator('.btn--primary').click();
  await pauseGame(page);
  await expect(page.locator('.topbar__money-value')).not.toHaveText(balanceBefore ?? '');

  // Sättigung vor dem Essen ablesen (Bedürfnisleiste steht auf dem Dashboard).
  await page.locator('.sidebar__item[data-screen="dashboard"]').click();
  await pauseGame(page);
  const hungerBefore = await readNeed(page, 'hunger');

  await page.locator('.sidebar__item[data-screen="inventory"]').click();
  await pauseGame(page);
  const card = page.locator('.item-card[data-product="food_sandwich"]');
  await expect(card).toBeVisible();
  const quantityBefore = Number(
    (await card.locator('.badge').first().textContent())?.replace('×', ''),
  );
  expect(quantityBefore).toBeGreaterThan(0);

  await card.locator('.btn--primary').click();
  await pauseGame(page);

  // Menge sinkt um eins ...
  await expect(page.locator('.item-card[data-product="food_sandwich"] .badge').first()).toHaveText(
    `×${quantityBefore - 1}`,
  );

  // ... und die Sättigung steigt messbar.
  await page.locator('.sidebar__item[data-screen="dashboard"]').click();
  await pauseGame(page);
  expect(await readNeed(page, 'hunger')).toBeGreaterThan(hungerBefore);
});

test('Test 7-9: Job bewerben, Stellenmarkt und Karriereansicht', async ({ page }) => {
  await createCharacter(page);
  await page.locator('.sidebar__item[data-screen="career"]').click();
  // Acht Einstiegs-/Fachberufe plus acht qualifizierte Berufe mit Abschlusspflicht.
  await expect(page.locator('.job-card')).toHaveCount(16);
  expect(await page.locator('.job-card.is-blocked').count()).toBeGreaterThanOrEqual(8);

  const applyButton = page.locator('.job-card:not(.is-blocked) .job-card__cta .btn--primary').first();
  await applyButton.click();
  await pauseGame(page);
  await expect(page.locator('.applications .table tbody tr')).toHaveCount(1);
});

test('Test 11: Skill-XP durch eine Aktivität', async ({ page }) => {
  await createCharacter(page);
  await page.locator('.sidebar__item[data-screen="skills"]').click();
  const xpLine = page.locator('.skill-card').filter({ hasText: 'Kreativität' }).locator('.skill-card__xp');
  const before = await xpLine.textContent();

  await page.locator('.sidebar__item[data-screen="activities"]').click();
  await page.locator('.action-card[data-action="creative_session"]').click();
  await pauseGame(page);

  await page.locator('.sidebar__item[data-screen="skills"]').click();
  await expect(xpLine).not.toHaveText(before ?? '');
});

test('Test 12: NPC kennenlernen und Beziehungswert messbar steigern', async ({ page }) => {
  await createCharacter(page);
  await page.locator('.sidebar__item[data-screen="social"]').click();
  await expect(page.locator('.empty-state__title')).toContainText('kennst noch niemanden');

  // Das Café öffnet erst um 8 Uhr - notfalls Zeit vorspulen und erneut versuchen.
  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (await page.locator('.npc-card').count()) break;
    await page.locator('.card__actions .btn--primary').click();
    await pauseGame(page);
    if (await page.locator('.npc-card').count()) break;
    await page.locator('.speed-btn').last().click();
    await page.waitForTimeout(2000);
    await pauseGame(page);
  }

  const card = page.locator('.npc-card').first();
  await expect(card).toBeVisible();
  await expect(card.locator('.avatar svg')).toBeVisible();

  const readValue = async () =>
    Number(await card.locator('[role="progressbar"]').getAttribute('aria-valuenow'));
  const before = await readValue();
  expect(before).toBeGreaterThanOrEqual(0);

  // "Zeit verbringen" muss den Beziehungswert tatsächlich erhöhen.
  await card.getByRole('button', { name: 'Zeit verbringen' }).click();
  await pauseGame(page);

  const after = await readValue();
  expect(after).toBeGreaterThan(before);
  await expect(page.locator('.npc-card').first().locator('.npc-card__meta')).toContainText(
    `Beziehungswert ${after}`,
  );
});

test('Test 14-16: Speichern, neu laden und weiterspielen', async ({ page }) => {
  await createCharacter(page, 'Nora', 'Feld');
  await page.locator('.speed-btn').nth(2).click();
  await page.waitForTimeout(1500);
  await pauseGame(page);
  const clockBefore = await page.locator('.topbar__clock').textContent();

  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.reload();

  await expect(page.locator('.start-overlay')).toBeVisible();
  const continueSlot = page.locator('.start-slot').first();
  await expect(continueSlot).toContainText('Spiel fortsetzen');
  await expect(continueSlot).toContainText('Nora Feld');
  await continueSlot.click();
  await pauseGame(page);

  await expect(page.locator('.hero__name')).toHaveText('Nora Feld');
  await expect(page.locator('.topbar__clock')).toHaveText(clockBefore ?? '');

  await page.locator('.sidebar__item[data-screen="activities"]').click();
  await page.locator('.action-card[data-action="meditate"]').click();
  await pauseGame(page);
  await expect(page.locator('.topbar__clock')).not.toHaveText(clockBefore ?? '');
});

test('Test 17: Wohnungsangebote zeigen Voraussetzungen und sperren den Umzug begründet', async ({
  page,
}) => {
  await createCharacter(page);
  await page.locator('.sidebar__item[data-screen="housing"]').click();
  await expect(page.locator('.apartment-card')).toHaveCount(5);
  await expect(page.locator('.housing-current__visual svg')).toBeVisible();

  // Ohne Einkommen ist jeder Umzug gesperrt - und zwar mit sichtbarem Grund.
  const blocked = page.locator('.apartment-card.is-blocked:not(.is-current)').first();
  await expect(blocked).toBeVisible();
  await expect(blocked.locator('.apartment-card__blocked')).toHaveText(/\S+/);
  await expect(blocked.locator('.apartment-card__cta .btn--primary')).toBeDisabled();
  // Der tatsächliche Umzug wird in tests/integration/gameplay.test.js geprüft,
  // weil er ein wöchentliches Einkommen voraussetzt.
});

test('Test 18-19: Vollständige Navigation und alle Screens rendern', async ({ page }) => {
  await createCharacter(page);
  const screens = [
    ['dashboard', 'Dashboard'],
    ['activities', 'Aktivitäten'],
    ['character', 'Charakter'],
    ['career', 'Karriere'],
    ['education', 'Bildung'],
    ['finance', 'Finanzen'],
    ['housing', 'Wohnen'],
    ['inventory', 'Inventar'],
    ['shopping', 'Einkaufen'],
    ['skills', 'Skills'],
    ['social', 'Soziales'],
    ['statistics', 'Statistiken'],
    ['settings', 'Einstellungen'],
  ];
  for (const [id, label] of screens) {
    await page.locator(`.sidebar__item[data-screen="${id}"]`).click();
    await expect(page.locator('.content__title')).toHaveText(label);
    await expect(page.locator('#screen .screen')).toBeVisible();
    await pauseGame(page);
  }
});

test('Test 19b: Wichtige Schaltflächen lösen wirklich eine Zustandsänderung aus', async ({
  page,
}) => {
  await createCharacter(page);

  // 1. Geschwindigkeitsschalter verändert die Uhr.
  const clock = page.locator('.topbar__clock');
  const clockBefore = await clock.textContent();
  await page.locator('.speed-btn').nth(2).click();
  await page.waitForTimeout(1200);
  await pauseGame(page);
  await expect(clock).not.toHaveText(clockBefore ?? '');

  // 2. Aktionskarte führt die Aktion aus und verbraucht Zeit.
  await page.locator('.sidebar__item[data-screen="activities"]').click();
  const clockBeforeAction = await clock.textContent();
  await page.locator('.action-card[data-action="meditate"]').click();
  await pauseGame(page);
  await expect(clock).not.toHaveText(clockBeforeAction ?? '');

  // 3. Kauf-Button bucht Geld ab.
  await page.locator('.sidebar__item[data-screen="shopping"]').click();
  const moneyBefore = await page.locator('.topbar__money-value').textContent();
  await page.locator('.product-card:not(.is-blocked) .btn--primary').first().click();
  await pauseGame(page);
  await expect(page.locator('.topbar__money-value')).not.toHaveText(moneyBefore ?? '');

  // 4. Bewerben-Button erzeugt eine Bewerbung.
  await page.locator('.sidebar__item[data-screen="career"]').click();
  await page.locator('.job-card:not(.is-blocked) .job-card__cta .btn--primary').first().click();
  await pauseGame(page);
  await expect(page.locator('.applications .table tbody tr')).toHaveCount(1);

  // 5. Benachrichtigungscenter öffnet und schließt.
  await page.locator('.topbar__bell').click();
  await expect(page.locator('.modal')).toBeVisible();
  await page.locator('.modal__footer .btn--primary').click();
  await expect(page.locator('.modal')).toHaveCount(0);

  // 6. Einstellungs-Schalter wirkt sofort auf das Dokument.
  await page.locator('.sidebar__item[data-screen="settings"]').click();
  await pauseGame(page);
  await page.locator('.toggle:has(input[aria-label="Animationen"])').click();
  await expect(page.locator('html')).toHaveClass(/no-animations/);

  // 7. Speichern-Button in der Topbar schreibt einen Spielstand.
  await page.locator('.topbar').getByRole('button', { name: 'Speichern' }).click();
  await expect(page.locator('.toast').first()).toContainText('gespeichert');
});

test('Test 21: Kurs belegen, Abschluss erwerben und qualifizierten Job freischalten', async ({
  page,
}) => {
  await createCharacter(page, 'Rune', 'Sattler');

  // Ausgangslage: Der qualifizierte Beruf ist wegen des fehlenden Abschlusses gesperrt.
  await page.locator('.sidebar__item[data-screen="career"]').click();
  await pauseGame(page);
  const careCard = page.locator('.job-card').filter({ hasText: 'Pflegehilfskraft' });
  await expect(careCard).toHaveCount(1);
  await expect(careCard).toHaveClass(/is-blocked/);
  await expect(careCard.locator('.job-card__blocked')).toContainText('Erste-Hilfe-Schein');
  await expect(careCard.locator('.job-card__cta .btn--primary')).toBeDisabled();

  // 1. Kurs belegen.
  await page.locator('.sidebar__item[data-screen="education"]').click();
  await pauseGame(page);
  await expect(page.locator('.programme-card')).toHaveCount(8);
  const moneyBefore = await page.locator('.topbar__money-value').textContent();
  await page
    .locator('.programme-card[data-programme="edu_first_aid"] [data-action="enroll"]')
    .click();
  await pauseGame(page);
  await expect(page.locator('.topbar__money-value')).not.toHaveText(moneyBefore ?? '');
  await expect(page.locator('.education-current__title')).toHaveText('Erste-Hilfe-Schein');

  // 2. Fortschritt durch Lerneinheiten erzielen.
  const progress = page.locator('.education-progress__head strong');
  await expect(progress).toContainText('0 / 2');
  await page.locator('[data-action="study-unit"]').click();
  await pauseGame(page);
  await expect(progress).toContainText('1 / 2');
  await page.locator('[data-action="study-unit"]').click();
  await pauseGame(page);
  await expect(progress).toContainText('2 / 2');
  await expect(page.locator('[data-action="study-unit"]')).toBeDisabled();

  // 3. Prüfung ablegen, bis sie bestanden ist. Zwischen den Versuchen erholt
  //    sich der Charakter über reguläre Aktivitäten - genau wie ein Spieler.
  const examButton = page.locator('[data-action="take-exam"]');
  await expect(examButton).toBeEnabled();
  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (await page.locator('.education-quals .education-qual').count()) break;
    if (!(await examButton.isEnabled())) {
      await restUp(page);
      await page.locator('.sidebar__item[data-screen="education"]').click();
      await pauseGame(page);
      continue;
    }
    await examButton.click();
    await pauseGame(page);
    await dismissEventModal(page);
  }

  // 4. Abschluss ist dauerhaft im Bildungsstand und im Charakterbogen sichtbar.
  await expect(page.locator('.education-qual__label').first()).toHaveText('Erste-Hilfe-Schein');
  await expect(page.locator('.education-history .table tbody tr')).toHaveCount(1);
  await page.locator('.sidebar__item[data-screen="character"]').click();
  await pauseGame(page);
  await expect(page.locator('.character-quals__item').first()).toContainText('Erste-Hilfe-Schein');

  // 5. Der qualifizierte Beruf ist jetzt freigeschaltet.
  await page.locator('.sidebar__item[data-screen="career"]').click();
  await pauseGame(page);
  const unlocked = page.locator('.job-card').filter({ hasText: 'Pflegehilfskraft' });
  await expect(unlocked).not.toHaveClass(/is-blocked/);
  await expect(unlocked.locator('.job-card__cta .btn--primary')).toBeEnabled();
  await expect(unlocked.locator('.job-card__requirements .badge').first()).toContainText(
    'Erste-Hilfe-Schein',
  );
});

test('Test 20: Keine externen Bilder, keine fehlenden Grafiken', async ({ page }) => {
  await createCharacter(page);
  const screens = ['dashboard', 'character', 'career', 'housing', 'shopping', 'social', 'statistics'];
  for (const id of screens) {
    await page.locator(`.sidebar__item[data-screen="${id}"]`).click();
    await pauseGame(page);

    const audit = await page.evaluate(() => {
      const svgs = [...document.querySelectorAll('svg')];
      return {
        images: document.querySelectorAll('img').length,
        svgCount: svgs.length,
        external: svgs.filter((svg) => svg.querySelector('image, use[href^="http"]')).length,
        emptyIcons: [...document.querySelectorAll('.icon')].filter((icon) => !icon.querySelector('svg'))
          .length,
      };
    });
    expect(audit.images).toBe(0);
    expect(audit.external).toBe(0);
    expect(audit.emptyIcons).toBe(0);
    expect(audit.svgCount).toBeGreaterThan(5);
  }
});
