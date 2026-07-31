# Contributing — Life Simulator

Dieses Dokument gilt auch dann, wenn nur eine Person am Projekt arbeitet.
Es hält die Qualität stabil und macht jede Sitzung — menschlich oder
KI-gestützt — an derselben Stelle anschlussfähig.

---

## 1. Vor dem ersten Beitrag

```bash
npm install                 # Abhängigkeiten
npm run test:e2e:install    # einmalig: Chromium für Playwright
npm run dev                 # http://localhost:5173
```

Danach in dieser Reihenfolge lesen:
`CLAUDE.md` → `PROJECT_STATE.md` → `ROADMAP.md` → `DECISIONS.md` →
zuletzt der betroffene Code.

---

## 2. Entwicklungsworkflow

1. **Verstehen.** Prüfe, ob ein System für die Aufgabe bereits existiert. Ein
   zweites System für dieselbe Verantwortung ist die teuerste Art von Fehler.
2. **Einordnen.** Klären: Ist das Inhalt (→ `src/data/`), Balancing
   (→ `src/config/balance.js`), Logik (→ `src/systems/`) oder Darstellung
   (→ `src/ui/`)? Die meisten Features sind reiner Inhalt.
3. **Umsetzen.** Klein anfangen, häufig testen. Eine Datei, eine Verantwortung.
4. **Testen.** Neues Verhalten braucht einen Test — im passenden vorhandenen
   File oder in einer neuen Datei bei einem neuen System.
5. **Dokumentieren.** Siehe Abschnitt 5.
6. **Abnehmen.** Siehe Abschnitt 6.

---

## 3. Coding Standards

Vollständig in `CLAUDE.md` § 4. Die fünf wichtigsten Punkte:

- **Keine Magic Numbers.** Jede Zahl mit Spielbedeutung steht in
  `src/config/balance.js` oder in `src/data/`.
- **Keine Business-Logik in der UI.** Screens rufen Systemmethoden auf und
  rendern deren Ergebnis. Sie berechnen keine Spielregeln.
- **Kein direkter Zustandszugriff aus der UI.** Lesen ist erlaubt, schreiben
  ausschließlich über das zuständige System.
- **Keine Eventnamen als String-Literal.** Immer `EVENTS` aus
  `src/core/events.js` importieren.
- **Kein `Math.random()` in Spiellogik.** Nur `state.rng`, sonst brechen
  Determinismus und Spielstandtreue.

Jede Datei beginnt mit einem Blockkommentar, der ihre Verantwortung erklärt.
Jede öffentliche Methode hat JSDoc mit Parameter- und Rückgabetypen.

---

## 4. Testing

| Wann | Was |
|---|---|
| Neues System | Neue Datei `tests/unit/<system>.test.js` |
| Schemaänderung am Save | Migrationstest in `tests/unit/save.test.js` mit einem echten Spielstand der Vorversion |
| Neue Aktion, Job, Item, Event | Test im passenden vorhandenen File |
| Neuer Screen | Ergänzung in `tests/integration/ui.test.js` |
| Neuer Spielablauf | Ergänzung in `tests/integration/gameplay.test.js` |
| Änderung an Assets | `npm run verify` muss grün bleiben |
| Änderung an Balancing | „überlebt eine realistisch gespielte Woche" muss grün bleiben |

Grundregeln:

- Tests greifen **nur auf öffentliche APIs** zu. Ein Test, der den Zustand
  direkt schreibt, um eine Prüfung zu umgehen, ist wertlos.
- Tests müssen deterministisch sein. `createTestGame()` setzt einen festen
  RNG-Seed; wer viel Zeit vorspult, nutzt `sustainNeeds()`. Weitere Helfer:
  `workShifts()` (Schichten über die Aktionspipeline), `earnQualification()`
  (kompletter Bildungsweg über die öffentliche API) und `autoResolveEvents()`
  (beantwortet Zufallsereignisse, damit lange Sprünge nicht blockieren).
- Ein flackernder Test wird nicht wiederholt, sondern an der Ursache behoben.
- **Ein Testname darf nie mehr behaupten als seine Assertions belegen.** Wenn
  ein Ablauf im Browser nicht in vertretbarer Zeit prüfbar ist, wird das in
  `docs/TESTING.md` ausdrücklich vermerkt — mit Angabe, wo er stattdessen
  geprüft wird.

```bash
npm test              # Unit + Integration
npm run test:watch    # Watch-Modus
npm run test:coverage # Abdeckungsbericht
npm run test:e2e      # Browser-Abnahme
```

---

