# CLAUDE.md — Entwicklerhandbuch für Life Simulator

> **Diese Datei ist die wichtigste Datei des Projekts.**
> Sie ist so geschrieben, dass ein völlig neuer Claude-Chat das Projekt **ohne
> jeden vorherigen Kontext** übernehmen und korrekt weiterentwickeln kann.
> Lies sie vollständig, bevor du eine Zeile Code änderst.

---

## 1. Projektübersicht

| | |
|---|---|
| **Projektname** | Life Simulator |
| **Genre** | Lebenssimulation / Management-Simulation (Singleplayer) |
| **Technologie** | HTML5, CSS3, modernes JavaScript (ES2022, ES Modules), Vite |
| **Bewusst NICHT verwendet** | TypeScript, React/Vue/Angular, Backend, externe UI-/Icon-Bibliotheken |
| **Zielplattform** | Desktop-Browser, optimiert für 1920 × 1080, skaliert bis ~1120 px Breite |
| **Sprache im Spiel** | Deutsch (UI, Inhalte, Dokumentation) |
| **Sprache im Code** | Englisch (Bezeichner und Kommentare) |
| **Aktuelle Version** | **0.2.0** (siehe `src/config/version.js`, `package.json`, `CHANGELOG.md`) |
| **Save-Version** | **2** (siehe `src/config/version.js`) |

### Spielziel

Der Spieler erstellt mit 18 Jahren einen Charakter und führt dessen Leben:
Bedürfnisse decken, Geld verdienen, Karriere aufbauen, Wohnung verbessern,
Fähigkeiten lernen, Freundschaften pflegen und langfristige Lebensziele
erreichen. Der Kern ist der Konflikt um **Zeit und Geld**: Jede Aktion kostet
beides, und jede Entscheidung hat spürbare Folgen in anderen Systemen.

---

## 2. Entwicklungsphilosophie

1. **Modularität** — Ein System, eine Verantwortung, eine Datei. Keine
   monolithischen `game.js`/`app.js`.
2. **Data-Driven Design** — Spielinhalte (Jobs, Items, Events, NPCs …) sind
   Daten in `src/data/`, keine Logik. Neue Inhalte brauchen **keinen** neuen
   Code.
3. **Event-Driven Architecture** — Systeme kennen einander nicht direkt,
   sondern kommunizieren über den zentralen `EventBus`.
4. **Maintainability** — Sprechende Namen, kurze Funktionen, JSDoc an jeder
   öffentlichen Methode, keine Magic Numbers.
5. **Performance** — Keine Render-Loops. Die UI aktualisiert gezielt genau die
   DOM-Knoten, deren Daten sich geändert haben.
6. **Testing** — Kernsysteme und der komplette Gameplay-Loop sind automatisiert
   getestet (Vitest + Playwright).
7. **Dokumentation** — Code, Tests und Dokumentation beschreiben denselben
   Zustand. Keine Wunschzustände in der Doku.
8. **Asset-Konsistenz** — Ausschließlich projekteigene SVG-Assets in einem
   einzigen, dokumentierten Artstyle.

---

## 3. Architektur

### 3.1 Ordnerstruktur

