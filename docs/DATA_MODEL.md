# Datenmodell — Life Simulator

Beschreibt alle persistierten und inhaltlichen Datenstrukturen.
Save-Version: **2**.

---

## 1. GameState (Überblick)

```js
{
  meta, rng, player, time, needs, body, finance, career, housing,
  inventory, skills, education, relationships, events, actions,
  notifications, statistics, goals, world, settings, flags
}
```

`education` ist mit Save-Version 2 (v0.2.0) hinzugekommen.

Definiert in `src/core/GameState.js` (`createInitialState()`).

---

## 2. Player

```js
player: {
  firstName: 'Ada',
  lastName: 'Winter',
  gender: 'diverse',            // 'female' | 'male' | 'diverse'
  age: 18,
  nextBirthdayDay: 365,         // absoluter Tagesindex des nächsten Geburtstags
  alive: true,
  causeOfDeath: undefined,      // gesetzt bei Spielende
  background: 'graduate',       // id aus data/backgrounds.js
  appearance: {                 // siehe Abschnitt 12
    skin: 1, hair: 'short', hairColor: 1, eyes: 0,
    clothing: 'tee', clothingColor: 0,
    accessory: 'none', facialHair: 'none', background: 0
  },
  personality: { discipline: 58, charisma: 50, intellect: 58, resilience: 50 },
  traits: []                    // reserviert für spätere Versionen
}
```

---

## 3. Time

```js
time: {
  totalMinutes: 420,      // absolute Minuten seit Kalenderstart (1. März 2031, 07:00)
  speedId: 'normal',      // 'paused' | 'normal' | 'fast' | 'ultra'
  running: false,
  isSleeping: false,      // aktiviert das Schlaf-Verfallsprofil
  busyUntilMinutes: 0     // reserviert für die Fortschrittsanzeige
}
```

Abgeleitet (nicht gespeichert): `absoluteDay`, `minuteOfDay`, `weekdayIndex`,
`getDate()` → `{year, monthIndex, monthName, day, weekdayIndex, weekdayName,
weekdayShort, hour, minute, minuteOfDay, absoluteDay, dayOfYear, weekIndex}`.

---

## 4. Needs & Body

```js
needs: {
  hunger: 78,   // 0-100, 100 = satt
  energy: 82,
  hygiene: 85,
  mood: 70,
  health: 88,
  stress: 18,   // INVERTIERT: 100 = maximaler Stress
  social: 65
},
body: {
  fitness: 45,    // 0-100, Langzeitwert
  nutrition: 60   // 0-100, Langzeitwert
}
```

---

## 5. Finance & Transaction

```js
finance: {
  balance: 1450.00,
  transactions: [ /* Transaction, neueste zuerst, max. 400 */ ],
  monthlyHistory: [ { key, label, income, expenses, balance } ],
  currentMonth: { income: 0, expenses: 0, key: '2031-03' },
  lateFeesOwed: 0,
  lifetimeIncome: 0,
  lifetimeExpenses: 0
}
```

**Transaction**

```js
{
  id: 'tx_0_12_340',
  absoluteDay: 12,
  minuteOfDay: 540,
  dateLabel: '13.03.2031',
  description: 'Miete WG-Zimmer Lindenhof',
  category: 'rent',           // siehe TRANSACTION_CATEGORIES
  categoryLabel: 'Miete',
  amount: -340.00,            // negativ = Ausgabe
  type: 'expense',            // 'income' | 'expense'
  balanceAfter: 1110.00
}
```

Kategorien: `salary`, `bonus`, `refund`, `rent`, `utilities`, `deposit`,
`groceries`, `shopping`, `health`, `leisure`, `transport`, `fees`, `event`.

---

## 6. Career & Job

