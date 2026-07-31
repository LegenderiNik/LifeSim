# Testing — Life Simulator

Stand: Version **0.2.0**. Alle hier als „bestanden" markierten Tests wurden
tatsächlich ausgeführt; nicht durchgeführte Prüfungen sind explizit als solche
gekennzeichnet.

**Grundregel dieses Dokuments:** Ein Testname und seine Beschreibung dürfen nie
mehr behaupten, als die Assertions tatsächlich nachweisen. Wo ein Ablauf aus
Zeitgründen nicht im Browser prüfbar ist, steht das ausdrücklich dabei — samt
Angabe, wo er stattdessen geprüft wird.

---

## 1. Testarten und Befehle

| Art | Werkzeug | Umfang | Befehl |
|---|---|---|---|
| Unit | Vitest + jsdom | 9 Dateien, Systeme einzeln | `npm test` |
| Integration | Vitest + jsdom | Gameplay-Loop & echte UI-Bedienung | `npm test` |
| End-to-End | Playwright (Chromium) | Produktionsbuild im echten Browser | `npm run test:e2e` |
| Asset-Abnahme | Node-Skript | Alle 212 SVG-Dateien + Referenzen | `npm run verify` |
| Build | Vite | Produktionsbuild | `npm run build` |

Einmalig vor dem ersten E2E-Lauf: `npm run test:e2e:install`.

---

## 2. Automatisierte Tests — Ergebnis

### 2.1 Vitest

```
Test Files  11 passed (11)
     Tests  196 passed (196)
```

| Datei | Tests | Inhalt |
|---|---|---|
| `tests/unit/time.test.js` | 9 | Kalenderstart, Zeitfortschritt, Tages-/Monats-/Jahresgrenzen, verschachtelte Sprünge, Geschwindigkeiten, deutsche Datumsformate |
| `tests/unit/needs.test.js` | 10 | Startwerte, Verfall, Klemmung 0–100, Änderungsevents, Wechselwirkungen, kritische Werte, invertierter Stress, Dauerstress-Schaden, Zusammenbruch, Fitness-/Ernährungsverfall |
| `tests/unit/finance.test.js` | 11 | Startkapital inkl. Herkunftsbonus, Buchungen, fehlende Deckung, Einnahmen, Money-Event, Dispo-Grenzfälle, Dispozinsen, Mietabbuchung, Monatsbilanzen |
| `tests/unit/skills.test.js` | 9 | Initialisierung, XP-Vergabe, Level-Up-Event, wachsende Kurve, Maximallevel, ungültige Eingaben, Multiplikatoren, Zählung, UI-Viewmodel |
| `tests/unit/career.test.js` | 34 | v0.1.0-Umfang (12) plus: Abschlusspflicht und konkrete Qualifikationslücke, Freischaltung nach dem Abschluss, Bewerbungsgespräch mit Entscheidungen inkl. Antwortwirkung und Arbeitgeber-Platzhalter, kein Zufallsauswurf der Gesprächsereignisse, Teilzeit/Vollzeit (Wechsel, nicht angebotene Modelle, Sperrfrist, Lohnunterschied, langsamerer Beförderungsfortschritt), Probezeit (Start, kein Start bei Einstiegsjobs, bestanden, verlängert, nicht bestanden), Arbeitszeugnisse (Ausstellung, Mindestdauer, Bewerbungsbonus, Deckelung nach Kündigung) |
| `tests/unit/education.test.js` | 26 | Initialzustand, Angebotsliste mit Sperrgründen, ungültige Eingaben, Einschreibung + Vorauszahlung + Zeitverbrauch, zweite Einschreibung blockiert, fehlende Skills/Abschlüsse/Deckung, Modulgebühren, Monatsraten, Lerneinheit (Fortschritt, Zeit, Energie, Skill-XP), Abschluss aller Einheiten, zu wenig Energie, Abklingzeit, Teilzeit-/Vollzeit-Lernertrag, Pausieren/Fortsetzen, Abbruch mit Erstattung und Sperrfrist, Prüfungsfreigabe, offene Gebühren, Mindestdauer, Abschlussvergabe, Wiederholung nach Nichtbestehen, Nachvollziehbarkeit der Prüfungspunkte, Determinismus bei gleichem Seed, Speichern/Laden von laufendem Kurs und Abschlüssen |
| `tests/unit/inventory.test.js` | 13 | Startausstattung, Hinzufügen/Entfernen, Duplikatschutz, unbekannte Produkte, Ladungsverbrauch, Modifikatoren, Aktionsfreischaltung, Events; Shops: Liste, Sortiment, Kauf, geschlossen, zu wenig Geld |
| `tests/unit/save.test.js` | 26 | v0.1.0-Umfang (15) plus Migration 1 → 2: vorhandene `MIGRATIONS[1]`, echter v1-Spielstand ohne `education`-Slice, Erhalt von Spieler/Zeit/Geld/Transaktionen/Karriere/Wohnung/Inventar/Skills/Beziehungen/Ereignissen/Statistiken/Zielen und RNG-Zustand, korrekt initialisiertes Bildungssystem, neue Karrierefelder ohne nachträgliche Probezeit, erneutes Speichern als Version 2 ohne weitere Migration, Weiterspielen nach der Migration, fehlgeschlagene Migration zerstört das laufende Spiel nicht, zu neuer Spielstand abgelehnt, beschädigter v1-Stand abgelehnt, unveränderter Speicherschlüssel |
| `tests/unit/assets.test.js` | 9 | Registry-Größe, alle referenzierten Keys vorhanden, gültiges SVG, keine externen Referenzen, Icon-Element, unbekannte Keys; Avatare: Spieler, 8 eindeutige NPCs, Reparatur ungültiger Daten |
| `tests/integration/gameplay.test.js` | 21 | v0.1.0-Umfang (19) plus den vollständigen v0.2.0-Loop: Einstiegsjob → drei Schichten → Wochenlohn → Kurs vergleichen und belegen → Lerneinheiten → Prüfung bestehen → Abschluss → qualifizierter Beruf freigeschaltet → Bewerbungsgespräch mit Entscheidungen → Jobantritt → Probezeit bestanden → Lebensziele „Erster Abschluss" und „Qualifizierter Beruf" erreicht; dazu unterschiedliche Abrechnung von Teilzeit und Vollzeit |
| `tests/integration/ui.test.js` | 28 | v0.1.0-Umfang (19, jetzt alle 13 Screens) plus: Bildungs-Screen mit 8 Angeboten, konkreter Sperrgrund an einem gesperrten Angebot, Einschreiben per Klick inkl. Abbuchung, Lerneinheit per Klick, kompletter Durchlauf Kurs → Prüfung → Abschluss → freigeschalteter Beruf im Stellenmarkt, Abbruch über den Bestätigungsdialog, Pausieren/Fortsetzen, Wechsel auf Teilzeit über den Karriere-Screen, Probezeitanzeige |