```
LifeSim/
├── index.html                 Einstiegs-HTML (nur Mount-Punkt + Boot-Screen)
├── vite.config.js             Dev-/Build-Konfiguration
├── vitest.config.js           Test-Konfiguration (bewusst getrennt)
├── playwright.config.js       E2E-Konfiguration
├── scripts/verify-assets.mjs  Asset-Abnahmeprüfung (npm run verify)
├── public/favicon.svg         Eigenes Favicon
├── docs/                      Fachdokumentation (siehe Abschnitt 10)
├── tests/
│   ├── helpers.js             Test-Utilities (deterministischer Seed!)
│   ├── setup.js               Vitest-Setup
│   ├── unit/                  Systemtests
│   ├── integration/           Gameplay- und UI-Tests (jsdom)
│   └── e2e/                   Playwright-Browsertests
└── src/
    ├── main.js                Bootstrap: Game + UI erzeugen, sonst nichts
    ├── core/                  Infrastruktur ohne Spielregeln
    │   ├── EventBus.js        Pub/Sub + SubscriptionGroup
    │   ├── events.js          Katalog ALLER Eventnamen
    │   ├── GameState.js       Zustandsform + createInitialState()
    │   ├── System.js          Basisklasse aller Systeme
    │   └── Game.js            Orchestrator (Lifecycle, kein Gameplay)
    ├── config/
    │   ├── balance.js         ALLE Balancing-Konstanten
    │   ├── gameConfig.js      Defaults, Navigation, Feature-Flags
    │   └── version.js         GAME_VERSION, SAVE_VERSION, Storage-Keys
    ├── systems/               Spiellogik (je Datei ein System)
    │   ├── career/           Kollaboratoren des CareerSystem (kein eigener Slice)
    │   └── education/        Kollaboratoren des EducationSystem (kein eigener Slice)
    ├── data/                  Spielinhalte (reine Daten)
    ├── services/              Persistenz & Einstellungen
    ├── assets/                SVG-Dateien + AssetRegistry + AvatarFactory
    │   ├── education/         48×48-Badges der Bildungsangebote
    │   └── icons/education/   24×24-Icons (Typ, Prüfung, Zertifikat, Einheit)
    ├── ui/                    Präsentationsschicht
    │   ├── UIManager.js       App-Shell, Modals, Shortcuts
    │   ├── Router.js          Screen-Wechsel
    │   ├── Screen.js          Basisklasse aller Screens
    │   ├── components/        Wiederverwendbare Bausteine
    │   ├── screens/           Ein Screen pro Navigationspunkt
    │   ├── modals/            Content-Builder für Dialoge
    │   └── DebugOverlay.js    Nur im Dev-Build
    ├── styles/                CSS (tokens → base → layout → components → screens → animations)
    └── utils/                 Reine Hilfsfunktionen ohne Spielwissen
```

### 3.2 Zentrale Systeme

| System | Datei | Besitzt State-Slice | Verantwortung |
|---|---|---|---|
| `time` | `TimeSystem.js` | `time` | **Einzige Zeitquelle.** Kalender, Ticks, Grenzen-Events, Echtzeit-Uhr |
| `player` | `PlayerSystem.js` | `player` | Charaktererstellung, Alterung, Lebensende |
| `needs` | `NeedsSystem.js` | `needs`, `body` | Bedürfnisverfall, Wechselwirkungen, Fitness/Ernährung, Zusammenbruch |
| `skills` | `SkillSystem.js` | `skills` | XP, Level, Level-Kurve |
| `education` | `EducationSystem.js` | `education` | Bildungsangebote, Lerneinheiten, Gebühren, Prüfungen, Abschlüsse |
| `finance` | `FinanceSystem.js` | `finance` | Kontostand, Transaktionsprotokoll, Monatsbilanzen, Dispo |
| `inventory` | `InventorySystem.js` | `inventory` | Besitz, Verbrauch, Modifikatoren, Action-Freischaltungen |
| `housing` | `HousingSystem.js` | `housing` | Mietvertrag, Kaution, Monatsabrechnung, Komfort |
| `career` | `CareerSystem.js` | `career` | Stellenmarkt, Bewerbungen, Bewerbungsgespräche, Schichten, Leistung, Probezeit, Arbeitszeugnisse, Arbeitszeitmodelle, Beförderung, Kündigung |
| `relationships` | `RelationshipSystem.js` | `relationships` | NPCs kennenlernen, Beziehungswerte, Abkühlung |
| `actions` | `ActionSystem.js` | `actions` | **Generischer Aktions-Executor** inkl. Handler-Registry |
| `shop` | `ShopSystem.js` | `world.visitedShopIds` | Kaufabwicklung (Geld + Zeit + Inventar) |
| `events` | `EventSystem.js` | `events` | Zufallsereignisse, Entscheidungen, Effektanwendung |
| `goals` | `GoalSystem.js` | `goals` | Lebensziele aus dem State ableiten |
| `statistics` | `StatisticsSystem.js` | `statistics` | Langzeitzähler |
| `notifications` | `NotificationSystem.js` | `notifications` | **Einziger Ort**, an dem Spielereignisse zu Texten werden |

Dazu zwei Services (keine Systeme, kein State-Slice):
`SaveService` (Persistenz, Autosave, Validierung) und `SettingsService`.

### 3.3 Abhängigkeiten zwischen Systemen

- Systeme **importieren einander nie**. Zugriff nur über `this.game.get('<id>')`.
- Erlaubt ist **lesender** Zugriff auf andere Systeme sowie der Aufruf ihrer
  öffentlichen Methoden (z. B. `finance.charge(...)`).
- **Verboten** ist das direkte Schreiben in einen fremden State-Slice.
- Reihenfolge: Konstruktion aller Systeme → danach `init()` bei allen. Erst in
  `init()` darf auf andere Systeme zugegriffen werden.

