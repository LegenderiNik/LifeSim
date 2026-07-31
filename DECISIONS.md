# Architekturentscheidungen — Life Simulator

Format je Eintrag: **Kontext** → **Entscheidung** → **Begründung** →
**Konsequenzen**. Einträge werden nie gelöscht; überholte Entscheidungen
bekommen den Status *Ersetzt durch D-xxx*.

---

## D-001 — Vanilla JavaScript statt Framework

**Status:** Aktiv (v0.1.0)

**Kontext:** Das Spiel braucht eine komplexe, zustandsbehaftete
Desktop-Oberfläche mit vielen sich häufig ändernden Werten (Uhr,
Bedürfnisbalken, Kontostand).

**Entscheidung:** Reines JavaScript (ES2022, ES Modules) ohne UI-Framework.
Aufbau der Oberfläche imperativ über kleine Builder-Funktionen
(`ui/components/primitives.js`).

**Begründung:**
- Die Simulation, nicht die UI, ist der Kern des Projekts. Ein Framework hätte
  vor allem Konzepte hinzugefügt, die für ein Dashboard mit ~12 Screens keinen
  Mehrwert bieten.
- Bei einer Simulation, die minütlich Werte ändert, ist gezieltes DOM-Update
  (`setText` auf einem Knoten) günstiger als ein Diff-Durchlauf.
- Null Laufzeitabhängigkeiten bedeuten null Angriffsfläche für Breaking
  Changes und eine Bundle-Größe von ~92 kB gzip inklusive aller 185 Assets.
- Der Auftrag schließt React/Vue/Angular ausdrücklich aus.

**Konsequenzen:**
- Die Disziplin „Business-Logik nie in der UI" muss durch Konvention und Review
  gesichert werden, nicht durch das Framework.
- Wiederverwendung entsteht über `primitives.js`; wer dort nicht nachsieht,
  erzeugt leicht Duplikate.
- Kein automatisches Re-Rendering: Jede Komponente muss ihre Events selbst
  abonnieren und in `onUnmount()` aufräumen.

---

## D-002 — Zentraler EventBus statt direkter Systemaufrufe

**Status:** Aktiv (v0.1.0)

**Kontext:** 15 Systeme müssen aufeinander reagieren (Zeit → Bedürfnisse →
Gesundheit → Arbeitsleistung → Lohn → Konto → UI).

**Entscheidung:** Ein synchroner Publish/Subscribe-Bus (`core/EventBus.js`) mit
einem zentralen Namenskatalog (`core/events.js`). Systeme importieren einander
nie; Zugriff auf andere Systeme nur über `game.get(id)`.

**Begründung:**
- Ohne Bus entstünde ein Netz aus n×n Abhängigkeiten und unweigerlich Zyklen.
- **Synchron**, nicht asynchron: Eine Simulation muss deterministisch sein.
  Asynchrone Events würden die Reihenfolge von Verfall, Ereignis und
  Speicherung unvorhersehbar machen.
- Die UI kann sich an dieselben Events hängen wie die Systeme — ein einziger
  Benachrichtigungsweg für alles.

**Konsequenzen:**
- Ein Handler kann prinzipiell einen Zyklus auslösen. Abgesichert ist das durch
  die Re-Entrancy-Warteschlange im `TimeSystem` und dadurch, dass Handler nur
  Systemmethoden aufrufen, nie fremden State schreiben.
- Fehler in Handlern werden gefangen und geloggt, damit ein defekter Listener
  die Simulation nicht anhält.
- Eventnamen sind Teil des öffentlichen Vertrags: Umbenennen ist ein Breaking
  Change.

---

## D-003 — Zentrale Zeitquelle mit fester Schrittweite

**Status:** Aktiv (v0.1.0)

**Kontext:** Bedürfnisverfall, Miete, Lohn, Bewerbungen, Ereignisse, Alterung
und Beziehungsabkühlung hängen alle an der Zeit.

**Entscheidung:** Das `TimeSystem` ist die einzige Zeitquelle. Es rechnet in
absoluten Minuten seit Kalenderstart und schreitet in Schritten von maximal
10 Minuten voran, ohne je über Mitternacht hinweg zu springen. Kein anderes
System darf eine eigene Zeitrechnung führen.

