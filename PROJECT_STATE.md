# Projektstatus — Life Simulator

> **Die wichtigste Übergabedatei zwischen Entwicklungssitzungen.**
> Sie beschreibt ausschließlich den **tatsächlichen** Zustand. Nichts hier ist
> als fertig markiert, das nicht funktioniert und getestet ist.

**Stand:** 31.07.2026 · **Version:** 0.2.0 · **Save-Version:** 2

---

## 1. Kurzfassung

v0.2.0 „Bildung und erweiterte Karriere" ist fertig, getestet und dokumentiert.

Der v0.1.0-Loop funktioniert unverändert. Neu ist der komplette Bildungs- und
Aufstiegsweg: Einstiegsjob annehmen → Geld verdienen → Bildungsangebot
vergleichen → einschreiben → Lerneinheiten absolvieren → Gebühren begleichen →
Prüfung bestehen → Abschluss erhalten → Bewerbungsgespräch mit Entscheidungen
führen → qualifizierten Beruf antreten → Probezeit bestehen → Arbeitszeugnis
sammeln → in Teilzeit weiterlernen.

Spielstände aus v0.1.0 werden beim Laden automatisch auf Save-Version 2
migriert; der Speicherschlüssel bleibt `lifesim.save.v1`.

**Umfang:** 93 JavaScript-Dateien in `src/` (~20 000 Zeilen), 6 Stylesheets,
212 SVG-Assets, 196 Vitest-Tests in 11 Dateien, 12 Playwright-Tests,
13 Dokumentationsdateien.

---

## 2. Vollständig implementierte Systeme

Alle folgenden Systeme sind funktionsfähig, über die Oberfläche erreichbar und
automatisiert getestet.

| System | Datei | Zustand |
|---|---|---|
| Zeit & Kalender | `systems/TimeSystem.js` | ✅ Minuten bis Jahre, 4 Geschwindigkeiten, re-entrante Zeitsprünge, deutscher Kalender |
| Bedürfnisse | `systems/NeedsSystem.js` | ✅ 7 Werte, 8 Wechselwirkungen, Schlafprofil, Zusammenbruch, Fitness/Ernährung |
| Spieler & Alterung | `systems/PlayerSystem.js` | ✅ Charaktererstellung, 7 Altersstufen, Geburtstage, Lebensende |
| Aktionen | `systems/ActionSystem.js` | ✅ 29 Aktivitäten, 10 Handler, vollständige Voraussetzungsprüfung, Abklingzeiten |
| Skills | `systems/SkillSystem.js` | ✅ 6 Skills, Level 1–10, XP-Kurve, Modifikatoren |
| **Bildung** | `systems/EducationSystem.js` | ✅ 8 Angebote, 3 Zahlungsmodelle, Lerneinheiten, Pausieren/Abbrechen, Prüfungen mit 6 Komponenten, dauerhafte Abschlüsse, Historie |
| Finanzen | `systems/FinanceSystem.js` | ✅ Konto, 14 Kategorien, Protokoll, Monatsbilanzen, Dispo mit Zins |
| Karriere | `systems/CareerSystem.js` | ✅ 16 Berufe × 5 Stufen, Abschlusspflicht, Bewerbungsgespräche, Probezeit, Arbeitszeugnisse, Teilzeit/Vollzeit, Schichten, Beförderung, Kündigung |
| Wohnen | `systems/HousingSystem.js` | ✅ 5 Wohnungen, Kaution, Monatsabrechnung, Komfort, Einkommensnachweis |
| Inventar | `systems/InventorySystem.js` | ✅ 3 Besitzarten, Modifikatoren, Aktionsfreischaltung |
| Einkaufen | `systems/ShopSystem.js` | ✅ 7 Geschäfte, Öffnungszeiten, Fahrtkosten, datengetriebenes Sortiment |
| Soziales | `systems/RelationshipSystem.js` | ✅ 8 NPCs, 5 Stufen, Abkühlung, garantierte erste Bekanntschaft |
| Ereignisse | `systems/EventSystem.js` | ✅ 19 Ereignisse, Bedingungen, Entscheidungen, gewichtete Ergebnisse, manuelle Ereignisse mit Kontext-Platzhaltern |
| Effekte | `systems/EffectApplier.js` | ✅ 15 deklarative Effektschlüssel |
| Lebensziele | `systems/GoalSystem.js` | ✅ 18 Ziele, 10 Metriktypen, aus dem Zustand abgeleitet |
| Statistiken | `systems/StatisticsSystem.js` | ✅ 30 Zähler in 6 Gruppen |
| Benachrichtigungen | `systems/NotificationSystem.js` | ✅ 29 übersetzte Spielereignisse, Toasts, Verlauf, Drosselung |
| Speichern | `services/SaveService.js` | ✅ Speichern, Laden, Validierung, **echte Migration 1 → 2**, 9 Autosave-Auslöser |
| Einstellungen | `services/SettingsService.js` | ✅ 7 Optionen, persistent, sofort wirksam |
| Assets | `assets/AssetRegistry.js` | ✅ 212 SVG, Aliase, Fehlermeldung bei unbekanntem Key |
| Avatare | `assets/characters/AvatarFactory.js` | ✅ 8 Frisuren, 5 Hautöne, 5 Kleidungsstile, 4 Accessoires, 4 Bärte |
| Oberfläche | `ui/**` | ✅ 13 Screens, Sidebar, Topbar, Modals, Toasts, Startbildschirm, Tastatursteuerung |
| Debug | `ui/DebugOverlay.js` | ✅ F9, ausschließlich im Dev-Build |

