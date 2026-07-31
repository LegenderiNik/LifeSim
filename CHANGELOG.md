# Changelog

Alle nennenswerten Änderungen an diesem Projekt werden hier dokumentiert.

Das Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/),
die Versionierung folgt [Semantic Versioning](https://semver.org/lang/de/).

---

## [0.2.0] — 2026-07-31 — Bildung und erweiterte Karriere

Der Karriereweg bekommt eine echte Vorstufe: formale Qualifikationen, die Zeit
und Geld kosten und qualifizierte Berufe freischalten.

### Added

**Bildungssystem**
- Neues `EducationSystem` mit eigenem State-Slice `education`
- Acht Bildungsangebote von Abendkurs bis Hochschulabschluss
  (`src/data/education.js`), vollständig datengetrieben
- Drei Zahlungsmodelle: komplett bei Einschreibung, pro Lerneinheit,
  monatliche Raten (Rateneinzug beim Monatswechsel)
- Lerneinheiten als reguläre Aktion `study_unit` über den `ActionSystem`-Handler
  `education` — inklusive Zeitverbrauch, Bedürfniskosten und Skill-XP
- Prüfungssystem mit nachvollziehbarer Punkteberechnung aus Kursfortschritt,
  relevanten Fähigkeiten, Stimmung, Energie, Stress und Prüfungsversuchen
- Sichere Bestehensgrenze (≥ 94 Punkte) und sichere Nichtbestehensgrenze
  (≤ 22 Punkte); dazwischen entscheidet der gespeicherte RNG
- Wiederholungsprüfungen mit Gebühr, Sperrfrist und Erfahrungsbonus
- Pausieren, Fortsetzen und Abbrechen mit anteiliger Erstattung und Sperrfrist
- Dauerhafte Qualifikationen mit Note, Datum und Stufe; vollständige
  Bildungshistorie
- Vereinbarkeit von Beruf und Bildung: Lernertrag und Stresskosten hängen vom
  Arbeitszeitmodell ab (ohne Job ×1,15 / Teilzeit ×1,0 / Vollzeit ×0,78)

**Karriere**
- Formale Abschlüsse als eigener Anforderungstyp in `checkEligibility()`
- Acht neue qualifizierte Berufe (Pflegehilfskraft, Pflegefachassistenz,
  Kundenberatung, Buchhaltung, IT-Systemadministration, UX Design, Data
  Analytics, Abteilungsleitung)
- Bewerbungsgespräche als echte Ereignisse mit Entscheidungen; der
  Gesprächswert entsteht aus Abschluss, Skills, Berufserfahrung,
  Arbeitszeugnissen, Zuverlässigkeit, Stimmung, Stress und den Antworten
- Probezeit mit den Ergebnissen bestanden, verlängert und nicht bestanden
- Arbeitszeugnisse mit Note, Zeitraum und Leistungsbewertung; sie erhöhen
  dauerhaft die Bewerbungschance
- Teilzeit- und Vollzeitmodelle mit Auswirkung auf Arbeitszeit, Einkommen,
  Stress, Beförderungstempo und Bildungsvereinbarkeit

**Oberfläche & Assets**
- Neuer Hauptscreen „Bildung" mit Bildungsstand, laufendem Kurs,
  Prüfungsvorschau, Angebotskatalog und Bildungshistorie
- Karriere-Screen zeigt Qualifikationslücken, Probezeit, Arbeitszeitmodell
  und Arbeitszeugnisse
- Charakter-Screen listet erworbene Abschlüsse
- 27 neue projekteigene SVG-Assets (Navigation, Bildungstypen, Programme,
  Prüfung, Zertifikat, Gespräch, sechs Berufsbadges)

**Statistiken & Ziele**
- Neue Statistikgruppe „Bildung" mit sechs Zählern sowie drei neue
  Karrierestatistiken (Gespräche, Probezeiten, Arbeitszeugnisse)
- Vier neue Lebensziele: Erster Abschluss, Qualifizierter Beruf, Akademischer
  Grad, Lebenslanges Lernen

### Changed

- `SAVE_VERSION` von 1 auf 2 erhöht; der localStorage-Schlüssel
  `lifesim.save.v1` bleibt unverändert, damit alte Spielstände gefunden werden
- Navigation umsortiert: „Bildung" liegt auf Taste 5, die folgenden Einträge
  rücken um eine Position weiter, „Soziales" hat keinen Kurzbefehl mehr
- `weeklyHours(job)` akzeptiert jetzt ein Arbeitszeitmodell; neu sind
  `shiftHours(job, model)` und `supportsModel(job, model)`
- `EventSystem` unterstützt `manual: true` (nie zufällig ausgelöst) und
  `{platzhalter}`-Interpolation aus einem Kontextobjekt
- `EffectApplier` kennt den neuen Effektschlüssel `interviewScore`
- Beförderungen sind während einer laufenden Probezeit gesperrt

### Fixed

- Playwright-Tests, deren Namen mehr behaupteten als ihre Assertions belegten,
  prüfen jetzt tatsächlich Mengen- und Bedürfnisänderungen beim Essen, die
  Veränderung des Beziehungswertes, die Begründung gesperrter Umzüge und die
  Wirkung wichtiger Schaltflächen (neuer Test 19b)

### Migration

- `MIGRATIONS[1]` ergänzt den `education`-Slice, die neuen Karrierefelder
  (`shiftsAtJob`, `missedShiftsAtJob`, `employmentModel`, `modelChangedDay`,
  `probation`, `references`, `interview`) und die neun neuen Statistikzähler
- Bestehende Anstellungen bleiben unbefristet: die Migration erzeugt keine
  nachträgliche Probezeit
- Alle vorhandenen Daten inklusive RNG-Zustand bleiben unverändert erhalten

---

## [0.1.0] — 2026-07-31

Erste vollständig spielbare Version. Kompletter Gameplay-Loop von der
Charaktererstellung bis zum Speichern und Weiterspielen.

### Added

**Kern & Architektur**
- Vite-Projektsetup mit ES-Modulen, ohne Laufzeitabhängigkeiten
- `EventBus` mit synchroner Zustellung, Fehlerisolierung und `SubscriptionGroup`
- Zentraler Eventkatalog (`src/core/events.js`) mit 60 benannten Events
- `GameState` mit 20 Slices, festem Besitzer je Slice und Serialisierung
- `Game`-Orchestrator für Lifecycle (neues Spiel, laden, speichern, zurücksetzen)
- `System`-Basisklasse mit `init` / `onStateReplaced` / `dispose`

**Zeit**
- `TimeSystem` als einzige Zeitquelle: Minuten, Stunden, Tage, Wochen, Monate, Jahre
- Eigener 365-Tage-Kalender mit deutschen Monats- und Wochentagsnamen
- Simulationsschritte von maximal 10 Minuten, nie über Mitternacht hinweg
- Warteschlange für verschachtelte Zeitsprünge
- Vier Geschwindigkeiten: Pause, 1×, 2×, 4×

**Bedürfnisse & Körper**
- Sieben Bedürfnisse (Sättigung, Energie, Hygiene, Stimmung, Gesundheit, Stress, Soziales)
- Acht Wechselwirkungsregeln zwischen Bedürfnissen
- Langzeitwerte Fitness und Ernährung mit Einfluss auf die Gesundheit
- Zusammenbruch mit Zwangsschlaf bei vollständig aufgebrauchter Energie
- Eigenes Verfallsprofil während des Schlafs

**Spieler**
- Charaktererstellung mit Name, Geschlecht, Aussehen, Herkunft und Startkapital
- Sechs Herkünfte mit unterschiedlichen Startboni
- Alterung mit sieben Altersstufen (Energie, Gesundheitsdrift, Fitnessgrenze)
- Lebensende durch Alter oder Gesundheit mit Abschlussbildschirm

**Aktionen**
- Generisches Aktionssystem mit neun benannten Handlern statt Sonderfällen
- 28 Aktivitäten in sechs Kategorien
- Voraussetzungsprüfung für Gegenstände, Bedürfnisse, Geld, Job, Öffnungszeiten und Abklingzeiten
- Fahrzeit und Fahrtkosten je Ort, reduziert durch das Stadtrad

**Karriere**
- 8 Berufe mit je 5 Karrierestufen und eigenen Titeln
- Bewerbungen mit berechneter Erfolgschance, Antwort am Folgetag, Sperrfrist
- Schichtfenster, Schichtwertung, Leistung und Zuverlässigkeit
- Wöchentliche Lohnauszahlung montags, Beförderungen, Abmahnungen, Kündigung
- Überstunden mit 125 % Lohn und 150 % Stress

**Finanzen**
- Kontostand, vollständiges Transaktionsprotokoll (13 Kategorien), Monatsbilanzen
- Fixkostenübersicht, Dispolimit mit Tageszins, Mahngebühr

**Wohnen**
- 5 Wohnungen mit Miete, Nebenkosten, Größe, Komfort und Einkommensnachweis
- Kaution mit 70 % Rückzahlung beim Auszug, monatliche Abrechnung am Ersten
- Komfort beeinflusst Schlafqualität und tägliche Stimmung

**Inventar & Einkaufen**
- Stapelbare, ladungsbasierte und dauerhafte Gegenstände
- 24 Gegenstände und 12 Lebensmittel mit Effekten und passiven Modifikatoren
- Gegenstände schalten Aktionen frei (Laptop, Konsole, Hanteln, Yogamatte, …)
- 7 Geschäfte mit Öffnungszeiten; Sortiment vollständig datengetrieben

**Skills**
- 6 Fähigkeiten, Level 1–10, geometrische XP-Kurve
- XP aus Aktivitäten und Arbeit, Boni durch Gegenstände und Stimmung

**Soziales**
- 8 NPCs mit Persönlichkeit, Interessen, Biografie und eigenem Avatar
- Beziehungswerte 0–100 in fünf Stufen, Abkühlung ohne Kontakt
- Kennenlernen, gemeinsame Zeit, Telefonate

**Ereignisse**
- 17 Zufallsereignisse mit Bedingungen, Gewichtung und Sperrfristen
- Entscheidungen mit gewichteten Ergebnissen, geteilter `EffectApplier`

**Ziele, Statistiken, Benachrichtigungen**
- 14 Lebensziele, direkt aus dem Spielzustand abgeleitet
- 21 Langzeitstatistiken in fünf Gruppen
- Zentrales Benachrichtigungssystem mit Toasts und Verlauf

**Speichern**
- Versionierter Spielstand in `localStorage` mit Validierung
- Migrationsinfrastruktur und Abgleich mit dem Standardzustand
- Autosave bei Tageswechsel, Jobwechsel, Umzug, Ereignis, Lebensziel, Intervall und Seitenverlassen

**Oberfläche**
- App-Shell aus Sidebar, Topbar, Inhaltsbereich, Toast- und Modal-Ebene
- 12 Screens: Dashboard, Aktivitäten, Charakter, Karriere, Finanzen, Wohnen, Inventar, Einkaufen, Skills, Soziales, Statistiken, Einstellungen
- Startbildschirm mit Spielstandvorschau und Charaktererstellung
- Modal-System mit Fokusfalle, Escape-Behandlung und Warteschlange
- Tastaturnavigation (1–9/0, Leertaste, Escape), Skip-Link, Focus-States
- Einstellungen: Autosave, Animationen, UI-Skalierung, Standardgeschwindigkeit, Sicherheitsabfragen
- Debug-Overlay (F9), ausschließlich im Dev-Build

**Assets**
- 185 projekteigene SVG-Dateien: 12 Navigations-, 7 Bedürfnis-, 26 UI-, 6 Skill-, 12 Kategorie-, 28 Aktions-, 17 Ereignis- und 6 Herkunfts-Icons, 24 Gegenstände, 12 Lebensmittel, 8 Berufs-Badges, 14 Orte, 5 Wohnungsillustrationen, 8 Logos
- `AssetRegistry` mit Build-Zeit-Bündelung und Alias-Unterstützung
- `AvatarFactory` für modulare Charakteravatare aus rund 40 Bausteinen
- Eigenes Favicon

**Tests**
- 126 Vitest-Tests in 10 Dateien (Unit, Gameplay-Integration, UI-Integration)
- 10 Playwright-E2E-Tests gegen den Produktionsbuild
- Asset-Abnahmeskript `npm run verify`

**Dokumentation**
- `CLAUDE.md`, `PROJECT_STATE.md`, `ROADMAP.md`, `DECISIONS.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `README.md`
- `docs/`: `GAME_DESIGN.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `BALANCING.md`, `ART_DIRECTION.md`, `TESTING.md`

### Changed

- **Balancing (Energie):** Arbeitsenergiekosten von 6.4 auf 2.6 pro Stunde,
  passiver Energieverfall von 4.2 auf 3.4 pro Stunde, Schlafgewinn von 13.5 auf
  14.5 pro Stunde. Vorher verbrauchte eine einzelne Schicht nahezu die gesamte
  Energieleiste, wodurch der Charakter noch am selben Abend zusammenbrach.
  Aufgedeckt durch den Integrationstest „überlebt eine realistisch gespielte
  Woche".
- **Balancing (Hygiene):** Verfall von 2.4 auf 2.0 pro Stunde, Duschen von +42
  auf +52. Eine Dusche pro Tag deckt den Bedarf jetzt knapp.
- **Balancing (Soziales):** Verfall von 1.5 auf 1.1 pro Stunde.
- **Balancing (Bewerbungen):** Chancenformel neu gewichtet. Wer die
  Anforderungen erfüllt, startet bei 0.75 statt 0.5; der Schwierigkeitsabzug
  sank von 0.55 auf 0.45. Einstiegsjobs liegen damit bei 55–59 % statt 24–29 %.
- **Soziales:** Die allererste Bekanntschaft gelingt garantiert. Eine
  fehlgeschlagene erste Kontaktaufnahme kostete 90 Minuten und 10 € ohne jedes
  Ergebnis.
- **Einkaufen:** Der Mengenkauf heißt „5× kaufen" und ist ein sekundärer Button
  statt eines schwer erkennbaren Ghost-Buttons „×5".

### Fixed

- `[hidden]`-Elemente waren sichtbar, weil Komponenten eigene `display`-Werte
  setzen. Alle Navigationseinträge zeigten dadurch einen leeren Zähler-Punkt.
  Behoben durch globales `[hidden] { display: none !important; }`.
- Der „Zurück"-Pfeil in der Charaktererstellung zeigte nach rechts: Die
  Regel `.icon.is-flipped svg, .is-flipped` drehte Wrapper **und** SVG,
  wodurch sich die Rotationen zu 360° aufhoben.
- Vitest löste die Projektwurzel auf `public/` auf und fand keine Tests.
  Behoben durch eine eigene `vitest.config.js` mit explizitem `root`.
- `vite preview` war unter `127.0.0.1` nicht erreichbar, wodurch der
  Playwright-Webserver in einen Timeout lief. Behoben durch
  `--host 127.0.0.1`.
- Ein Finanztest schlug sporadisch fehl, weil ein Zufallsereignis den
  Kontostand verschob. Behoben durch einen festen RNG-Seed in den Tests und
  eine präzisere Prüfung auf die Zinsbuchung.
- `ShopSystem.getPrice()` durchsuchte alle Shopkataloge, statt das Produkt
  direkt aufzulösen.

### Technical

- Strikte Trennung: `utils` → `config` → `data` → `core` → `systems` → `ui`,
  zyklenfrei. Systeme importieren einander nie.
- Deterministischer Mulberry32-Zufallsgenerator als Teil des Spielstands;
  `Math.random()` ist in Spiellogik nicht erlaubt.
- Result-Objekte (`ok`/`fail`) für Spielregelverstöße statt Exceptions.
- Getrennte Konfigurationen für Vite, Vitest und Playwright.
- Produktionsbuild: 350 kB JS (92 kB gzip) und 47 kB CSS (8 kB gzip),
  inklusive aller 185 Assets, ohne eine einzige Netzwerkanfrage zur Laufzeit.

[0.1.0]: https://example.invalid/life-simulator/releases/0.1.0