**Begründung:**
- Feste Schritte machen den Verfall unabhängig von der Sprungweite: 8 Stunden
  Schlaf ergeben exakt denselben Zustand wie 48 einzelne 10-Minuten-Schritte.
- Der saubere Mitternachtsschnitt garantiert, dass Tageshandler (Miete, Lohn,
  Ereignisse) einen konsistenten 00:00-Zustand sehen.
- Verschachtelte `advance()`-Aufrufe (ein Ereignis kostet Stunden, ein
  Zusammenbruch erzwingt Schlaf) werden in eine Warteschlange gelegt statt
  rekursiv ausgeführt.

**Konsequenzen:**
- Nach einem `advance(n)` kann die Zeit um **mehr** als `n` gestiegen sein.
  Code darf sich nie auf den exakten Endzeitpunkt verlassen.
- Kein Kalender aus `Date`: Das Spiel rechnet mit einem eigenen 365-Tage-Jahr
  ohne Schaltjahre — einfacher, testbarer und für die Simulation ausreichend.

---

## D-004 — Wöchentliche Lohnauszahlung statt Monatsgehalt

**Status:** Aktiv (v0.1.0)

**Kontext:** Realistisch wäre ein Monatsgehalt. Ein Spielmonat dauert bei
normalem Tempo mehrere Stunden Spielzeit.

**Entscheidung:** Lohn wird pro Schicht angesammelt (`career.pendingWages`) und
jeden Montag um 08:00 für die Vorwoche ausgezahlt. Miete und Nebenkosten
bleiben monatlich (am 1.).

**Begründung:**
- Mit Monatsgehalt bekäme ein Spieler in der ersten Spielstunde überhaupt keine
  Rückmeldung auf seine wichtigste Entscheidung (Arbeit annehmen).
- Der wöchentliche Rhythmus schafft einen spürbaren Spielzyklus: arbeiten →
  Zahltag → einkaufen/investieren.
- Die Asymmetrie (Einnahmen wöchentlich, Fixkosten monatlich) erzeugt genau die
  Budgetplanung, die den Finanzteil interessant macht.

**Konsequenzen:**
- Die Anzeige muss den offenen Lohn sichtbar machen, sonst wirkt Arbeit
  wirkungslos — deshalb die Kachel „Offener Lohn" auf dem Karriere-Screen.
- Bei Kündigung oder Jobwechsel muss der Restlohn sofort ausgezahlt werden,
  sonst geht Geld verloren.
- Die Balancing-Tabellen führen Monatsbeträge nur als Umrechnung (× 365/12/7).

---

## D-005 — localStorage statt IndexedDB

**Status:** Aktiv (v0.1.0)

**Kontext:** Der Spielstand muss den Browser-Neustart überleben.

**Entscheidung:** Ein einzelner JSON-Eintrag unter `lifesim.save.v1` in
`localStorage`, gekapselt in `services/storage.js`.

**Begründung:**
- Der komplette Zustand ist ein einziges serialisierbares Objekt von wenigen
  Dutzend Kilobyte — weit unterhalb des 5-MB-Limits.
- `localStorage` ist synchron. Das passt zur synchronen Simulation: Speichern
  bei `beforeunload` funktioniert zuverlässig, was mit IndexedDB nicht
  garantiert ist.
- IndexedDB hätte asynchrone Komplexität eingeführt, ohne einen einzigen
  aktuellen Bedarf zu decken.

**Konsequenzen:**
- Mehrere Speicherplätze und Screenshots im Spielstand sind vorerst nicht
  vorgesehen. Beides wäre der Auslöser für einen Wechsel auf IndexedDB.
- Der Zugriff ist vollständig in `Storage` gekapselt: Ein späterer Wechsel
  betrifft nur diese eine Datei und den `SaveService`.
- Fehlender oder gesperrter Speicher (Privatmodus) wird abgefangen; das Spiel
  läuft dann ohne Persistenz weiter, statt abzustürzen.

---

## D-006 — Datengetriebene Inhalte statt Code

**Status:** Aktiv (v0.1.0)

**Kontext:** 8 Berufe, 5 Wohnungen, 36 Produkte, 28 Aktivitäten, 17 Ereignisse,
8 NPCs, 14 Lebensziele.

**Entscheidung:** Alle Inhalte sind reine Datenobjekte in `src/data/`. Systeme
interpretieren diese Daten generisch. Es gibt nirgends ein `switch` über
Inhalts-IDs.