---

## 3. Teilweise implementierte Systeme

| Bereich | Vorhanden | Fehlt bewusst |
|---|---|---|
| **Beziehungen** | Freundschaften vollständig; Datenmodell trägt bereits ein `type`-Feld (`'friendship'`) | Romantik, Partnerschaft, Ehe (geplant v0.3.0) |
| **Gesundheit** | Gesundheit als Bedürfnis, Lebensstil-Drift, Stress-Schaden, Erste-Hilfe-Set | Konkrete Krankheiten, Ärzte, Versicherung (geplant v0.7.0) |
| **Bildung** | Kurse, Ausbildungen, Studium, Prüfungen, Abschlüsse, Qualifikationsgates | Stipendien, BAföG-Äquivalent, Bildungsurlaub, Studienabbruchfolgen über die Sperrfrist hinaus |
| **Mobilität** | Stadtrad reduziert Fahrtkosten um 50 %, Fahrzeiten pro Ort | Fahrzeuge, Führerschein als Bildungsangebot, Unterhalt (geplant v0.6.0) |
| **Wiederkehrende Zahlungen** | Miete, Nebenkosten und Studienraten | Allgemeine Abstraktion für Abos, Kredite, Versicherungen |

---

## 4. Nicht implementierte Systeme

Bewusst außerhalb des Umfangs von v0.2.0 (Details in `ROADMAP.md`):
Familie und Kinder · Immobilienkauf und Kredite · Fahrzeuge · Krankheiten ·
Ereignisketten · Ruhestand und Rente · mehrere Speicherplätze ·
Lokalisierung · Tutorial.

---

## 5. Bekannte Fehler

**Keine bekannten kritischen Probleme.**

Kleinere, bewusst akzeptierte Punkte:

| Punkt | Auswirkung | Bewertung |
|---|---|---|
| Toasts überlagern in 1920 × 1080 kurzzeitig die rechte Spalte des Inhalts | Rein optisch, Toasts verschwinden nach 4,2 s | Bewusst: feste Position rechts unten |
| Ein Zufallsereignis mit Entscheidung blockiert weitere Ereignisse, bis es beantwortet ist | Gewollt | Verhindert Dialogstapel |
| Wartet ein Zufallsereignis, startet ein Bewerbungsgespräch erst am nächsten Tageswechsel | Verzögerung um bis zu einen Spieltag | Bewusst: Ergebnis von D-016, verhindert gestapelte Dialoge |
| Bei laufender Ratenzahlung ist die Prüfung gesperrt, bis alles bezahlt ist | Zusätzlicher Klick auf „Restzahlung" | Gewollt: macht die offene Verpflichtung sichtbar |
| Nur Chromium getestet | Firefox/WebKit ungeprüft | Keine browserspezifischen APIs im Einsatz, Test steht aus |