```js
career: {
  jobId: 'cashier',
  level: 1,                    // 1-5, Titel aus job.titles[level-1]
  hourlyWage: 12.80,
  performance: 60,             // 0-100
  reliability: 75,             // 0-100
  warnings: 0,                 // Abmahnungen, 3 = Kündigung
  shiftsAtLevel: 4,            // in Teilzeit zählt eine Schicht 0,6
  shiftsTotal: 4,
  shiftsAtJob: 4,              // v2: Schichten beim aktuellen Arbeitgeber
  missedShiftsAtJob: 0,        // v2: versäumte Schichten beim aktuellen Arbeitgeber
  hoursWorkedTotal: 24,
  hoursThisWeek: 24,
  pendingWages: 307.20,        // wird montags ausgezahlt
  lastWorkedDay: 3,
  startedOnDay: 0,
  employmentModel: 'fulltime', // v2: 'fulltime' | 'parttime'
  modelChangedDay: -99,        // v2: letzter Modellwechsel (Sperrfrist 14 Tage)
  probation: null,             // v2: siehe Probation, null = unbefristet
  references: [ /* Reference */ ],   // v2: Arbeitszeugnisse, dauerhaft
  interview: null,             // v2: laufendes Bewerbungsgespräch
  history: [ { jobId, title, level, startedDay, endedDay, employmentModel, shifts, reason } ],
  applications: [ /* Application */ ],
  applicationCooldowns: { cashier: 6 }   // jobId -> frühester erneuter Bewerbungstag
}
```

**Probation** (v2, `career.probation`)

```js
{
  requiredShifts: 8,      // aus job.probation.shifts
  shiftsDone: 3,
  startedDay: 12,
  minPerformance: 50,
  minReliability: 55,
  maxMissedShifts: 2,
  extended: false         // einmalige Verlängerung um 5 Schichten
}
```

Ergebnisse: bestanden (`probation = null`), verlängert (`extended = true`,
`requiredShifts += 5`) oder nicht bestanden (Arbeitsverhältnis endet).

**Reference** (v2, Arbeitszeugnis)

```js
{
  id: 'ref_0_cashier',
  jobId: 'cashier',
  jobTitle: 'Kassierer:in',
  employerName: 'NordMarkt',
  startedDay: 0,
  endedDay: 34,
  shifts: 18,
  employmentModel: 'fulltime',
  score: 74,              // performance * 0,6 + reliability * 0,4
  grade: 2,               // 1 = Sehr gut … 5 = Mangelhaft
  gradeLabel: 'Gut',
  reason: 'gekündigt'
}
```

Ein Zeugnis entsteht ab 8 Schichten beim selben Arbeitgeber. Nach einer
Kündigung durch den Arbeitgeber ist der Wert auf 45 gedeckelt. Das beste
Zeugnis erhöht jede Bewerbungschance um bis zu 12 Prozentpunkte.

**Interview** (v2, `career.interview`)

```js
{
  jobId: 'care_assistant',
  jobTitle: 'Pflegehilfskraft',
  employerName: 'Klinikum Nordlicht',
  baseScore: 68,          // Profilwert vor der ersten Antwort
  score: 87,              // laufender Gesprächswert 0-100
  step: 1,                // Index in CareerSystem.INTERVIEW_STEPS
  answers: ['event_interview_intro'],
  startedDay: 41,
  presented: true         // false = Frage konnte noch nicht gezeigt werden
}
```

**Application**

```js
{
  jobId: 'cashier',
  jobTitle: 'Kassierer:in',
  employerName: 'NordMarkt',
  sentDay: 2,
  resolveDay: 3,
  chance: 0.55,
  kind: 'direct',         // v2: 'direct' (Würfelwurf) | 'interview' (Gespräch)
  status: 'pending',      // 'pending' | 'interview' | 'accepted' | 'rejected' | 'withdrawn'
  resolvedDay: 3,         // erst nach Auflösung
  interviewScore: 87      // v2, nur bei kind === 'interview'
}
```

**Job** (Inhalt, `src/data/jobs.js`)

