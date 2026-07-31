# Life Simulator

Eine moderne Lebenssimulation für den Desktop-Browser. Erstelle mit 18 Jahren
einen Charakter und führe dessen Leben: Bedürfnisse decken, arbeiten, Geld
verwalten, Abschlüsse erwerben, umziehen, Freundschaften pflegen und
langfristige Lebensziele erreichen.

Gebaut mit **HTML5, CSS3 und Vanilla JavaScript (ES2022)** — ohne UI-Framework,
ohne Backend, ohne eine einzige Laufzeitabhängigkeit. Alle 212 Grafiken wurden
eigens für dieses Projekt erstellt; das Spiel funktioniert vollständig offline.

**Version 0.2.0** · Save-Version 2 · Deutsch

---

## Features

### Simulation
- **Zentrales Zeitsystem** — Minuten bis Jahre, eigener 365-Tage-Kalender,
  vier Geschwindigkeiten (Pause, 1×, 2×, 4×)
- **Sieben Bedürfnisse** — Sättigung, Energie, Hygiene, Stimmung, Gesundheit,
  Stress, Soziales, verbunden durch acht Wechselwirkungsregeln
- **Langzeitwerte** — Fitness und Ernährung steuern die Gesundheitsentwicklung
- **Alterung** — sieben Altersstufen beeinflussen Energie, Gesundheit und
  Fitnessgrenze

### Gameplay
- **29 Aktivitäten** in sechs Kategorien, jede mit Zeit-, Geld- und
  Bedürfniskosten
- **16 Berufe mit je 5 Karrierestufen** — Bewerbungen mit berechneter
  Erfolgschance, Schichtfenster, Arbeitsleistung, Zuverlässigkeit,
  Beförderungen, Abmahnungen und Kündigung
- **8 Bildungsangebote** vom Abendkurs bis zum Master — Kursgebühren in drei
  Zahlungsmodellen, Lerneinheiten, Prüfungen mit nachvollziehbarer
  Punkteberechnung und dauerhaften Abschlüssen
- **Qualifizierte Berufe** hinter echten Abschlüssen — mit Bewerbungsgespräch,
  Probezeit und Arbeitszeugnis
- **Teilzeit und Vollzeit** mit spürbaren Folgen für Einkommen, Stress,
  Beförderungstempo und Lernertrag
- **Vollständiges Finanzsystem** — Transaktionsprotokoll mit 13 Kategorien,
  Monatsbilanzen, Fixkostenübersicht, Dispo mit Tageszins
- **5 Wohnungen** vom WG-Zimmer bis zum Dachloft, mit Kaution,
  Einkommensnachweis und Komfort, der die Schlafqualität bestimmt
- **7 Geschäfte mit 36 Produkten** — Öffnungszeiten, Fahrtkosten, Gegenstände,
  die neue Aktivitäten freischalten
- **6 Fähigkeiten** mit Level 1–10 und geometrischer XP-Kurve
- **8 NPCs** mit eigener Persönlichkeit, Biografie und individuellem Avatar
- **19 Ereignisse** mit echten Entscheidungen und gewichteten Ausgängen
- **18 Lebensziele** und **30 Langzeitstatistiken**

### Technik & Oberfläche
- Dark-Mode-Dashboard, optimiert für 1920 × 1080, skaliert bis ~1120 px
- 13 Screens mit Tastatursteuerung (1–9/0, Leertaste, Escape)
- Versioniertes Save-System mit Validierung, echtem Migrationspfad (1 → 2) und
  neun Autosave-Auslösern
- Deterministischer, seedbarer Zufallsgenerator als Teil des Spielstands
- Debug-Overlay (F9), ausschließlich im Entwicklungsmodus

---

## Installation

Voraussetzung: **Node.js 18 oder neuer** (entwickelt mit Node 24).

```bash
npm install
```

Optional, einmalig für die Browser-Tests:

```bash
npm run test:e2e:install
```

---

## Start

```bash
npm run dev
```

Danach `http://localhost:5173` öffnen.

---

## Development

| Befehl | Beschreibung |
|---|---|
| `npm run dev` | Entwicklungsserver mit Hot Reload |
| `npm run build` | Produktionsbuild nach `dist/` |
| `npm run preview` | Produktionsbuild lokal auf Port 4173 ausliefern |
| `npm run verify` | Asset-Abnahme: prüft alle 185 SVG-Dateien und alle Referenzen |

---

## Tests