---

## 6. Technische Schulden

| Thema | Beschreibung | Priorität |
|---|---|---|
| Dateigrößen über dem Richtwert | `CareerSystem.js` (800 Zeilen), `EducationSystem.js` (698) und `ActionSystem.js` (620) liegen über dem 600-Zeilen-Richtwert aus `CLAUDE.md`. Beide neuen Systeme wurden bereits in Kollaborator-Module aufgeteilt (`systems/career/*`, `systems/education/*`); der Rest ist der zusammenhängende Lebenszyklus. Vor v0.4.0 erneut prüfen. | Mittel |
| Gesundheit im `NeedsSystem` | Gesundheit ist ein Bedürfnis unter sieben. Mit echten Krankheiten (v0.7.0) gehört sie in ein eigenes `HealthSystem`. | Mittel, vor v0.7.0 |
| Wiederkehrende Zahlungen | Miete, Nebenkosten und Studienraten sind je eigene Implementierungen. Abos, Kredite und Versicherungen brauchen eine gemeinsame Abstraktion. | Mittel, vor v0.5.0 |
| Texte in Systemen | Spielertexte stehen fest verdrahtet in Systemen (bewusst, siehe D-013). Lokalisierung erfordert eine Extraktion. | Niedrig, vor v0.9.0 |
| Slice-Besitz per Konvention | Die Regel „ein Schreiber pro Slice" ist nicht technisch erzwungen. | Niedrig |
| Screens werden komplett neu gebaut | Bei Navigation, nicht bei Datenänderung. Aktuell unauffällig, bei sehr großen Listen künftig prüfen. | Niedrig |
| Keine Coverage-Schwelle | `npm run test:coverage` existiert, aber ohne Mindestgrenze in der Konfiguration. | Niedrig |

---

## 7. Aktuelle Architektur

Vier Schichten, zyklenfrei:

```
ui/       →  systems/  →  core/     →  config/
                ↓            ↓            ↓
              data/       utils/       utils/
```

- **`core/`** — `EventBus`, `GameState`, `System`, `Game`, Eventkatalog. Keine Spielregeln.
- **`systems/`** — 16 Systeme, je ein State-Slice, kommunizieren nur über Events und öffentliche Methoden. Zwei Systeme haben eigene Unterordner mit Kollaborator-Modulen ohne eigenen Slice: `systems/career/` (JobMarket, InterviewFlow, ProbationTracker, WorkReferences, employmentView, CareerDay) und `systems/education/` (EnrolmentRules, ExamEvaluator, TuitionLedger).
- **`data/`** — Reine Inhalte ohne Logik.
- **`ui/`** — Präsentation; ruft Systeme auf, schreibt nie in den Zustand.
- **`services/`** — Persistenz und Einstellungen.
- **`assets/`** — SVG-Dateien, Registry, Avatar-Generator.

Vollständig in `docs/ARCHITECTURE.md`. Neue Entscheidungen dieser Version:
D-014 (ein Bildungsangebot gleichzeitig), D-015 (Save-Schlüssel bleibt),
D-016 (Bewerbungsgespräch über das Ereignissystem), D-017 (Prüfungen mit
sicheren Rändern).

---

## 8. Zuletzt durchgeführte Tests

Alle Angaben stammen aus tatsächlich ausgeführten Läufen vom 31.07.2026.

| Prüfung | Befehl | Ergebnis |
|---|---|---|
| Unit + Integration | `npm test` | ✅ **196/196** in 11 Dateien (viermal in Folge grün) |
| End-to-End (Chromium, 1920×1080) | `npm run test:e2e` | ✅ **12/12** in 35,3 s, ohne Konsolenfehler und ohne fehlgeschlagene Requests (zweimal in Folge grün) |
| Asset-Abnahme | `npm run verify` | ✅ 212 SVG geprüft, 188 referenzierte Keys, kein Befund |
| Produktionsbuild | `npm run build` | ✅ 296 Module, 434 kB JS (114 kB gzip), 52 kB CSS (8,7 kB gzip) |
| Produktionsstand im Browser | `npm run preview` | ✅ 13 Screens bei 1920 × 1080 **und** 1366 × 768 ohne horizontalen Overflow, keine Konsolenfehler |
| Tastatursteuerung | manuell im Produktionsbuild | ✅ „5" öffnet Bildung, „4" Karriere, Leertaste pausiert |
| Migration eines v1-Spielstands | manuell im Produktionsbuild | ✅ v1-Payload ohne `education`-Slice lädt, Charakter unverändert, 8 Angebote nutzbar, nächster Save schreibt Version 2 |
| Weiterspielen nach Migration | manuell im Produktionsbuild | ✅ Einschreiben, Lerneinheit, Speichern und Reload behalten den Fortschritt |
| Manuelle Prüfungen | — | ✅ 25 Punkte (M-01 bis M-25) in `docs/TESTING.md` |