```js
{
  id: 'cashier',
  title: 'Kassierer:in',
  employerId: 'nordmarkt',
  employerName: 'NordMarkt',
  icon: 'jobs.cashier',
  category: 'Einstieg',
  description: '…',
  baseHourlyWage: 12.8,
  schedule: { days: [0,1,2,3,4], startHour: 9, hours: 6 },  // 0 = Montag
  requirements: {
    skills: {},
    qualifications: [],            // v2: ids aus data/education.js
    minShiftsExperience: 0,
    minAge: 18
  },
  stressFactor: 1.0,
  trainsSkills: ['social'],
  applicationDifficulty: 0.5,      // 0-1, höher = schwerer
  employmentModels: ['fulltime', 'parttime'],   // v2
  probation: null,                 // v2: { shifts, minPerformance, minReliability, maxMissedShifts }
  interview: false,                // v2: true = Bewerbungsgespräch statt Würfelwurf
  titles: ['Kassierer:in', '…', '…', '…', 'Marktleitung'],
  perks: ['Feste Arbeitszeiten', 'Trainiert Sozialkompetenz']
}
```

Teilzeit: `shiftHours(job, 'parttime') = max(3, round(hours * 0,6))`.
`supportsModel(job, model)` prüft `employmentModels`.

---

## 7. Housing & Apartment

```js
housing: {
  apartmentId: 'shared_room',
  sinceDay: 0,
  depositPaid: 0,
  rentOverride: null,     // gesetzt durch Mieterhöhungs-Ereignisse
  history: ['shared_room']
}
```

**Apartment** (Inhalt, `src/data/apartments.js`)

```js
{
  id: 'studio',
  name: 'Altbaustudio Rosental',
  type: 'Kleines Apartment',
  illustration: 'housing.studio',
  district: 'Rosental',
  districtQuality: 'Ruhig, viel Grün',
  rent: 640,
  utilities: 135,
  sizeSqm: 36,
  rooms: 2,
  comfort: 62,                       // 0-100, steuert Schlafqualität & Tagesstimmung
  description: '…',
  features: ['Altbau', 'Balkon', '…'],
  requirements: { minWeeklyIncome: 380 },
  isStarter: false
}
```

---

## 8. Inventory & Item

```js
inventory: {
  items: {
    food_sandwich:   { id: 'food_sandwich',   quantity: 3, charges: 0,  acquiredDay: 0 },
    item_shower_gel: { id: 'item_shower_gel', quantity: 1, charges: 12, acquiredDay: 0 }
  },
  capacity: 60
}
```

- **Stapelbar** (Lebensmittel): `quantity`, ein Verbrauch = eine Einheit.
- **Ladungsbasiert**: `charges = quantity × definition.charges`; ein Verbrauch =
  eine Ladung, `quantity` wird daraus abgeleitet.
- **Dauerhaft**: `quantity: 1`, nie verbraucht, liefert `modifiers`.

**Item** (Inhalt, `src/data/items.js`)

```js
{
  id: 'item_laptop',
  name: 'Laptop',
  category: 'electronics',       // food | hygiene | clothing | electronics | books | lifestyle
  subcategory: 'Computer',
  price: 899,
  quality: 5,
  asset: 'items.laptop',
  description: '…',
  durable: true,                 // ODER consumable: true (+ charges, effects, useLabel)
  modifiers: { studyBonus: 0.25 },
  unlocksActions: ['study_online'],
  shopIds: ['electronics']
}
```

Unterstützte `modifiers`: `applicationBonus`, `workoutBonus`, `studyBonus`,
`studyBonus<Skill>`, `cookingBonus`, `leisureBonus`, `socialBonus`,
`comfortBonus`, `moodPerDay`, `transportDiscount`, `coldProtection`.

**Food** (Inhalt, `src/data/foods.js`)

```js
{
  id: 'food_salad', name: 'Gemischter Salat', category: 'food',
  price: 4.2, quality: 5, asset: 'foods.salad',
  readyToEat: true, useDurationMinutes: 20,
  effects: { needs: { hunger: 24, mood: 2 }, nutrition: 5.4 },
  shopIds: ['supermarket'], tags: ['gesund']
}

// Zutat:
{ id: 'food_pasta_kit', readyToEat: false, ingredient: true,
  cooking: { hunger: 40, nutrition: 2.6, mood: 3 } }
```

---

## 9. Skills

```js
skills: {
  levels: {
    cooking:    { level: 1, xp: 0 },
    fitness:    { level: 2, xp: 45 },
    social:     { level: 1, xp: 80 },
    technology: { level: 1, xp: 0 },
    education:  { level: 2, xp: 60 },
    creativity: { level: 1, xp: 0 }
  }
}
```

