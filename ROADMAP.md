# Roadmap — Life Simulator

Versionierung nach [Semantic Versioning](https://semver.org/lang/de/).
Jede Minor-Version ist ein abgeschlossenes, spielbares Paket.

**Aktueller Stand: v0.2.0 — abgeschlossen und ausgeliefert.**

---

## v0.1.0 — Grundspiel ✅ **abgeschlossen**

**Ziel:** Ein vollständig spielbarer Lebenssimulator mit tragfähiger
Architektur, eigener visueller Identität und automatisierter Abnahme.

**Systeme:** Zeit, Bedürfnisse, Spieler/Alterung, Aktionen, Skills, Finanzen,
Karriere, Wohnen, Inventar, Einkaufen, Beziehungen, Ereignisse, Lebensziele,
Statistiken, Benachrichtigungen, Speichern/Laden, Einstellungen.

**Features:** Charaktererstellung mit modularen Avataren · 12 Screens ·
28 Aktivitäten · 8 Berufe mit je 5 Karrierestufen · 5 Wohnungen ·
36 Produkte in 7 Geschäften · 8 NPCs · 17 Zufallsereignisse · 14 Lebensziele ·
21 Statistiken · Autosave.

**Technik:** Vite-Setup · EventBus · GameState mit Slice-Ownership ·
datengetriebene Inhalte · versioniertes Save-System mit Migrationspfad ·
185 projekteigene SVG-Assets mit zentraler Registry.

**Tests:** 126 Vitest-Tests (10 Dateien) · 10 Playwright-E2E-Tests ·
Asset-Abnahmeskript.

**Abnahmekriterien:** alle erfüllt — siehe `PROJECT_STATE.md` § 8.

---

## v0.2.0 — Bildung und erweiterte Karriere ✅ **abgeschlossen**

**Ziel:** Der Karriereweg bekommt eine echte Vorstufe. Statt „genug Skill-Level
gesammelt" gibt es formale Qualifikationen mit Zeit- und Geldeinsatz.

**Systeme:** `EducationSystem` (neuer State-Slice `education`) mit Kursen,
Ausbildungen, Studium, drei Zahlungsmodellen, Prüfungen und dauerhaften
Abschlüssen · Erweiterung `CareerSystem` um Abschlüsse als Jobanforderung,
Bewerbungsgespräche, Probezeit, Arbeitszeugnisse und Teilzeit/Vollzeit.

**Features:** 8 Bildungsangebote vom Abendkurs bis zum Master · 8 neue
qualifizierte Berufe · Bewerbungsgespräch mit Entscheidungen über das
bestehende Ereignis- und Modalsystem · Probezeit mit den Ergebnissen
bestanden/verlängert/nicht bestanden · Arbeitszeugnisse mit Note und
Bewerbungsbonus · neuer Screen „Bildung" · Qualifikationslücken, Probezeit,
Arbeitszeitmodell und Zeugnisse im Karriere-Screen · 4 neue Lebensziele ·
9 neue Statistiken · 27 neue projekteigene SVG-Assets.

**Technische Arbeiten:** `SAVE_VERSION` → 2 mit `MIGRATIONS[1]` ·
Abschlüsse als eigener Anforderungstyp in `checkEligibility` ·
`manual`-Ereignisse mit Kontext-Platzhaltern · Effektschlüssel
`interviewScore` · arbeitszeitmodell-abhängige Schichtlängen.

**Tests:** 196 Vitest-Tests (11 Dateien, davon 26 neu in
`tests/unit/education.test.js`, 22 neue Karriere-/Migrationstests,
9 neue UI-Tests) · 12 Playwright-Tests inkl. „Kurs belegen → Abschluss →
qualifizierten Job freischalten".

**Abnahmekriterien:** alle erfüllt — siehe `PROJECT_STATE.md` § 8.

---

## v0.3.0 — Beziehungen und Partnerschaften

**Ziel:** Das Sozialsystem bekommt Tiefe und eine romantische Dimension.

**Systeme**
- `RelationshipSystem`: Typ `'romance'` neben `'friendship'` (Feld existiert
  bereits), Beziehungsphasen, Eifersucht, Trennung.
- `DateSystem` oder Erweiterung des Aktionssystems um Verabredungen mit Ort,
  Kosten und Ergebnis.

**Features**
- 8 zusätzliche NPCs mit Präferenzen und Kompatibilität.
- Kennenlernen → Dating → Beziehung → Zusammenziehen → Heirat.
- Gemeinsamer Haushalt: geteilte Miete, gemeinsames Budget.
- 8–10 beziehungsspezifische Ereignisse.
- Sozial-Screen mit Beziehungsverlauf.

**Technische Arbeiten**
- Wohnsystem muss mehrere Bewohner abbilden.
- `SAVE_VERSION` → 3 (Migration 2 → 3).

**Tests:** Beziehungsphasen, Zusammenziehen, Trennung inkl. finanzieller
Folgen.

**Abnahme:** Eine Beziehung lässt sich vom Kennenlernen bis zur Heirat führen;
Trennung ist ohne inkonsistenten Zustand möglich.

---

## v0.4.0 — Familie und Kinder

**Ziel:** Langzeitverantwortung als stärkster Zeit- und Kostenfaktor.

**Systeme**
- `FamilySystem`: Kinder als eigene Entitäten mit Alter, Bedürfnissen,
  Entwicklungsstufen.
- Erweiterung `FinanceSystem`: Kinderkosten, Elterngeld, Betreuungskosten.

**Features**
- Familienplanung, Schwangerschaft, Geburt.
- Kinder wachsen auf (Baby → Kleinkind → Schulkind → Jugendlicher).
- Betreuungspflicht kollidiert bewusst mit Arbeitszeiten.
- Kinder-Avatare aus der bestehenden `AvatarFactory` (vererbte Merkmale).
- Wohnungsanforderung: Zimmerzahl pro Haushaltsmitglied.

**Technische Arbeiten**
- Zeitpläne mit mehreren Verpflichtungen pro Tag.
- `SAVE_VERSION` → 4.

**Tests:** Kinderentwicklung über Jahre, Kostenrechnung, Betreuungskonflikte.

**Abnahme:** Ein Kind kann über 18 Spieljahre begleitet werden, ohne dass
Zeitplan oder Finanzen inkonsistent werden.

---

## v0.5.0 — Eigentum und Immobilien

**Ziel:** Vermögensaufbau statt reinem Konsum.

**Systeme**
- `PropertySystem`: Kauf, Finanzierung, Tilgung, Wertentwicklung.
- Erweiterung `FinanceSystem`: Kredite, Zinsen, Tilgungsplan, Bonitätsprüfung.

**Features**
- 6–8 Kaufimmobilien vom Studio bis zum Reihenhaus.
- Hypothek mit Laufzeit, Zinssatz und Sondertilgung.
- Instandhaltung, Renovierung, Wertsteigerung.
- Vermietung als passives Einkommen.
- Neuer Screen „Vermögen" mit Netto-Vermögensverlauf.

**Technische Arbeiten**
- Wiederkehrende Zahlungen verallgemeinern (aktuell nur Miete/Nebenkosten).
- Illustrationen für Kaufimmobilien nach `docs/ART_DIRECTION.md`.
- `SAVE_VERSION` → 5.

**Tests:** Tilgungsrechnung über Jahre, Zwangsverkauf bei Zahlungsunfähigkeit.

**Abnahme:** Eine Immobilie kann finanziert, abbezahlt und mit Gewinn verkauft
werden; die Bilanz stimmt auf den Cent.

---

## v0.6.0 — Fahrzeuge und Mobilität

**Ziel:** Reisezeit und Fahrtkosten werden zur strategischen Entscheidung.

**Systeme**
- `VehicleSystem`: Besitz, Kraftstoff, Wartung, Versicherung, Wertverlust.
- Erweiterung `ActionSystem`: Fahrzeit hängt vom Verkehrsmittel ab.

**Features**
- Fahrrad (vorhanden), ÖPNV-Abo, Gebrauchtwagen, Neuwagen, E-Auto.
- Führerschein als Bildungsangebot in `src/data/education.js` (die Infrastruktur
  dafür steht seit v0.2.0).
- Pannen, TÜV, Unfälle als Ereignisse.
- Entfernte Arbeitsplätze mit höherem Lohn werden erreichbar.

**Technische Arbeiten**
- Ortsmodell um Entfernungen erweitern; `travelMinutes` dynamisch berechnen.
- `SAVE_VERSION` → 6.

**Tests:** Fahrzeitberechnung je Verkehrsmittel, Unterhaltskosten,
Erreichbarkeit entfernter Jobs.

**Abnahme:** Der Kauf eines Autos verkürzt Wege messbar und rechnet sich ab
einem definierten Pendelaufwand.

---

## v0.7.0 — Gesundheit und Krankheiten

**Ziel:** Gesundheit wird von einem Zahlenwert zu einem eigenständigen System.

**Systeme**
- `HealthSystem` (übernimmt Gesundheit aus `NeedsSystem`): Krankheiten,
  Verletzungen, chronische Leiden, Genesung.
- `MedicalSystem`: Arztbesuche, Behandlungen, Medikamente, Krankenversicherung.

**Features**
- 12–15 Krankheiten mit Symptomen, Verlauf und Ansteckung.
- Vorsorgeuntersuchungen, Krankschreibung, Lohnfortzahlung.
- Sucht- und Erschöpfungsmechaniken (Burnout aus dem Ereignis wird System).
- Alter beeinflusst Krankheitsrisiko spürbar.

**Technische Arbeiten**
- Gesundheitslogik aus `NeedsSystem` herauslösen (Verantwortungstrennung).
- `SAVE_VERSION` → 7.

**Tests:** Krankheitsverläufe, Behandlungswirkung, Lohnfortzahlung.

**Abnahme:** Eine Krankheit lässt sich erkennen, behandeln und auskurieren; ohne
Behandlung hat sie spürbare Langzeitfolgen.

---

## v0.8.0 — Erweiterte Lebensereignisse

**Ziel:** Deutlich mehr erzählerische Abwechslung und Wiederspielwert.

**Systeme**
- Erweiterung `EventSystem`: Ereignisketten, verzögerte Folgen, Ereignisse mit
  Vorbedingung aus früheren Entscheidungen.
- `QuestSystem` für mehrstufige Lebensprojekte.

**Features**
- 40+ zusätzliche Ereignisse in allen Bereichen.
- Ereignisketten über mehrere Tage (z. B. Gerichtsverfahren, Erbschaft, Umzug
  in eine andere Stadt).
- Saisonale Ereignisse und Feiertage.
- Ereignischronik als eigener Screen.

**Technische Arbeiten**
- Verzögerte Ereignisse (`scheduledEvents`) im State.
- `SAVE_VERSION` → 8.

**Tests:** Ereignisketten über Tagesgrenzen, Bedingungen aus dem Verlauf.

**Abnahme:** Zwei Spieldurchläufe mit unterschiedlichen Entscheidungen führen zu
sichtbar verschiedenen Verläufen.

---

## v0.9.0 — Balancing, Langzeitspiel und Politur

**Ziel:** Ein ganzes Leben (18 → 90) ist durchgehend motivierend.

**Arbeiten**
- Vollständige Balancing-Überarbeitung anhand von Langzeitsimulationen.
- Ruhestand: Rente, Rentenpunkte, Altersteilzeit.
- Vermächtnis: Erbe, Fortsetzung mit der nächsten Generation.
- Schwierigkeitsgrade (Startkapital, Verfallsraten, Ereignishärte).
- Performance-Optimierung für Läufe über 70 Spieljahre.
- Lokalisierungsvorbereitung: Texte aus Systemen extrahieren (siehe D-013).
- Barrierefreiheits-Durchgang (Screenreader, Tastaturpfade, Kontraste).

**Tests:** Automatisierte Langzeitsimulation über 70 Spieljahre ohne Fehler und
ohne Speicherwachstum; Performance-Grenzwerte.

**Abnahme:** Ein Leben von 18 bis 90 lässt sich am Stück spielen; keine Phase
ist mechanisch leer.

---

## v1.0.0 — Full Release

**Ziel:** Vollständiges, poliertes und dokumentiertes Spiel.

**Umfang**
- Alle Systeme aus v0.2.0–v0.9.0 vollständig integriert und aufeinander
  abgestimmt.
- Onboarding/Tutorial für neue Spieler.
- Erfolge über das aktuelle Lebensziel-System hinaus.
- Mehrere Speicherplätze (Auslöser für den Wechsel auf IndexedDB, siehe D-005).
- Export/Import von Spielständen.
- Statistik-Dashboard mit Verlaufsdiagrammen.
- Vollständige Cross-Browser-Abnahme (Chromium, Firefox, WebKit).

**Abnahmekriterien**
- Alle automatisierten Tests grün, Testabdeckung der Systemschicht ≥ 85 %.
- Keine bekannten kritischen oder mittleren Fehler.
- Dokumentation vollständig synchron zum Code.
- Asset-Abnahme ohne Befund.
- Ein vollständiges Leben (18 → 90) fehlerfrei spielbar.

---

## Laufende technische Aufgaben

Unabhängig von Versionen kontinuierlich zu pflegen:

- Save-Migrationen bei **jeder** Schemaänderung.
- `docs/BALANCING.md` synchron zu `src/config/balance.js` halten.
- Neue Assets ausschließlich nach `docs/ART_DIRECTION.md`.
- Testabdeckung mindestens auf dem aktuellen Niveau halten.
- `PROJECT_STATE.md` nach jedem Arbeitspaket aktualisieren.