Stabilität: Die Suite wurde dreimal hintereinander vollständig grün ausgeführt.
Determinismus wird über einen festen RNG-Seed in `createTestGame()` erzwungen.

### 2.2 Playwright (Produktionsbuild, Chromium, 1920 × 1080)

```
12 passed (35.3s)
```

Jeder Test schlägt zusätzlich fehl, sobald **ein einziger Konsolenfehler** oder
**ein fehlgeschlagener Request** auftritt.

Die Spalte „Tatsächlich nachgewiesen" beschreibt die Assertions, nicht die
Absicht.

| Test | Tatsächlich nachgewiesen | Ergebnis |
|---|---|---|
| Neues Spiel erstellen und Charakterdaten übernehmen | Name und Alter im Hero und in der Topbar, Avatar-SVG vorhanden | bestanden |
| Zeit läuft und Bedürfnisse verändern sich | Uhr ändert sich, Sättigungswert sinkt messbar | bestanden |
| Lebensmittel kaufen und konsumieren verändert Menge und Sättigung | Kontostand ändert sich beim Kauf, Inventarmenge sinkt um genau 1, Sättigungswert steigt messbar | bestanden |
| Job bewerben, Stellenmarkt und Karriereansicht | 16 Stellen gelistet, mindestens 8 gesperrt, Bewerbung erzeugt eine Zeile in der Bewerbungstabelle | bestanden |
| Skill-XP durch eine Aktivität | XP-Zeile der Kreativität ändert sich nach der Aktion | bestanden |
| NPC kennenlernen und Beziehungswert messbar steigern | NPC-Karte mit Avatar erscheint, „Zeit verbringen" erhöht den Beziehungswert (`aria-valuenow` und Textzeile) | bestanden |
| Speichern, neu laden und weiterspielen | Speicherstand im Startmenü mit Namen, identische Uhrzeit nach dem Laden, weitere Aktion verändert die Uhr | bestanden |
| Wohnungsangebote zeigen Voraussetzungen und sperren den Umzug begründet | 5 Angebote, aktuelle Wohnung illustriert, gesperrtes Angebot nennt den Grund und der Einziehen-Button ist deaktiviert | bestanden |
| Vollständige Navigation und alle Screens rendern | 13 Screens rendern mit korrektem Titel und nicht leerem Inhalt | bestanden |
| Wichtige Schaltflächen lösen wirklich eine Zustandsänderung aus | Geschwindigkeit ändert die Uhr, Aktionskarte verbraucht Zeit, Kauf bucht Geld ab, Bewerbung erzeugt eine Tabellenzeile, Benachrichtigungscenter öffnet und schließt, Animationsschalter setzt `no-animations`, Speichern erzeugt einen Bestätigungs-Toast | bestanden |
| Kurs belegen, Abschluss erwerben und qualifizierten Job freischalten | Beruf ist vorher gesperrt mit Abschluss-Begründung; Einschreibung bucht Geld ab, zwei Lerneinheiten heben den Fortschritt auf 2/2, Prüfung führt zum Abschluss, Abschluss erscheint in Bildungsstand, Historie und Charakterbogen, der Beruf ist danach nicht mehr gesperrt und bewerbbar | bestanden |
| Keine externen Bilder, keine fehlenden Grafiken | kein `<img>`, keine externen Referenzen in SVGs, kein leeres Icon auf 7 Screens | bestanden |