### 3.4 Datenfluss einer Aktion

```
UI-Klick
  → UIManager.runAction(id)
    → ActionSystem.check(id)         Voraussetzungen, gibt Result zurück
    → FinanceSystem.charge(...)      Kosten
    → TimeSystem.advance(minuten)    → time:tick → NeedsSystem verfällt
    → Handler (sleep/work/cook/education/...)
                                     → Needs/Skills/Career/Education/Relationships
    → EventBus: action:completed
      → betroffene UI-Komponenten aktualisieren sich gezielt
```

---

## 4. Coding Standards

- **Dateien**: Klassen in `PascalCase.js`, Daten/Utilities in `camelCase.js`.
- **Klassen**: `PascalCase`. Systeme heißen `<Bereich>System` und definieren
  `static get id()`.
- **Funktionen/Variablen**: `camelCase`, sprechend, Verben für Funktionen
  (`getListings`, `applyDeltas`), keine Abkürzungen.
- **Konstanten**: `SCREAMING_SNAKE_CASE`, immer `Object.freeze` bei Objekten.
- **Events**: `domain:pastTenseFact`, ausschließlich über `EVENTS` aus
  `src/core/events.js`. **Nie** String-Literale.
- **Private Methoden**: `_prefixMitUnterstrich` und `/** @private */`.
- **Kommentare**: Englisch. Jede Datei beginnt mit einem Blockkommentar, der
  Verantwortung und Besonderheiten erklärt. Kommentiere das *Warum*, nicht das
  *Was*.
- **Imports**: immer mit `.js`-Endung, relativ; Reihenfolge core → config →
  systems/data → utils.
- **Fehlerbehandlung**: Spielregelverstöße geben `ok()`/`fail()` aus
  `utils/guards.js` zurück (nie werfen). Nur echte Programmierfehler werfen.
- **Zahlen**: Kein Zahlenliteral mit Spielbedeutung im Code — immer aus
  `config/balance.js` oder `src/data/`.

---

## 5. Architekturregeln

### Claude **darf**

- neue Systeme in `src/systems/` anlegen (mit eigenem State-Slice + Doku)
- neue Inhalte in `src/data/` ergänzen (bevorzugter Weg für Features)
- neue Screens/Komponenten in `src/ui/` ergänzen
- Balancing in `src/config/balance.js` anpassen und in `docs/BALANCING.md`
  dokumentieren
- neue Events in `src/core/events.js` **ergänzen** (nie umbenennen ohne Migration)

### Claude **darf nicht**

- monolithische Dateien erzeugen (Richtwert: > 600 Zeilen ⇒ aufteilen). Große
  Systeme werden in **Kollaborator-Module** unter `systems/<system>/` zerlegt.
  Diese Module sind keine Systeme: kein eigener State-Slice, keine
  Event-Abos — sie arbeiten auf dem Slice ihres Systems, wie ausgelagerte
  private Methoden (Vorbild: `systems/career/`, `systems/education/`).
- Business-Logik in UI-Komponenten schreiben
- den `GameState` aus der UI heraus direkt verändern
- Magic Numbers in Systemen oder Screens verwenden
- ein bestehendes System duplizieren oder ein zweites System für dieselbe
  Verantwortung anlegen
- `Math.random()` in Spiellogik verwenden (nur `state.rng`, sonst brechen
  Determinismus und Save-Kompatibilität)
- eine eigene Zeitrechnung außerhalb des `TimeSystem` einführen
- externe Assets, Icon-Packs, Webfonts oder CDN-Ressourcen einbinden
- Änderungen vornehmen, ohne vorher die bestehende Architektur zu untersuchen

---

## 6. UI-Regeln

- **Designsystem**: Alle Farben, Abstände, Radien und Schriftgrößen kommen aus
  `src/styles/tokens.css`. Keine Hex-Farbe in einer Komponenten-CSS-Datei.
- **Komponentenwiederverwendung**: Zuerst in `ui/components/primitives.js`
  nachsehen (`button`, `card`, `badge`, `statTile`, `progressBar`, `table`,
  `emptyState`, `definitionList`, `field`, `toggle`, `segmented`, …). Erst wenn
  dort nichts passt, eine neue Primitive ergänzen — nicht lokal improvisieren.
- **Responsive Desktop**: Grid-Layouts mit `minmax()`; Breakpoints bei 1280 px
  (Spalten zusammenlegen) und 1120 px (Sidebar auf Icons reduzieren).