```bash
npm test              # 126 Unit- und Integrationstests (Vitest + jsdom)
npm run test:watch    # Watch-Modus
npm run test:coverage # Abdeckungsbericht
npm run test:e2e      # 10 End-to-End-Tests im Browser (Playwright, Chromium)
```

Die E2E-Suite läuft gegen den Produktionsbuild und schlägt bei **jedem**
Konsolenfehler und **jedem** fehlgeschlagenen Request fehl.

Aktueller Stand: **126/126** Vitest-Tests und **10/10** Playwright-Tests grün,
Asset-Abnahme ohne Befund. Details in [docs/TESTING.md](docs/TESTING.md).

---

## Ordnerstruktur

```
src/
├── main.js          Bootstrap
├── core/            EventBus, GameState, System-Basisklasse, Game-Orchestrator
├── config/          Balancing, Defaults, Versionen
├── systems/         15 Gameplay-Systeme (je ein State-Slice)
├── data/            Spielinhalte als reine Daten
├── services/        Speichern, Laden, Einstellungen
├── assets/          185 SVG-Dateien, AssetRegistry, AvatarFactory
├── ui/              UIManager, Router, 12 Screens, Komponenten, Modals
├── styles/          Design-Tokens und Stylesheets
└── utils/           Reine Hilfsfunktionen

tests/
├── unit/            Systemtests
├── integration/     Gameplay- und UI-Tests
└── e2e/             Playwright-Browsertests

docs/                Fachdokumentation
scripts/             Abnahmeskripte
```

---

## Dokumentation

| Datei | Inhalt |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Entwicklerhandbuch: Architektur, Regeln, Workflows |
| [PROJECT_STATE.md](PROJECT_STATE.md) | Tatsächlicher Entwicklungsstand |
| [ROADMAP.md](ROADMAP.md) | Geplante Versionen v0.2.0 bis v1.0.0 |
| [DECISIONS.md](DECISIONS.md) | 13 Architekturentscheidungen mit Begründung |
| [CHANGELOG.md](CHANGELOG.md) | Änderungshistorie |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Entwicklungsworkflow und Standards |
| [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) | Spielphilosophie, Core Loop, Progression |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Technische Gesamtarchitektur mit Diagrammen |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Alle Datenstrukturen mit Beispielen |
| [docs/BALANCING.md](docs/BALANCING.md) | Balancingwerte und ihre Begründung |
| [docs/ART_DIRECTION.md](docs/ART_DIRECTION.md) | Visueller Stil, Palette, Asset-Regeln |
| [docs/TESTING.md](docs/TESTING.md) | Testabdeckung, manuelle Tests, Grenzen |

---

## Assets

Das Projekt verwendet **ausschließlich eigens erstellte Assets**. Es gibt keine
Icon-Bibliothek, keine Stock-Grafiken, keine externen Webfonts und keine
Ressource, die zur Laufzeit aus dem Netz geladen wird.

- 185 handgezeichnete SVG-Dateien in einem einheitlichen Stil
- Charakteravatare werden zur Laufzeit aus rund 40 modularen SVG-Bausteinen
  zusammengesetzt
- Typografie über einen System-Font-Stack
- `npm run verify` erzwingt diese Regeln automatisiert

Verbindliche Vorgaben: [docs/ART_DIRECTION.md](docs/ART_DIRECTION.md).

---

## Projektstatus

**v0.2.0 — vollständig spielbar, getestet und dokumentiert.**

Der komplette Kernablauf funktioniert: neues Spiel → Charakter erstellen →
Zeit verstreichen lassen → essen, schlafen, duschen → Job finden und arbeiten →
Geld verdienen → Miete zahlen → umziehen → Skills verbessern → Leute
kennenlernen → Ereignisse erleben → speichern → neu laden → weiterspielen.

Dazu seit v0.2.0 der Bildungsweg: Kurs auswählen → einschreiben → Lerneinheiten
absolvieren → Gebühren zahlen → Prüfung bestehen → Abschluss erhalten →
Bewerbungsgespräch führen → qualifizierten Beruf antreten → Probezeit bestehen →
Arbeitszeugnis sammeln. Spielstände aus v0.1.0 werden beim Laden automatisch
migriert.

Keine bekannten kritischen Probleme. Nächster Schritt laut Roadmap:
**v0.3.0 — Beziehungen und Partnerschaften**.

Aktueller Detailstand: [PROJECT_STATE.md](PROJECT_STATE.md).