**Bewusst nicht im Browser, sondern in der Integrationsschicht getestet:**

| Thema | Wo getestet | Begründung |
|---|---|---|
| Arbeitstag durchführen | `gameplay.test.js`, `career.test.js` | Erfordert das Schichtfenster; im Browser nur durch minutenlanges Vorspulen erreichbar |
| **Gehalt erhalten** und Miete abbuchen | `gameplay.test.js`, `career.test.js`, `finance.test.js` | Lohn kommt montags, Miete am Monatsersten — im Browser wären das ~19 Minuten Echtzeit bei 4×. **Es gibt bewusst keinen Browsertest dazu.** |
| **Wohnung wechseln** (tatsächlicher Umzug) | `gameplay.test.js`, `housing`-Anteil in `finance.test.js` | Ein Umzug verlangt Einkommensnachweis und Kaution; beides ist erst nach mehreren Spielwochen erreichbar. Der Browsertest weist nur die Anzeige und die begründete Sperre nach. |
| Zufallsereignis auslösen | `gameplay.test.js`, `ui.test.js` | Ereignisse sind bewusst zufällig; ein erzwungener Aufruf im Browser wäre kein realistischer Test |
| Bewerbungsgespräch und Probezeit | `career.test.js`, `gameplay.test.js` | Das Gespräch startet am Folgetag der Bewerbung, die Probezeit dauert 8–12 Schichten |

Diese Abläufe laufen dort über dieselben öffentlichen Schnittstellen wie im
Spiel; es wird keine Spiellogik übersprungen.

### 2.3 Asset-Abnahme

```
Assets geprüft: 212 SVG-Dateien, 188 referenzierte Keys.
Asset-Abnahme bestanden: keine externen, fremden oder Platzhalter-Assets.
```

Geprüft wird je Datei: gültiges SVG-Wurzelelement, keine externe URL, kein
`<image>`, kein Raster-Daten-URI, kein `@import`, kein Emoji, kein
Platzhalter-Marker. Zusätzlich: jeder in `src/data/` referenzierte Asset-Key
existiert, und jedes Alias-Ziel existiert.

### 2.4 Build

```
✓ 296 modules transformed
dist/index.html      0.89 kB
dist/assets/*.css   52.0 kB (gzip 8.7 kB)
dist/assets/*.js   434.0 kB (gzip 113.8 kB)
✓ built in ~0.9 s
```

---

## 3. Manuelle Tests

Durchgeführt am Produktions- bzw. Dev-Build in Chromium.