**Begründung:**
- Neue Inhalte brauchen keinen neuen Code — genau die Erweiterbarkeit, die das
  Projekt langfristig tragen soll.
- Inhalte lassen sich validieren (`npm run verify` prüft z. B. jeden
  Asset-Verweis) und testen, ohne die Logik anzufassen.
- Balancing wird durch Lesen einer Tabelle möglich statt durch Codeanalyse.

**Konsequenzen:**
- Sonderverhalten braucht einen **benannten Handler** in der jeweiligen
  Registry (`ActionSystem._handlers`, `EffectApplier`). Das ist die einzige
  erlaubte Erweiterungsstelle.
- Datenformate sind Teil des Vertrags und in `docs/DATA_MODEL.md`
  dokumentiert.
- Ein Tippfehler in einer ID fällt erst zur Laufzeit auf — abgesichert durch
  den Asset- und Referenz-Check sowie durch Tests.

---

## D-007 — Deterministischer, seedbarer Zufall statt `Math.random()`

**Status:** Aktiv (v0.1.0)

**Kontext:** Bewerbungen, Ereignisse, Bekanntschaften und Ereignisausgänge sind
zufällig.

**Entscheidung:** Ein Mulberry32-Generator (`utils/rng.js`) als Teil des
`GameState`. `Math.random()` ist in Spiellogik verboten.

**Begründung:**
- Der Zufallsstrom wird mitgespeichert und beim Laden exakt fortgesetzt —
  Neuladen erlaubt kein „Nachwürfeln" eines unerwünschten Ergebnisses.
- Tests werden reproduzierbar: `createTestGame()` setzt einen festen Seed. Ein
  flackernder Finanztest in der Entwicklung war genau darauf zurückzuführen,
  dass ein Zufallsereignis das Ergebnis verschob.
- Fehlerberichte werden nachstellbar, sobald Seed und Aufrufzähler bekannt sind.

**Konsequenzen:**
- Jeder Zufallsaufruf muss über `state.rng` laufen, auch in neuen Systemen.
- Die Reihenfolge der Zufallsaufrufe wird Teil des Verhaltens: Eine Umstellung
  ändert bei gleichem Seed das Ergebnis. Für Spielstände unkritisch, weil der
  Generatorzustand gespeichert wird.

---

## D-008 — Result-Objekte statt Exceptions für Spielregeln

**Status:** Aktiv (v0.1.0)

**Kontext:** Sehr viele Aktionen können legitim scheitern: zu wenig Geld,
falsche Uhrzeit, fehlender Gegenstand, Abklingzeit, geschlossenes Geschäft.

**Entscheidung:** Spielregelverstöße geben `{ ok: false, reason, code }` zurück
(`utils/guards.js`). Exceptions bleiben echten Programmierfehlern vorbehalten.

**Begründung:**
- Ein Spieler, der zu wenig Geld hat, ist kein Ausnahmefall — er ist der
  Normalfall.
- `reason` ist bereits ein fertiger deutscher Satz für die Oberfläche. Dadurch
  kann jede gesperrte Schaltfläche ihren Grund nennen, ohne dass die UI die
  Regeln kennt.
- `code` ist stabil und maschinenlesbar, sodass Tests auf Ursachen prüfen
  können, ohne an Texten zu kleben.

**Konsequenzen:**
- Aufrufer **müssen** das Ergebnis auswerten; ein ignoriertes `fail` erzeugt
  stillen Fehlschlag.
- Fehlertexte gehören in die Systeme, nicht in die UI — das ist die bewusste
  Kehrseite dieser Entscheidung.

---

## D-009 — SVG-Dateien + Registry statt Icon-Bibliothek

**Status:** Aktiv (v0.1.0)

**Kontext:** Das Projekt verbietet externe Asset-Packs und muss offline
funktionieren. Es werden ~185 Grafiken benötigt.

**Entscheidung:** Jedes Asset ist eine eigene `.svg`-Datei unter
`src/assets/`. Die `AssetRegistry` sammelt sie beim Build über
`import.meta.glob(..., { query: '?raw', eager: true })` und liefert sie als
Inline-SVG aus. Zugriff ausschließlich über Schlüssel wie `needs.hunger`.