**Abnahmekriterien v0.2.0**

| Kriterium | Status |
|---|---|
| EducationSystem vollständig funktionsfähig | ✅ Einschreiben, Lernen, Gebühren, Pausieren, Abbrechen, Prüfung, Wiederholung, Abschluss |
| Mindestens 8 Bildungsangebote | ✅ 8 |
| Mindestens 6 neue qualifizierte Berufe | ✅ 8 |
| Abschlüsse sind echte Jobanforderungen | ✅ `checkEligibility` liefert `missing_qualification` mit Klartext |
| Bewerbungsgespräche mit Entscheidungen | ✅ 2 Fragen à 3 Antworten, Gesprächswert aus Profil und Antworten |
| Probezeit funktioniert | ✅ bestanden / verlängert / nicht bestanden, alle drei getestet |
| Arbeitszeugnisse gespeichert und verwendet | ✅ dauerhaft im State, Bewerbungsbonus bis +12 Punkte |
| Teilzeit und Vollzeit unterscheiden sich | ✅ Stunden, Lohn, Stress, Beförderungstempo, Lernertrag |
| v1-Spielstand migriert fehlerfrei | ✅ automatisiert **und** im Browser geprüft |
| Neuer Gameplay-Loop vollständig spielbar | ✅ Integrationstest über 12 Stationen |
| Alle sichtbaren neuen Funktionen funktionieren | ✅ keine Fake-Buttons; jeder Button im UI-Test oder E2E-Test geklickt |
| Alle Tests grün | ✅ 196 Vitest + 12 Playwright |
| Produktionsbuild erfolgreich | ✅ |
| Keine Konsolen- oder Asset-Fehler | ✅ |
| Keine externen oder Platzhalter-Assets | ✅ `npm run verify` ohne Befund |
| Code, Tests und Dokumentation identisch | ✅ inkl. korrigierter Testzuordnung in `docs/TESTING.md` |

---

## 9. Nächster empfohlener Entwicklungsschritt

**v0.3.0 — Beziehungen und Partnerschaften** (siehe `ROADMAP.md`).

Begründung: Karriere und Bildung sind jetzt der ausgebaute Fortschrittsmotor.
Das Sozialsystem ist dagegen der einzige Bereich, der seit v0.1.0 unverändert
ist — und derjenige, der dem Spiel emotionale Bindung geben kann. Das
Datenmodell ist bereits vorbereitet (`relationship.type === 'friendship'`), und
Wohnen sowie Finanzen sind stabil genug, um einen gemeinsamen Haushalt zu
tragen.

**Konkrete erste Arbeitsschritte**

1. `RelationshipSystem` um `type: 'romance'` mit Beziehungsphasen erweitern.
2. Verabredungen als Aktivitäten mit Ort, Kosten und Ergebnis ergänzen
   (`src/data/activities.js`, Handler `date` im `ActionSystem`).
3. 8 zusätzliche NPCs mit Präferenzen und Kompatibilität in `src/data/npcs.js`.
4. `HousingSystem` auf mehrere Bewohner vorbereiten (geteilte Miete).
5. `SAVE_VERSION` auf 3 erhöhen und `MIGRATIONS[2]` ergänzen — das Muster steht
   mit `MIGRATIONS[1]` bereits.
6. 8–10 beziehungsspezifische Ereignisse in `src/data/events.js`.
7. `tests/unit/relationships.test.js` anlegen und den E2E-Ablauf
   „Kennenlernen → Date → Beziehung" ergänzen.
