# Architektur — Life Simulator

Technische Gesamtsicht auf das Projekt. Ergänzt `CLAUDE.md` (Regeln) um das
*Warum* und *Wie* der Umsetzung.

---

## 1. Gesamtarchitektur

Life Simulator ist eine reine Client-Anwendung ohne Laufzeit-Abhängigkeiten.
Sie besteht aus vier klar getrennten Schichten:

```mermaid
graph TD
    UI["UI-Schicht<br/>UIManager · Router · Screens · Components"]
    ORCH["Orchestrierung<br/>Game · EventBus · GameState"]
    SYS["Systemschicht<br/>15 Systeme mit je einem State-Slice"]
    DATA["Daten & Services<br/>src/data · SaveService · SettingsService · AssetRegistry"]

    UI -->|"ruft öffentliche Methoden auf"| SYS
    SYS -->|"emittiert Events"| ORCH
    ORCH -->|"benachrichtigt"| UI
    SYS -->|"liest Inhalte"| DATA
    SYS -->|"liest & schreibt eigenen Slice"| ORCH
    UI -->|"liest Assets"| DATA
```

Wichtigste Eigenschaft: **Die UI enthält keine Spielregeln.** Sie ruft Systeme
auf und rendert deren Ergebnisse. Umgekehrt kennt kein System die UI — es
emittiert nur Events.

---

## 2. Module

### `src/core/` — Infrastruktur ohne Spielwissen

| Datei | Aufgabe |
|---|---|
| `EventBus.js` | Synchrones Pub/Sub. Fehler in Handlern werden gefangen und geloggt, damit ein defekter Listener nie das Spiel anhält. `SubscriptionGroup` bündelt Abos für einfaches Aufräumen. |
| `events.js` | Katalog aller Eventnamen als eingefrorenes Objekt. |
| `GameState.js` | `createInitialState()` definiert die vollständige Zustandsform; die Klasse `GameState` bietet benannte Slice-Getter und Serialisierung. |
| `System.js` | Basisklasse: hält `state`, `bus`, `game`, `subs`; definiert `init()`, `onStateReplaced()`, `dispose()`. |
| `Game.js` | Orchestrator: konstruiert alle Systeme, verdrahtet Services, implementiert `newGame`/`loadGame`/`saveGame`/`reset`. Enthält bewusst **keine** Spielregeln. |

### `src/config/` — Konfiguration

`balance.js` (alle Balancing-Zahlen), `gameConfig.js` (Defaults, Navigation,
Dev-Flag), `version.js` (Spiel-/Save-Version, Storage-Keys).

### `src/systems/` — Spiellogik

16 Systeme plus `EffectApplier` (kein System, sondern ein Übersetzer von
deklarativen Effektobjekten in Systemaufrufe). Details in `CLAUDE.md` § 3.2.

Zwei Systeme sind zu groß für eine Datei und in **Kollaborator-Module**
zerlegt. Diese Module besitzen keinen State-Slice und abonnieren keine Events;
sie arbeiten auf dem Slice ihres Systems wie ausgelagerte private Methoden:

```
systems/career/     JobMarket · InterviewFlow · ProbationTracker
                    WorkReferences · employmentView · CareerDay
systems/education/  EnrolmentRules · ExamEvaluator · TuitionLedger
```

Damit bleibt die Regel „genau ein schreibendes System pro Slice" unberührt:
Schreibender bleibt das jeweilige System.

### `src/data/` — Inhalte

Reine Datenmodule ohne Logik, gebündelt über `data/index.js`. Enthält Jobs,
Bildungsangebote, Wohnungen, Items, Lebensmittel, Aktivitäten, Events, NPCs,
Skills, Lebensziele, Shops, Orte, Herkünfte und Bedürfnisdefinitionen.

### `src/services/` — Persistenz

`storage.js` (defensiver localStorage-Wrapper), `SaveService.js`
(Speichern/Laden/Autosave/Validierung), `migrations.js` (Versionsmigrationen +
`reconcileWithDefaults`), `SettingsService.js`.

### `src/ui/` — Präsentation

`UIManager` (App-Shell), `Router`, `Screen` (Basisklasse), 13 Screens,
6 Komponentenmodule, 4 Modal-Content-Builder, `DebugOverlay` (nur Dev).