| ID | Voraussetzung | Schritte | Erwartetes Ergebnis | Tatsächliches Ergebnis | Status |
|---|---|---|---|---|---|
| M-01 | Kein Spielstand | `npm run dev` öffnen | Startbildschirm mit Logo, „Neues Leben beginnen", Version | Wie erwartet, Boot-Screen verschwindet sofort | ✅ |
| M-02 | M-01 | „Neues Leben beginnen" klicken | Charaktererstellung: Vorschau, Namensfelder, Geschlecht, 9 Aussehens-Regler, 6 Herkünfte, Startkapital-Slider | Wie erwartet, alle Regler ändern die Vorschau live | ✅ |
| M-03 | M-02 | Alle 9 Aussehens-Regler in beide Richtungen durchklicken | Vorschau ändert sich, keine leere Grafik, Pfeile zeigen in unterschiedliche Richtungen | Zunächst zeigten beide Pfeile nach rechts (doppelte Rotation) → behoben, danach korrekt | ✅ (nach Fix) |
| M-04 | M-02 | Nur „A" als Vorname eingeben | Start-Button bleibt deaktiviert mit Erklärung im Tooltip | Wie erwartet | ✅ |
| M-05 | Charakter erstellt | Dashboard betrachten | Avatar, Wohnungsillustration, 4 Kennzahlen, „Heute", 7 Bedürfnisse, Lebensziele, Ereignisfeed | Wie erwartet | ✅ |
| M-06 | M-05 | Sidebar prüfen | Keine Zähler-Badges ohne Anlass | Zunächst blaue Punkte an allen Einträgen (`[hidden]` von `display` überschrieben) → globales `[hidden]{display:none!important}` ergänzt | ✅ (nach Fix) |
| M-07 | M-05 | Alle 12 Navigationspunkte anklicken | Jeder Screen rendert vollständig, Titel wechselt, aktiver Eintrag markiert | Wie erwartet | ✅ |
| M-08 | Wohnen-Screen | Aktuelle Wohnung und 5 Angebote ansehen | Je eine eigene Innenraum-Illustration, Kosten, Komfortbalken, gesperrte Angebote mit Grund | Wie erwartet | ✅ |
| M-09 | Einkaufen-Screen | Alle 7 Geschäfte durchklicken | Logos, Öffnungszeiten, Offen/Geschlossen, Sortiment aus den Daten | Wie erwartet; „×5" war als Ghost-Button schwer erkennbar → auf „5× kaufen" (sekundär) geändert | ✅ (nach Fix) |
| M-10 | Karriere-Screen | Stellenmarkt prüfen | 8 Stellen mit Icon, Lohn, Arbeitstagen, Anforderungen, Erfolgschance | Chancen lagen bei 24–29 % für Einstiegsjobs → Formel neu gewichtet, jetzt 55–59 % | ✅ (nach Fix) |
| M-11 | Charakter erstellt | 4× Geschwindigkeit einige Sekunden laufen lassen | Uhr läuft, Bedürfnisse sinken sichtbar, keine Ruckler | Wie erwartet | ✅ |
| M-12 | Dev-Build | F9 drücken | Debug-Overlay mit Zeit, Bedürfnissen, Karriere, Save-Version, Asset-Anzahl | Wie erwartet | ✅ |
| M-13 | Dev-Build | Browser-Konsole während des kompletten Ablaufs beobachten | Keine Fehler, keine Warnungen zu Assets | Keine Konsolenfehler, keine fehlgeschlagenen Requests | ✅ |
| M-14 | Charakter erstellt | Fenster auf 1366 px und 1120 px verkleinern | Layout klappt auf eine Spalte um, Sidebar reduziert sich auf Icons | Wie erwartet | ✅ |
| M-15 | Einstellungen | Animationen abschalten | Keine Übergänge mehr, Einstellung bleibt nach Reload erhalten | Wie erwartet | ✅ |
| M-16 | Einstellungen | UI-Skalierung auf 125 % | Gesamte Oberfläche skaliert, kein Overflow | Wie erwartet | ✅ |
| M-17 | Spielstand vorhanden | Seite neu laden, „Spiel fortsetzen" | Charaktername, Alter, Beruf und Datum in der Vorschau; Spielstand lädt exakt | Wie erwartet | ✅ |
| M-18 | Beliebig | Tastatur 1–9/0, Leertaste, Esc | Navigation, Pause/Weiter, Dialog schließen | Wie erwartet; seit v0.2.0 öffnet „5" die Bildung und „4" die Karriere | ✅ |
| M-19 | Charakter erstellt | Bildungs-Screen öffnen | Bildungsstand, leerer Kursbereich, 8 Angebote mit Kosten, Dauer, Abschluss, Karrierechancen und Sperrgründen | Wie erwartet | ✅ |
| M-20 | M-19 | Abendkurs belegen, zwei Lerneinheiten, Prüfung | Gebühr wird abgebucht, Fortschritt 0/2 → 2/2, Prüfungsbalken sichtbar, Abschluss erscheint in Bildungsstand, Historie und Charakterbogen | Wie erwartet | ✅ |
| M-21 | M-20 | Karriere-Screen prüfen | „Pflegehilfskraft" nicht mehr gesperrt, Abschluss-Badge grün, Bewerben aktiv | Wie erwartet | ✅ |
| M-22 | Anstellung vorhanden | Arbeitszeitmodell auf Teilzeit stellen | Wochenstunden und Wochenlohn sinken, Modellwechsel danach 14 Tage gesperrt, Vereinbarkeit im Bildungs-Screen wechselt auf „Teilzeit" | Wie erwartet | ✅ |
| M-23 | v0.1.0-Spielstand | `education`-Slice und die v2-Karrierefelder aus dem localStorage-Eintrag entfernen, `saveVersion` auf 1 setzen, Seite neu laden, „Spiel fortsetzen" | Spielstand lädt, Charakter unverändert, Bildungs-Screen mit 8 Angeboten nutzbar, nächster Autosave schreibt Version 2 | Wie erwartet, geprüft im Produktionsbuild | ✅ |
| M-24 | M-23 | Nach der Migration einschreiben, lernen, speichern, neu laden | Fortschritt „1 / 2 Lerneinheiten" bleibt nach dem Reload erhalten | Wie erwartet | ✅ |
| M-25 | Charakter erstellt | Alle 13 Screens bei 1920 × 1080 und 1366 × 768 auf horizontales Überlaufen prüfen | Kein horizontaler Overflow | 0 px auf allen 13 Screens in beiden Auflösungen | ✅ |