Level 1–10. XP bis zum nächsten Level: `round(100 × 1.45^(level-1))`.

---

## 9a. Education (Save-Version 2)

```js
education: {
  current: {                      // null, wenn nichts belegt ist
    programmeId: 'edu_first_aid',
    startedDay: 12,
    startedMinute: 18450,
    unitsCompleted: 1,
    unitsRequired: 2,
    lastUnitMinute: 18690,        // für die Abklingzeit zwischen Einheiten
    paidCosts: 90,
    outstandingCosts: 0,
    instalmentsPaid: 0,           // nur bei payment === 'instalments'
    instalmentsTotal: 0,
    nextInstalmentDay: -1,
    examStatus: 'locked',         // 'locked' | 'ready' | 'failed' | 'passed'
    examAttempts: 0,
    lastExamDay: -999,
    lastExamScore: 0,
    paused: false
  },
  qualifications: [ /* Qualification */ ],
  history: [ /* EducationHistoryEntry */ ],
  cooldowns: { edu_first_aid: 19 },   // programmeId -> frühester erneuter Start
  unitsCompletedTotal: 1,
  totalSpent: 90
}
```

Es ist immer höchstens **ein** Angebot gleichzeitig belegt (DECISIONS.md D-014).
Einziger Schreiber: `EducationSystem`.

**Qualification** (dauerhaft)

```js
{
  qualificationId: 'qual_first_aid',
  programmeId: 'edu_first_aid',
  label: 'Erste-Hilfe-Schein',
  short: 'Erste Hilfe',
  tier: 1,                    // 1 = Kurs … 5 = Master
  icon: 'education.first_aid',
  awardedDay: 13,
  dateLabel: 'Di, 14.03.2031',
  grade: 2,                   // 1 = Sehr gut … 4 = Ausreichend
  gradeLabel: 'Gut',
  score: 86                   // Prüfungspunkte 0-100
}
```

**EducationHistoryEntry**

```js
{
  programmeId: 'edu_first_aid',
  name: 'Erste-Hilfe-Schein',
  startedDay: 12,
  endedDay: 13,
  outcome: 'completed',       // 'completed' | 'dropped'
  unitsCompleted: 2,
  unitsRequired: 2,
  costsPaid: 90,
  grade: 2                    // null bei Abbruch
}
```

**Programme** (Inhalt, `src/data/education.js`)

```js
{
  id: 'edu_first_aid',
  name: 'Erste-Hilfe-Schein',
  type: 'evening_course',     // siehe EDUCATION_TYPES
  provider: 'Volkshochschule Nordlicht',
  icon: 'education.first_aid',
  description: '…',
  requirements: { minAge: 18, skills: {}, qualifications: [], minShiftsExperience: 0 },
  totalCost: 90,
  payment: 'upfront',         // 'upfront' | 'perUnit' | 'instalments'
  instalments: 4,             // nur bei payment === 'instalments'
  minDurationDays: 0,
  unitsRequired: 2,
  unitMinutes: 120,
  unitCooldownMinutes: 0,
  unitEffects: { needs: { energy: -13, stress: 4, mood: -1, hunger: -6 } },
  unitSkillXp: { education: 34, social: 10 },
  relevantSkills: ['education'],
  exam: { minUnits: 2, skillTargets: { education: 1 }, difficulty: 0.06, retryDays: 0 },
  qualification: { id: 'qual_first_aid', label: '…', short: '…', tier: 1 },
  careerPathIds: ['care_assistant']
}
```

**Prüfungsberechnung** (`EducationSystem.getExamForecast()`)

| Komponente | Maximum | Quelle |
|---|---|---|
| Kursfortschritt | 40 | `unitsCompleted / unitsRequired` (max. Faktor 1,2) |
| Relevante Fähigkeiten | 26 | Mittel aus `exam.skillTargets` (max. Faktor 1,2) |
| Stimmung | 10 | `mood / 100` |
| Energie | 10 | `energy / 100` |
| Gelassenheit | 10 | `1 − stress / 100` |
| Prüfungserfahrung | 4 | 4 Punkte je vorherigem Versuch |