**Begründung:**
- Echte Dateien sind prüfbar: Das Abnahmeskript kann jede einzelne Datei auf
  externe Referenzen, Emojis und Platzhalter untersuchen.
- Inline-SVG erbt `currentColor` — dieselbe Datei funktioniert in jeder
  Statusfarbe, ohne Varianten.
- Alles landet im JS-Bundle: keine 185 HTTP-Anfragen, kein Flackern, garantiert
  offline lauffähig.
- Schlüssel statt Pfade entkoppeln die UI von der Ordnerstruktur; Aliase
  erlauben bewusste Mehrfachnutzung (`goals.job` → `nav.career`).

**Konsequenzen:**
- Das JS-Bundle enthält die Grafiken (~350 kB unkomprimiert, 92 kB gzip). Für
  eine Desktop-Anwendung ohne Netzwerkabhängigkeit ist das der bessere Tausch.
- Ein unbekannter Schlüssel darf das Layout nicht zerstören: Die Registry
  liefert ein neutrales Ersatzglyph **und** meldet den Fehler in der Konsole;
  Test und Abnahmeskript schlagen fehl.

---

## D-010 — Modulare Avatare per Code statt fertiger Charakterbilder

**Status:** Aktiv (v0.1.0)

**Kontext:** Spieler und 8 NPCs brauchen unterscheidbare Darstellungen. Fremde
Charakter-Packs sind verboten, und Initialen sind laut Auftrag unzulässig.

**Entscheidung:** Eine `AvatarFactory` setzt Avatare aus selbst gezeichneten
SVG-Bausteinen zusammen (Frisur, Hautton, Augen, Kleidung, Accessoire, Bart,
Hintergrund) und wird über eine reine Datenbeschreibung gesteuert.

**Begründung:**
- Aus ~40 Einzelteilen entstehen über 100 000 Kombinationen — jeder Charakter
  ist visuell eindeutig, ohne 100 000 Dateien zu pflegen.
- Der Spieler kann sein Aussehen wählen, ohne dass dafür Bildvarianten
  existieren müssen.
- Die Beschreibung ist ein kleines, versionierbares Objekt im Spielstand.
- `normaliseAppearance()` repariert ungültige Werte, sodass weder ein
  manipulierter Spielstand noch ein Content-Update einen kaputten Avatar
  erzeugen kann.

**Konsequenzen:**
- Neue Frisuren oder Kleidungsstücke sind Code-Änderungen in
  `AvatarFactory.js`, keine reinen Asset-Ergänzungen.
- Animationen sind bewusst nicht enthalten; Priorität hatten saubere
  Darstellung und Unterscheidbarkeit.

---

## D-011 — Ein State-Slice pro System

**Status:** Aktiv (v0.1.0)

**Kontext:** 15 Systeme arbeiten auf einem gemeinsamen Zustandsobjekt.

**Entscheidung:** Jeder Top-Level-Slice hat genau ein schreibberechtigtes
System. Lesen ist allen erlaubt, auch der UI.

**Begründung:**
- Bei einem Fehler ist sofort klar, welches System verantwortlich ist.
- Der komplette Zustand bleibt ein einziges serialisierbares Objekt — ohne
  diese Regel wäre eine verlässliche Speicherung nicht möglich.
- Erlaubtes Lesen vermeidet den Ballast von Selektor-Schichten für ein
  Singleplayer-Spiel.

**Konsequenzen:**
- Wer einen fremden Wert ändern will, ruft eine Methode des zuständigen Systems
  auf (`finance.charge()`), statt das Feld zu setzen. Das ist etwas mehr
  Schreibarbeit und der wichtigste Grund, warum das Projekt wartbar bleibt.
- Die Regel ist durch Konvention und Review gesichert, nicht technisch
  erzwungen.

---

## D-012 — Getrennte Vite- und Vitest-Konfiguration

**Status:** Aktiv (v0.1.0)

**Kontext:** Anfangs stand die Testkonfiguration in `vite.config.js`. Vitest
löste dadurch das Projektwurzelverzeichnis falsch auf und fand keine Tests.

**Entscheidung:** `vitest.config.js` als eigene Datei mit explizit gesetztem
`root`.

**Begründung:** Dev-Server- und Testauflösung beeinflussen sich sonst
gegenseitig; die getrennte Datei macht die Testwurzel eindeutig und den Fehler
unmöglich.