---

## 4. Regressionstests

Vor jeder Freigabe auszuführen:

1. `npm test` — muss **196/196** grün sein.
2. `npm run verify` — muss „Asset-Abnahme bestanden" melden.
3. `npm run build` — muss ohne Fehler und ohne Warnungen durchlaufen.
4. `npm run test:e2e` — muss **12/12** grün sein.
5. Manuelle Kurzrunde M-05, M-07, M-13, M-17, M-19, M-22.

Nach jeder Balancing-Änderung zusätzlich verpflichtend:
`tests/integration/gameplay.test.js` → „überlebt eine realistisch gespielte
Woche". Dieser Test hat in der Entwicklung ein echtes Balancing-Problem
aufgedeckt (eine einzelne Schicht verbrauchte fast die gesamte Energieleiste).

---

## 5. Bekannte Testgrenzen

- **Nur Chromium.** Firefox und Safari/WebKit sind nicht getestet. Es werden
  keine Chromium-spezifischen APIs verwendet, ein Test steht aber aus.
- **Lange Bildungswege sind nicht end-to-end durchgespielt.** Automatisiert
  geprüft ist der Abendkurs (2 Einheiten). Fernstudium und Master haben
  Mindestdauern von 180 bzw. 240 Spieltagen; ihre Mechanik ist über dieselben
  Systemmethoden abgedeckt, ein vollständiger Durchlauf wurde aber nur für
  kürzere Angebote ausgeführt.
- **Prüfungswürfe im Browser sind zufällig.** Der E2E-Test wiederholt die
  Prüfung wie ein Spieler (mit Erholung zwischendurch), statt den Zufall zu
  umgehen. Ein einzelner Fehlversuch ist dort also kein Testfehler.
- **Kein Langzeitlauf.** Die längste automatisierte Simulation umfasst ein
  Spieljahr (365 Tage). Ein vollständiges Leben bis Alter 90 wurde nicht
  simuliert.
- **Kein Performance-Benchmark.** Es gibt Messwerte aus der Beobachtung, aber
  keine automatisierten Grenzwerte für Frame- oder Update-Zeiten.
- **Kein visueller Regressionstest.** Layoutfehler werden nur durch manuelle
  Sichtprüfung entdeckt.
- **Zufall ist in Tests festgelegt.** Der feste Seed macht die Suite stabil,
  deckt dafür aber nicht alle Zufallspfade ab (z. B. jede mögliche
  Ereignisreihenfolge).
- **`localStorage` nicht verfügbar** (Privatmodus) ist im Code behandelt
  (`Storage.available`), aber nicht automatisiert getestet.