### `src/utils/` — Hilfsfunktionen

`math.js`, `format.js` (deutsche Formatierung), `dom.js`, `guards.js`
(`ok`/`fail`-Result-Typ), `rng.js` (seedbarer Mulberry32-Generator).

---

## 3. Systemverantwortlichkeiten

```mermaid
graph LR
    TIME[TimeSystem] -->|time:tick| NEEDS[NeedsSystem]
    TIME -->|day:changed| CAREER[CareerSystem]
    TIME -->|day:changed| HOUSING[HousingSystem]
    TIME -->|day:changed| EVENTS[EventSystem]
    TIME -->|day:changed| PLAYER[PlayerSystem]
    TIME -->|day:changed| REL[RelationshipSystem]
    TIME -->|month:changed| FIN[FinanceSystem]

    TIME -->|month:changed| EDU[EducationSystem]

    ACTIONS[ActionSystem] -->|advance| TIME
    ACTIONS --> NEEDS
    ACTIONS --> SKILLS[SkillSystem]
    ACTIONS --> CAREER
    ACTIONS --> REL
    ACTIONS --> INV[InventorySystem]
    ACTIONS -->|study_unit| EDU

    EDU -->|charge| FIN
    EDU --> NEEDS
    EDU --> SKILLS
    CAREER -->|hasQualification| EDU
    CAREER -->|trigger interview| EVENTS

    CAREER -->|deposit| FIN
    HOUSING -->|forceCharge| FIN
    SHOP[ShopSystem] --> FIN
    SHOP --> INV
    EVENTS --> EFF[EffectApplier]
    EFF --> FIN
    EFF --> NEEDS
    EFF --> INV
    EFF --> HOUSING

    NEEDS -->|player:needChanged| PLAYER
    ALL[Alle Systeme] -->|Events| NOTIF[NotificationSystem]
    ALL -->|Events| GOALS[GoalSystem]
    ALL -->|Events| STATS[StatisticsSystem]
```

Die Pfeile sind **Aufrufe öffentlicher Methoden** bzw. **Event-Abos** — niemals
Modul-Imports zwischen Systemen.

---

## 4. GameState

Ein einziges, vollständig serialisierbares Objekt mit 21 Top-Level-Slices:

```
meta · rng · player · time · needs · body · finance · career · housing
inventory · skills · education · relationships · events · actions
notifications · statistics · goals · world · settings · flags
```

Eigenschaften:

- **Ownership**: Genau ein System schreibt pro Slice (Tabelle in `CLAUDE.md`).
- **Serialisierbar**: keine Klasseninstanzen, keine Funktionen. Der RNG wird
  über `toJSON()` als `{seed, state, calls}` abgelegt und exakt
  wiederhergestellt — geladene Spielstände setzen den Zufallsstrom fort.
- **Ersetzbar**: `state.replace(next)` tauscht den kompletten Zustand; danach
  ruft `Game` bei allen Systemen `onStateReplaced()` auf, damit Caches und
  Timer neu aufgebaut werden.

Vollständige Feldbeschreibung: `docs/DATA_MODEL.md`.

---

## 5. EventBus

- **Synchron**: Ein Handler läuft vollständig, bevor das emittierende System
  weitermacht. Das macht die Simulation deterministisch und testbar.
- **Fehlertolerant**: Ein werfender Handler wird gefangen und geloggt; die
  Emission läuft weiter.
- **Iterationssicher**: Die Handler-Menge wird vor dem Dispatch kopiert, damit
  Handler sich selbst abmelden dürfen.
- **Debug**: `onAny()` und ein optionaler Verlauf (nur Dev-Build).

Eventnamen folgen `domain:pastTenseFact`. Der vollständige Katalog steht in
`src/core/events.js`; die wichtigsten:

| Event | Bedeutung |
|---|---|
| `time:tick` | Ein Simulationsschritt (max. 10 Minuten) ist vergangen |
| `time:advanced` | Ein kompletter `advance()`-Aufruf ist abgeschlossen |
| `day:changed` / `week:changed` / `month:changed` / `year:changed` | Kalendergrenze überschritten |
| `player:needChanged` / `player:needCritical` | Bedürfnisänderung / Schwellenübertritt |
| `player:moneyChanged` / `finance:transaction` | Kontobewegung |
| `career:jobStarted` / `career:shiftCompleted` / `career:salaryPaid` / `career:promoted` / `career:fired` | Karrierelebenszyklus |
| `inventory:itemAdded` / `itemRemoved` / `itemUsed` | Besitzänderung |
| `skill:xpGained` / `skill:levelUp` | Fortschritt |
| `relationship:met` / `changed` / `stageChanged` | Sozialsystem |
| `event:triggered` / `event:resolved` | Zufallsereignisse |
| `goal:progress` / `goal:completed` | Lebensziele |
| `notification:pushed` | Neue Meldung (Toast + Log) |
| `save:written` / `save:failed` | Persistenz |
| `ui:screenChanged` / `ui:modalOpened` | UI-Zustand |

---

## 6. Datenfluss

### 6.1 Zeitfortschritt

```mermaid
sequenceDiagram
    participant C as Uhr / Aktion
    participant T as TimeSystem
    participant N as NeedsSystem
    participant S as Tages-Abonnenten

    C->>T: advance(minuten)
    loop je 10 Minuten, nie über Mitternacht hinweg
        T->>T: totalMinutes += schritt
        T-->>N: time:tick
        N->>N: Verfall, Wechselwirkungen, Gesundheitsdrift
        alt Tagesgrenze überschritten
            T-->>S: day:changed
            S->>S: Miete, Lohn, Bewerbungen, Ereignisse, Geburtstag
        end
    end
    T-->>C: time:advanced
```

Verschachtelte `advance()`-Aufrufe (z. B. ein Ereignis, das Stunden kostet)
werden in eine Warteschlange gelegt und nach dem laufenden Durchlauf
abgearbeitet — der Schrittzähler bleibt konsistent.

### 6.2 Aktionsausführung

```mermaid
sequenceDiagram
    participant U as UI
    participant A as ActionSystem
    participant F as FinanceSystem
    participant T as TimeSystem
    participant H as Handler

    U->>A: execute(id, context)
    A->>A: check() — Items, Bedürfnisse, Geld, Job, Öffnungszeiten, Cooldown
    alt nicht erfüllt
        A-->>U: fail(reason) → Toast mit Begründung
    else erfüllt
        A->>F: charge(kosten)
        A->>T: advance(dauer + fahrzeit)
        A->>H: handler(activity, context)
        H->>H: Needs / Skills / Career / Relationships / Inventory
        A-->>U: action:completed
    end
```

### 6.3 Ereignis mit Entscheidung

`day:changed` → `EventSystem` würfelt → Kandidaten nach `conditions` filtern →
gewichtete Auswahl → `state.events.pending` setzen → `event:triggered` →
`UIManager` öffnet Modal und pausiert die Zeit → Spieler wählt →
`resolveChoice()` → ggf. gewichtetes Ergebnis → `EffectApplier` →
`event:resolved` → Modal schließt, Zeit läuft weiter.

### 6.4 Bildung: Kurs bis Abschluss

`EducationScreen` → `education.enroll(id)` → Gebühr über `finance.charge` →
`time.advance(30)` → `education:enrolled` (Autosave).
Danach je Lerneinheit: `ui.runAction('study_unit')` →
`ActionSystem.check` delegiert an `education.canStudy()` →
Handler `education` ruft `education.studyUnit()` → Modulgebühr →
`time.advance(unitMinutes)` → Bedürfnisse + Skill-XP (skaliert mit dem
Arbeitszeitmodell) → `education:unitCompleted`.
Abschluss: `education.takeExam()` → Punkte aus `getExamForecast()` →
sichere Grenzen oder `state.rng` → `education:graduated` → Qualifikation
dauerhaft im State → `CareerSystem.checkEligibility()` gibt die passenden
Berufe frei.

### 6.5 Bewerbungsgespräch

`career.apply(jobId)` bei `job.interview === true` → am Folgetag
`_startInterview()` → `career:interviewStarted` →
`EventSystem.trigger('event_interview_intro', { context })` — dasselbe
Ereignis- und Modalsystem wie bei Zufallsereignissen, nur mit `manual: true` und
Platzhaltern. Die gewählte Antwort wirkt über den Effektschlüssel
`interviewScore` auf `career.scoreInterview()`. Nach der letzten Frage berechnet
`InterviewFlow.finish()` die Zusagechance, würfelt über `state.rng` und ruft bei
Erfolg `acceptJob()` — inklusive Probezeit.