**Konsequenzen:** Aliase (`@`) müssen in beiden Dateien gepflegt werden.

---

## D-013 — Deutsche Inhalte, englischer Code

**Status:** Aktiv (v0.1.0)

**Kontext:** Auftrag und Zielgruppe sind deutschsprachig; das JS-Ökosystem ist
englischsprachig.

**Entscheidung:** Alle spielerseitigen Texte, Inhalte und die gesamte
Dokumentation sind Deutsch. Bezeichner und Code-Kommentare sind Englisch.

**Begründung:**
- Gemischtsprachige Bezeichner (`getStellenmarkt`) wären schwer lesbar und
  passen nicht zu Web-APIs.
- Spieltexte gehören ohnehin in die Systeme (siehe D-008) und sind dort
  konzentriert, nicht über den Code verstreut.

**Konsequenzen:**
- Eine spätere Lokalisierung erfordert eine Textextraktion aus Daten und
  Systemen. Das ist bewusst als spätere Aufgabe eingeplant (Roadmap v0.9.0) und
  wurde für v0.1.0 nicht vorbereitet.

---

## D-014 — Genau ein Bildungsangebot gleichzeitig

**Status:** Aktiv (v0.2.0)

**Kontext:** Der `education`-Slice muss abbilden, was der Spieler gerade lernt.
Denkbar wären beliebig viele parallele Einschreibungen, ein Hauptprogramm plus
Nebenkurse, oder genau eine Einschreibung.

**Entscheidung:** `state.education.current` ist ein einzelnes Objekt oder
`null`. Wer bereits eingeschrieben ist, bekommt beim Einschreiben ein
`fail(..., 'already_enrolled')` mit dem Namen des laufenden Angebots.

**Begründung:**
- Der Kern des Spiels ist der Konflikt um Zeit. Parallele Kurse würden ihn
  auflösen: Wer zwei Programme gleichzeitig belegt, verliert nichts, sondern
  gewinnt Optionen.
- Die Entscheidung „welchen Weg gehe ich zuerst?" ist der interessante Teil des
  Bildungssystems. Sie verschwindet, sobald man alles gleichzeitig machen kann.
- Ein einzelnes Objekt statt einer Liste macht Save-Format, Migration,
  Statusanzeige und Prüfungslogik erheblich einfacher und damit weniger
  fehleranfällig.
- Pausieren und Abbrechen bleiben als Ventile: Wer umsteuern will, kann es —
  mit spürbaren Kosten (15 % Erstattung, 7 Tage Sperrfrist).

**Konsequenzen:**
- Ein Fernstudium blockiert alle anderen Angebote über Monate. Das ist
  beabsichtigt und wird in der Oberfläche vor der Einschreibung deutlich
  gemacht (Mindestdauer, Gesamtaufwand, Gesamtkosten).
- Sollte später eine parallele Nebenqualifikation gewünscht sein, ist das ein
  Formatwechsel von `current` auf `enrolments[]` — mit Migration.

---

## D-015 — Save-Schlüssel `lifesim.save.v1` bleibt trotz Save-Version 2

**Status:** Aktiv (v0.2.0)

**Kontext:** Mit v0.2.0 steigt `SAVE_VERSION` von 1 auf 2. Der
localStorage-Schlüssel heißt `lifesim.save.v1`.

**Entscheidung:** Der Schlüssel bleibt unverändert. Die Version im Schlüssel
benennt den **Speicherplatz**, nicht das **Schema**; das Schema steht im
Payload unter `saveVersion`.

**Begründung:**
- Würde der Schlüssel mitwandern, wäre jeder existierende Spielstand nach dem
  Update unsichtbar — der Migrationspfad liefe ins Leere, obwohl er
  funktioniert.
- Der Loader liest ohnehin `payload.saveVersion` und ruft die passenden
  Migrationen auf. Der Schlüsselname trägt dafür keine Information.
- Ein Test (`tests/unit/save.test.js`) hält den Schlüsselnamen ausdrücklich
  fest, damit die Regel nicht versehentlich gebrochen wird.

**Konsequenzen:**
- Der Name ist historisch und leicht missverständlich. Er wird erst geändert,
  wenn es mehrere Speicherplätze gibt (dann als `lifesim.save.slot1` o. ä.) —
  und dann mit einer Umzugsroutine.

---

## D-016 — Bewerbungsgespräche über das bestehende Ereignissystem