## 5. Dokumentation

Nach **jeder** Änderung zu aktualisieren:

| Änderung | Datei(en) |
|---|---|
| immer | `CHANGELOG.md`, `PROJECT_STATE.md` |
| neues/geändertes System | `docs/ARCHITECTURE.md`, ggf. `CLAUDE.md` |
| neue Datenstruktur | `docs/DATA_MODEL.md` |
| Balancing | `docs/BALANCING.md` |
| neue Assets | `docs/ART_DIRECTION.md` |
| neue Tests | `docs/TESTING.md` |
| abgeschlossenes Roadmap-Paket | `ROADMAP.md` |
| Architekturentscheidung | `DECISIONS.md` |

**Die Dokumentation muss dem echten Zustand entsprechen.** Nicht erlaubt ist:
etwas als fertig zu markieren, das nicht funktioniert; Tests als bestanden
einzutragen, die nicht gelaufen sind; Roadmap-Punkte abzuhaken, die nur
teilweise umgesetzt sind.

---

## 6. Abnahme vor dem Abschluss

```bash
npm test          # muss vollständig grün sein
npm run verify    # Asset-Abnahme ohne Befund
npm run build     # fehlerfrei
npm run test:e2e  # bei UI- oder Asset-Änderungen
```

Zusätzlich manuell: Spiel starten, Browser-Konsole prüfen (keine Fehler),
Navigation durchklicken, den betroffenen Ablauf einmal von Hand spielen.

---

## 7. Commit-Empfehlungen

[Conventional Commits](https://www.conventionalcommits.org/de/), Betreff auf
Deutsch, maximal 72 Zeichen, Imperativ.

```
feat(career): Probezeit für neue Arbeitsverhältnisse
fix(ui): versteckte Zähler-Badges in der Navigation
balance(needs): Energieverbrauch pro Arbeitsstunde gesenkt
docs(architecture): Datenfluss des Aktionssystems ergänzt
test(save): Migration von Save-Version 1 auf 2
chore(build): Playwright auf 127.0.0.1 festgelegt
refactor(inventory): Modifikator-Cache vereinfacht
assets(items): Icon für Kaffeemühle ergänzt
```

Ein Commit = eine abgeschlossene Änderung inklusive Tests und Dokumentation.

---

## 8. Versionierung

[Semantic Versioning](https://semver.org/lang/de/):

- **MAJOR** — grundlegend inkompatible Änderungen (vor 1.0.0 nicht vorgesehen).
- **MINOR** — neues abgeschlossenes Roadmap-Paket.
- **PATCH** — Fehlerbehebungen und Balancing ohne neue Systeme.

Bei einer Versionsanhebung sind zu ändern: `package.json`,
`src/config/version.js`, `CHANGELOG.md`, `PROJECT_STATE.md`.

`SAVE_VERSION` wird **unabhängig** davon erhöht — immer dann, wenn sich die
Form des Spielstands ändert, und immer zusammen mit einer Migration.

---

## 9. Asset-Regeln

> Es dürfen ausschließlich Assets verwendet werden, die eigens für dieses
> Projekt erstellt wurden.

Verboten: externe Icon-Packs, Stock-Assets, fremde Illustrationen, fremde
Logos, Emojis als Game-Assets, Rasterbilder, externe Webfonts, jede zur
Laufzeit geladene Ressource.

Beim Anlegen eines Assets:

1. `docs/ART_DIRECTION.md` lesen (ViewBox, Linienstärke, Palette, Detailgrad).
2. Datei am richtigen Ort ablegen — der Pfad bestimmt den Registry-Key.
3. Über `AssetRegistry.icon('namespace.name')` verwenden, nie über einen Pfad.
4. `npm run verify` ausführen.

Ein Icon, das nicht `stroke="currentColor"` verwendet, ist falsch: Icons erben
ihre Farbe vom Kontext.

---

## 10. Pull-Request-Checkliste

- [ ] `npm test` grün
- [ ] `npm run verify` grün
- [ ] `npm run build` fehlerfrei
- [ ] `npm run test:e2e` grün (bei UI-/Asset-Änderungen)
- [ ] Keine Magic Numbers, keine Business-Logik in der UI
- [ ] Neue Events in `src/core/events.js` eingetragen
- [ ] Save-Migration ergänzt, falls sich das Schema geändert hat
- [ ] `CHANGELOG.md` und `PROJECT_STATE.md` aktualisiert
- [ ] Fachdokumentation aktualisiert (Abschnitt 5)
- [ ] Browser-Konsole beim manuellen Test fehlerfrei