---

## 7. Save-System

```mermaid
graph LR
    A[GameState.toJSON] --> B[validateSaveState]
    B --> C["Payload {saveVersion, gameVersion, savedAt, summary, state}"]
    C --> D[localStorage: lifesim.save.v1]
    D --> E[JSON.parse]
    E --> F[migrate: Version für Version]
    F --> G[reconcileWithDefaults]
    G --> H[validateSaveState]
    H --> I[state.replace + onStateReplaced]
```

- **Warum localStorage**: siehe `DECISIONS.md` (D-005).
- **Migrationen**: `MIGRATIONS[n]` hebt von Version `n` auf `n+1`. Fehlt eine
  Migration, wird der Spielstand mit klarer Begründung abgelehnt statt
  halbgar geladen.
- **`reconcileWithDefaults`** legt den geladenen Zustand rekursiv auf einen
  frischen Standardzustand. Dadurch existieren neu hinzugekommene Felder immer,
  auch ohne eigene Migration.
- **Autosave-Trigger**: Tageswechsel, Jobwechsel/-ende, Umzug, aufgelöstes
  Ereignis, Lebensziel, Einschreibung, Abschluss, 6-Stunden-Intervall,
  `beforeunload`.
- **Der Speicherschlüssel bleibt `lifesim.save.v1`.** Er benennt den
  Speicherplatz, nicht das Schema — eine Umbenennung würde alte Spielstände
  unsichtbar machen (`DECISIONS.md` D-015).

**Migrationsstand**

| Von | Nach | Inhalt |
|---|---|---|
| 1 | 2 | v0.2.0: `education`-Slice, neue Karrierefelder (Probezeit, Zeugnisse, Arbeitszeitmodell, Gespräch), neun Statistikzähler |

---

## 8. UI-Architektur

```mermaid
graph TD
    UIM[UIManager] --> SB[Sidebar]
    UIM --> TB[Topbar]
    UIM --> R[Router]
    UIM --> TL[ToastLayer]
    UIM --> ML[ModalLayer]
    UIM --> SO[StartOverlay]
    UIM --> DBG["DebugOverlay (nur Dev)"]
    R --> SCR["12 Screens (Screen-Basisklasse)"]
    SCR --> PRIM["primitives.js"]
    SCR --> NP[NeedsPanel]
    SCR --> AL[ActionList]
    PRIM --> AR[AssetRegistry]
    NP --> AR
    AL --> AR
```

**Rendering-Strategie**

1. Ein Screen wird beim Navigieren neu aufgebaut und beim Verlassen entsorgt —
   es existiert immer nur ein Satz aktiver Abos.
2. Innerhalb eines Screens wird **partiell** aktualisiert: Jede
   `refreshX()`-Methode ersetzt nur ihren eigenen Container.
3. Hochfrequente Anzeigen (Uhr, Geld, Bedürfnisbalken) besitzen eigene
   DOM-Knoten und werden über `setText`/`setClass`/Breitenänderung aktualisiert
   — nie durch Neuaufbau.
4. Es gibt **keinen** `requestAnimationFrame`-Loop. Die einzige wiederkehrende
   Arbeit ist ein 250-ms-Intervall im `TimeSystem`, das nur läuft, wenn die Uhr
   nicht pausiert ist.

---

## 9. Abhängigkeiten

**Laufzeit**: keine. Kein Framework, keine Bibliothek, keine Netzwerkanfrage.

**Entwicklung**: `vite` (Dev-Server & Build), `vitest` + `jsdom` (Unit/Integration),
`@playwright/test` (E2E).

**Interne Abhängigkeitsregeln**

```
utils/     → darf nichts importieren außer utils/ und config/
config/    → darf nur utils/ importieren
data/      → darf nur config/ und andere data/ importieren
core/      → darf config/ und utils/ importieren
systems/   → darf core/, config/, data/, utils/ importieren, NIE ui/ und NIE andere systems/
services/  → darf core/, config/, utils/ importieren
assets/    → darf utils/ importieren
ui/        → darf alles importieren außer services/-Interna
```

Diese Reihenfolge ist zyklenfrei. `Game.js` ist die einzige Stelle, die alle
Systeme kennt.