- **Modal-System**: Ausschließlich über `ui.modals.open({...})`. Der
  `ModalLayer` übernimmt Fokusfalle, Escape und Warteschlange. Nie ein eigenes
  Overlay bauen.
- **Notification-System**: UI erzeugt **keine** Spieltexte. Dauerhafte Meldungen
  kommen aus dem `NotificationSystem`; `ui.toast()` ist ausschließlich für
  direktes Interaktionsfeedback (z. B. „Kauf nicht möglich").
- **Screens** erben von `Screen`, abonnieren über `this.subs` und räumen in
  `onUnmount()` auf.
- **Accessibility**: semantische Elemente, `<button>` statt klickbarer `div`s,
  `aria-label` bei Icon-Buttons, sichtbare Focus-States, Skip-Link,
  `role="progressbar"` an allen Balken.

---

## 7. State-Regeln

- Der `GameState` ist ein **einfaches, serialisierbares Objekt**. Keine
  Klasseninstanzen, keine Funktionen, keine `Map`/`Set` im State (Ausnahme: der
  RNG wird über `toJSON()`/`fromJSON()` serialisiert).
- **Genau ein System pro Slice darf schreiben** (Tabelle in Abschnitt 3.2).
- Lesen ist allen erlaubt, auch der UI.
- Änderungen werden über den `EventBus` bekannt gegeben — der Schreibende
  emittiert, nicht der Lesende.
- Systeme implementieren `onStateReplaced()`, wenn sie abgeleitete Daten
  zwischenspeichern (z. B. `InventorySystem` seinen Modifier-Cache).
- Keine globalen Variablen. Der einzige globale Zugriff ist `window.__LIFESIM__`
  und existiert **nur im Dev-Build**.

---

## 8. Save-Regeln

- Format: `{ saveVersion, gameVersion, savedAt, summary, state }` in
  `localStorage` unter `lifesim.save.v1`. **Der Schlüsselname benennt den
  Speicherplatz, nicht das Schema — er darf nicht mit `SAVE_VERSION` wandern
  (siehe `DECISIONS.md` D-015).**
- **Versionierung**: `SAVE_VERSION` in `src/config/version.js`.
- **Migration**: Jede Schemaänderung braucht
  1. `SAVE_VERSION` erhöhen,
  2. Eintrag `MIGRATIONS[alteVersion] = (data) => neueDaten` in
     `src/services/migrations.js`,
  3. Test in `tests/unit/save.test.js`,
  4. Eintrag in `CHANGELOG.md` und `docs/DATA_MODEL.md`.
- **Validierung**: `validateSaveState()` prüft alle Pflicht-Slices und
  Wertebereiche. Danach wird der Zustand über `reconcileWithDefaults()` auf den
  aktuellen Standardzustand gelegt — neue Felder existieren dadurch immer.
- **Robustheit**: Ein kaputter, fremder oder zu neuer Spielstand darf das
  laufende Spiel niemals zerstören; er wird mit lesbarer Begründung abgelehnt.
- **Autosave** bei: Tageswechsel, Jobwechsel/Jobende, Umzug, aufgelöstem
  Ereignis, erreichtem Lebensziel, Einschreibung, Abschluss, alle 6
  Spielstunden, beim Verlassen der Seite.
- **Bereits umgesetzte Migration:** `MIGRATIONS[1]` (v1 → v2) ergänzt den
  `education`-Slice, die Karrierefelder für Probezeit, Arbeitszeugnisse,
  Arbeitszeitmodell und Bewerbungsgespräch sowie neun Statistikzähler.

---

## 9. Asset-Regeln

> **Das Projekt verwendet ausschließlich eigens für dieses Projekt erstellte
> Assets. Externe Asset-Packs, Stock-Assets, externe Icons, fremde Bilder und
> zufällig aus dem Internet geladene Ressourcen sind verboten.**

Konkret verboten:

- externe Icon-Packs (Font Awesome, Material Icons, Lucide, Bootstrap Icons,
  Heroicons, …)
- Stock-Grafiken und Stock-Fotos
- kopierte Assets aus anderen Spielen oder Projekten
- **Emojis als fertige UI-/Game-Assets**
- fremde Charakter-, Environment- oder Shop-Assets
- fremde Logos und reale Markenlogos
- extern geladene Bildressourcen, Icon-CDNs, Asset-CDNs
- **externe Webfonts** (auch keine Google Fonts) — es gilt der System-Font-Stack

Weitere verbindliche Regeln:

- Jedes Asset ist eine `.svg`-Datei unter `src/assets/` und wird über die
  `AssetRegistry` geladen — **niemals über hartcodierte Pfade**.
- Neue Assets folgen zwingend `docs/ART_DIRECTION.md` (ViewBox, Linienstärke,
  Rundungen, Palette, Detailgrad).
- Charaktere werden von der `AvatarFactory` aus modularen Einzelteilen
  gezeichnet. NPCs dürfen **nie** nur durch Namen oder Initialen dargestellt
  werden.
- Das Spiel muss vollständig **offline** funktionieren.
- `npm run verify` prüft diese Regeln automatisiert und muss grün sein.

---

## 10. Testing-Regeln

**Verpflichtend getestet** (nichts davon darf ungetestet bleiben):

| Bereich | Ort |
|---|---|
| Zeit & Kalender | `tests/unit/time.test.js` |
| Bedürfnisse & Wechselwirkungen | `tests/unit/needs.test.js` |
| Finanzen inkl. Miete & Dispo | `tests/unit/finance.test.js` |
| Skills & XP-Kurve | `tests/unit/skills.test.js` |
| Karriere (Bewerbung → Schicht → Lohn → Beförderung) | `tests/unit/career.test.js` |
| Inventar & Shops | `tests/unit/inventory.test.js` |
| Save/Load/Migration/Validierung | `tests/unit/save.test.js` |
| Assets & Avatare | `tests/unit/assets.test.js` |
| Bildung (Einschreiben → Lernen → Prüfung → Abschluss) | `tests/unit/education.test.js` |
| Kompletter Gameplay-Loop | `tests/integration/gameplay.test.js` |
| Echte UI-Bedienung | `tests/integration/ui.test.js` |
| Browser-Abnahme | `tests/e2e/game.spec.js` |

Regeln:

- **Neues System ⇒ neue Testdatei.** Neue Aktion/Job/Event ⇒ Test im passenden
  vorhandenen File.
- Tests greifen **nur auf öffentliche APIs** zu. Kein direktes Schreiben in den
  State, um eine Prüfung zu umgehen.
- Tests müssen deterministisch sein: `createTestGame()` setzt einen festen
  RNG-Seed. Wer Zeit vorspult, nutzt `sustainNeeds()` statt den Charakter
  verhungern zu lassen.
- Die E2E-Suite schlägt bei **jedem** Konsolenfehler und **jedem**
  fehlgeschlagenen Request fehl. Das ist die Absicherung gegen Asset-Fehler.

---

## 11. Dokumentationsregeln

Nach **jeder** Änderung zu aktualisieren:

| Änderung | Dateien |
|---|---|
| immer | `CHANGELOG.md`, `PROJECT_STATE.md` |
| neues/geändertes System | `docs/ARCHITECTURE.md`, ggf. `CLAUDE.md` |
| neue Datenstruktur | `docs/DATA_MODEL.md` |
| Balancing | `docs/BALANCING.md` |
| neue Assets | `docs/ART_DIRECTION.md` |
| neue Tests | `docs/TESTING.md` |
| abgeschlossenes Roadmap-Paket | `ROADMAP.md` |
| Architekturentscheidung | `DECISIONS.md` |

---

## 12. Workflow bei jedem neuen Auftrag

1. `CLAUDE.md` lesen (diese Datei).
2. `PROJECT_STATE.md` lesen — was ist tatsächlich fertig?
3. `ROADMAP.md` lesen — was ist der geplante nächste Schritt?
4. `DECISIONS.md` lesen — welche Entscheidungen sind bereits getroffen?
5. Letzten relevanten Abschnitt in `CHANGELOG.md` lesen.
6. Den betroffenen Code untersuchen (**vor** dem Schreiben).
7. Bei Asset-Betroffenheit `docs/ART_DIRECTION.md` prüfen.
8. Erst danach implementieren.

---

## 13. Abschlussworkflow nach jedem Arbeitspaket

1. `npm test` (Vitest) ausführen — muss grün sein.
2. `npm run verify` (Asset-Abnahme) ausführen — muss grün sein.
3. `npm run build` ausführen — muss fehlerfrei durchlaufen.
4. `npm run test:e2e` ausführen, wenn UI oder Assets betroffen sind.
5. Dokumentation aktualisieren (Abschnitt 11).
6. `PROJECT_STATE.md`, `CHANGELOG.md` und `ROADMAP.md` aktualisieren.

Danach **exakt** berichten:

- Was wurde umgesetzt?
- Welche Dateien wurden erstellt?
- Welche Dateien wurden geändert?
- Welche Tests wurden durchgeführt?
- Welche Tests waren erfolgreich?
- Gibt es bekannte Probleme?
- Was ist der nächste logische Schritt?

---

## 14. Häufige Aufgaben — Kochrezepte

**Neue Aktivität hinzufügen**
1. Eintrag in `src/data/activities.js` (Kategorie, Dauer, Ort, Kosten,
   Voraussetzungen, Effekte, Skill-XP, Cooldown).
2. Icon `src/assets/icons/actions/<name>.svg` nach Art Direction anlegen.
3. Braucht sie Sonderlogik? Handler in `ActionSystem._handlers` ergänzen —
   **kein** `switch` über Aktions-IDs.
4. Test in `tests/integration/gameplay.test.js`, `npm run verify`.

**Neuen Job hinzufügen**
1. Eintrag in `src/data/jobs.js` inkl. `titles[]` für alle Karrierelevel,
   `employmentModels`, `probation` und `interview`.
2. Verlangt er einen Abschluss? Dann `requirements.qualifications` mit einer id
   aus `src/data/education.js` füllen.
3. Icon `src/assets/jobs/<name>.svg`.
4. `docs/BALANCING.md` um die Lohnzeile ergänzen.

**Neues Bildungsangebot hinzufügen**
1. Eintrag in `src/data/education.js` (Typ, Anbieter, Kosten, Zahlungsmodell,
   Einheiten, Mindestdauer, Prüfung, Qualifikation, `careerPathIds`).
2. Badge `src/assets/education/<name>.svg` nach Art Direction (48 × 48).
3. Mindestens einen Beruf ergänzen oder erweitern, der die neue Qualifikation
   verlangt — ein Abschluss ohne Karrierewirkung ist unzulässig.
4. `docs/BALANCING.md` (Tabelle in § 6a) und `docs/DATA_MODEL.md` ergänzen.
5. Test in `tests/unit/education.test.js`, `npm run verify`.

**Neues Zufallsereignis hinzufügen**
1. Eintrag in `src/data/events.js` (`conditions`, `weight`, `cooldownDays`,
   `choices` oder `autoEffects`).
2. Icon `src/assets/icons/events/<name>.svg`.
3. Nur bereits unterstützte Effekt-Schlüssel verwenden — sonst zuerst
   `EffectApplier` erweitern **und dokumentieren**.

**Neues Item hinzufügen**
1. Eintrag in `src/data/items.js` bzw. `foods.js` inkl. `shopIds`.
2. Icon `src/assets/items/<name>.svg` bzw. `src/assets/foods/<name>.svg`.
3. Neue `modifiers`-Schlüssel müssen von einem System auch **gelesen** werden.

---

## 15. Bekannte Fallstricke

- `TimeSystem.advance()` ist re-entrant-sicher: Aufrufe aus einem Handler
  heraus werden in eine Warteschlange gelegt. Verlasse dich niemals darauf,
  dass die Zeit nach deinem `advance()` exakt um den angeforderten Betrag
  gestiegen ist — ein Zusammenbruch oder Ereignis kann zusätzlich Zeit kosten.
- Bedürfnisse mit `inverted: true` (Stress) sind umgekehrt: **hoch ist
  schlecht**. Alle Schwellenprüfungen müssen das berücksichtigen.
- `InventorySystem` cached Modifikatoren. Wer den Inventar-State umgeht,
  bekommt veraltete Werte — immer `add`/`remove`/`consume` verwenden.
- Der Lohn wird **wöchentlich montags** ausgezahlt, nicht monatlich
  (siehe `DECISIONS.md`).
- `[hidden]` wird in `base.css` global mit `display: none !important`
  erzwungen, weil Komponenten eigene `display`-Werte setzen.
- Es ist immer **höchstens ein** Bildungsangebot belegt (`education.current`).
  Wer ein zweites starten will, bekommt `already_enrolled` — siehe D-014.
- Die Schichtlänge hängt seit v0.2.0 vom Arbeitszeitmodell ab. Nie
  `job.schedule.hours` direkt verwenden, sondern `career.getShiftHours()` bzw.
  `shiftHours(job, model)`.
- Bewerbungsgespräche laufen über ganz normale Lebensereignisse mit
  `manual: true`. Wartet bereits ein Zufallsereignis, verschiebt sich der
  Gesprächsstart auf den nächsten Tageswechsel.