`chance = clamp(score / 100 − difficulty × 0,6; 0,04; 0,96)`.
Ab 94 Punkten ist das Bestehen sicher, bis 22 Punkte das Nichtbestehen.
Der Wurf dazwischen läuft ausschließlich über `state.rng`.

---

## 10. Relationships & NPC

```js
relationships: {
  known: {
    npc_mila: {
      npcId: 'npc_mila',
      type: 'friendship',        // vorbereitet für 'romance' ab v0.3.0
      value: 34,                 // 0-100
      metDay: 2,
      lastInteractionDay: 5,
      interactions: 3
    }
  }
}
```

Stufen: `acquaintance` (0), `casual` (25), `friend` (50), `goodFriend` (72),
`bestFriend` (90).

**NPC** (Inhalt, `src/data/npcs.js`)

```js
{
  id: 'npc_mila', firstName: 'Mila', lastName: 'Brandt',
  age: 24, gender: 'female', occupation: 'Studentin, jobbt im Café',
  bio: '…',
  personality: { openness: 82, warmth: 78, reliability: 55, energy: 84 },
  interests: ['social', 'learning'],        // Aktivitätskategorien
  meetLocationIds: ['cafe', 'city'],
  discoveryWeight: 12,
  avatar: { skin, hair, hairColor, eyes, clothing, clothingColor,
            accessory, facialHair, background }
}
```

---

## 11. Events, Actions, Goals, Statistics, World

```js
events: {
  pending: null | {
    eventId, title, body, icon, severity, triggeredDay,
    choices: [{ id, label, description, available }]
  },
  log: [ { eventId, title, severity, icon, choiceId, choiceLabel,
           resultMessage, absoluteDay, dateLabel } ],   // max. 60
  cooldowns: { event_charity: 45 },   // eventId -> frühester nächster Tag
  lastEventDay: 3,
  triggeredCount: 5
},

actions: {
  cooldowns: { shower: 1250 },   // actionId -> absolute Minute, ab der wieder erlaubt
  lastActionId: 'shower',
  completedCount: 17
},

goals: {
  entries: {
    goal_first_job: { progress: 100, completed: true, completedDay: 4 }
  }
},

statistics: {
  moneyEarned, moneySpent, hoursWorked, hoursSlept, workoutsCompleted,
  mealsEaten, itemsBought, jobsHeld, promotions, timesFired,
  applicationsSent, applicationsAccepted, npcsMet, socialInteractions,
  eventsResolved, skillLevelsGained, daysLived, movesCompleted,
  showersTaken, goalsCompleted, highestBalance,
  // ab Save-Version 2 (v0.2.0)
  programmesStarted, learningUnitsCompleted, examsPassed, examsFailed,
  degreesEarned, educationSpending, interviewsAttended, probationsPassed,
  referencesEarned
},

world: {
  metNpcIds: ['npc_mila'],
  visitedShopIds: ['supermarket'],
  currentLocationId: 'home'
}
```

**Event** (Inhalt, `src/data/events.js`)

```js
{
  id: 'event_rent_increase',
  title: 'Mieterhöhung', icon: 'events.rent',
  category: 'housing', severity: 'warning',   // info|positive|warning|danger
  body: '…',
  weight: 8, cooldownDays: 90,
  manual: false,     // v2: true = wird nie zufällig ausgelöst (Bewerbungsgespräch)
  conditions: { hasHousing: true, minDaysPlayed: 25 },
  choices: [
    { id, label, description, requirements?, effects? , outcomes?, resultMessage, navigateTo? }
  ]
  // ODER: autoEffects: {...}, resultMessage: '…'
}
```

**Manuelle Ereignisse (v0.2.0)**

`manual: true` nimmt ein Ereignis aus dem täglichen Zufallswurf. Es wird von
einem System über `EventSystem.trigger(id, { context })` ausgelöst; Titel, Text
und Optionen dürfen `{platzhalter}` enthalten, die aus dem Kontext gefüllt
werden. Genutzt für die beiden Schritte des Bewerbungsgesprächs
(`event_interview_intro`, `event_interview_offer`) mit den Platzhaltern
`{employer}` und `{jobTitle}`.