**Status:** Aktiv (v0.2.0)

**Kontext:** Qualifizierte Berufe sollen statt eines reinen Würfelwurfs ein
Bewerbungsgespräch mit Entscheidungen bekommen. Das Spiel hat bereits ein
Ereignissystem mit Warteschlange, Modal-Layer, Fokusfalle und einem
deklarativen Effektsystem.

**Entscheidung:** Das Gespräch ist eine Folge von zwei ganz normalen
Lebensereignissen (`event_interview_intro`, `event_interview_offer`) in
`src/data/events.js`. Zwei kleine Erweiterungen machen das möglich:
`manual: true` nimmt ein Ereignis aus dem Zufallswurf, und `{platzhalter}` in
Titel und Text werden aus einem Kontextobjekt gefüllt. Die Antworten wirken
über den neuen Effektschlüssel `interviewScore`.

**Begründung:**
- Der Auftrag verbietet ausdrücklich eine zweite Ereignis- oder
  Modal-Infrastruktur. Eine eigene „Interview-Engine" hätte Warteschlange,
  Fokusfalle und Escape-Handling dupliziert.
- Die Gesprächsinhalte bleiben dadurch Daten. Neue Fragen sind ein Eintrag in
  `events.js`, kein Code.
- Gewichtete `outcomes` gab es bereits — „selbstbewusst auftreten" kann damit je
  nach Sozialkompetenz gut oder peinlich ausgehen, ohne neue Mechanik.
- Die UI musste nicht angefasst werden: `UIManager` öffnet den Dialog über
  denselben `event:triggered`-Pfad wie bei jedem Zufallsereignis.

**Konsequenzen:**
- Ein bereits wartendes Zufallsereignis blockiert den Gesprächsstart. Der
  `CareerSystem` merkt sich das (`interview.presented === false`) und versucht
  es beim nächsten Tageswechsel erneut.
- Die Reihenfolge der Fragen steht in `INTERVIEW_STEPS`
  (`src/systems/career/InterviewFlow.js`, vom `CareerSystem` re-exportiert).
  Eine dritte Frage ist ein Eintrag dort plus ein Ereignis in den Daten.
- Der `EffectApplier` kennt jetzt einen karriere-spezifischen Schlüssel. Das ist
  vertretbar, weil er ohnehin die Brücke zwischen Daten und Systemen ist.

---

## D-017 — Prüfungen mit sicheren Rändern statt reinem Würfelwurf

**Status:** Aktiv (v0.2.0)

**Kontext:** Ob eine Prüfung bestanden wird, könnte allein ein Zufallswurf
entscheiden. Der Auftrag verlangt aber ausdrücklich nachvollziehbare, nicht
willkürliche Prüfungsergebnisse.

**Entscheidung:** Die Prüfung erzeugt einen Punktwert von 0–100 aus sechs
sichtbaren Komponenten (Kursfortschritt, relevante Fähigkeiten, Stimmung,
Energie, Gelassenheit, Prüfungserfahrung). Ab 94 Punkten ist das Bestehen
sicher, bis 22 Punkte das Nichtbestehen. Nur dazwischen wird über `state.rng`
gewürfelt, mit `chance = punkte/100 − schwierigkeit × 0,6`.

**Begründung:**
- Wer sich gut vorbereitet, soll nicht an einem schlechten Wurf scheitern —
  sonst fühlt sich die Investition von Zeit und Geld beliebig an.
- Wer völlig unvorbereitet antritt, soll nicht durch Glück bestehen.
- Die Oberfläche zeigt alle sechs Komponenten mit Balken. Der Spieler sieht
  **vor** der Prüfung, woran es hakt, und kann gezielt gegensteuern
  (schlafen, Stress abbauen, weiter lernen, Skill heben).
- Für Tests ergeben die sicheren Ränder deterministische Fälle, ohne die
  Spiellogik zu umgehen.

**Konsequenzen:**
- Die Komponentengewichte sind Balancing und stehen in `config/balance.js`
  (`EXAM_WEIGHTS`), nicht im System.
- Da der Kursfortschritt allein 40 Punkte bringt, ist ein „sicheres
  Durchfallen" nach vollständigem Kurs praktisch unerreichbar. Das ist gewollt:
  Wer alle Einheiten absolviert hat, hat mindestens eine Chance verdient.