**Effektschlüssel** (`EffectApplier`)

`needs`, `nutrition`, `fitness`, `money`, `skillXp`, `items`, `rentMultiplier`,
`relationship`, `meetRandomNpc`, `performance`, `reliability`,
`promotionProgress`, `interviewScore` (v2), `flags`, `advanceHours`.

Unterstützte Bedingungen: `minAge`, `maxAge`, `hasJob`, `hasHousing`,
`minMoney`, `maxMoney`, `minHealth`, `maxHealth`, `minStress`, `minFriends`,
`minDaysPlayed`, `minPerformance`, `minShiftsAtLevel`, `housingIds`,
`ownsCategory`, `months`.

Unterstützte Effekte (`EffectApplier`): `needs`, `nutrition`, `fitness`,
`money` (Zahl, `'range:a:b'` oder `'weekWage:f'`), `skillXp`,
`items.add/remove/removeRandomOfCategory`, `rentMultiplier`, `relationship`,
`meetRandomNpc`, `performance`, `reliability`, `promotionProgress`, `flags`,
`advanceHours`.

**LifeGoal** (Inhalt, `src/data/lifeGoals.js`)

```js
{
  id: 'goal_wealth', title: 'Vermögen aufbauen', description: '…',
  icon: 'goals.wealth', category: 'Finanzen', tier: 3, target: 10000,
  metric: { type: 'balance' },
  reward: { mood: 14, message: '…' }
}
```

Metriktypen: `statistic{key}`, `career{key}`, `balance`, `weeklyIncome`,
`skillLevelAny`, `skillCount{level}`, `friends{stage}`, `housingComfort`,
`wellbeing`.

---

## 12. Appearance

```js
{
  skin: 0-4,              // SKIN_TONES
  hair: 'bald'|'buzz'|'short'|'undercut'|'bob'|'long'|'curly'|'ponytail',
  hairColor: 0-6,         // HAIR_COLORS
  eyes: 0-2,              // EYE_COLORS
  clothing: 'tee'|'shirt'|'hoodie'|'blazer'|'sweater',
  clothingColor: 0-7,     // CLOTHING_COLORS
  accessory: 'none'|'glasses'|'earrings'|'beanie',
  facialHair: 'none'|'stubble'|'moustache'|'beard',
  background: 0-7         // AVATAR_BACKGROUNDS
}
```

`normaliseAppearance()` repariert jeden ungültigen Wert, damit weder ein
manipulierter Spielstand noch ein Content-Update einen kaputten Avatar erzeugt.

---

## 13. Settings & Meta

```js
settings: {
  autosave: true,
  animations: true,
  uiScale: 100,             // 85 | 90 | 100 | 110 | 125
  defaultSpeed: 'normal',
  showTutorialHints: true,
  compactNumbers: false,
  confirmRiskyActions: true
},

meta: {
  saveVersion: 2,
  gameVersion: '0.2.0',
  createdAt: 1767225600000,
  updatedAt: 1767225600000,
  playtimeMs: 0,
  saveSlotName: 'Automatisch'
},

rng: { seed: 123456789, state: 987654321, calls: 4211 }
```

---

## 14. SaveGame

```js
{
  saveVersion: 2,
  gameVersion: '0.2.0',
  savedAt: 1767225600000,
  summary: {
    name: 'Ada Winter', age: 18, balance: 1450,
    job: 'Kassierer:in', dateLabel: 'Montag, 1. März 2031', absoluteDay: 0
  },
  state: { /* kompletter GameState */ }
}
```

`summary` wird im Hauptmenü angezeigt, ohne den vollständigen Zustand zu laden.

**Migrationsprotokoll**

| Von | Nach | Änderung |
|---|---|---|
| — | 1 | Initiales Schema (v0.1.0) |
| 1 | 2 | v0.2.0: `education`-Slice ergänzt; Karriere um `shiftsAtJob`, `missedShiftsAtJob`, `employmentModel`, `modelChangedDay`, `probation`, `references`, `interview` erweitert; Bewerbungen erhalten `kind`; neun neue Statistikzähler. Bestehende Anstellungen bleiben unbefristet (`probation: null`). |
