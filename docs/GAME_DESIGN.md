# Game Design — Life Simulator

---

## 1. Spielphilosophie

Life Simulator ist ein **ruhiges Entscheidungsspiel**, kein Klickspiel.

Drei Leitsätze:

1. **Zeit ist die eigentliche Währung.** Geld lässt sich verdienen; die 24
   Stunden eines Tages nicht. Jede Aktivität konkurriert mit allen anderen.
2. **Jede Entscheidung hat eine Gegenseite.** Es gibt keine rein guten
   Optionen: Mehr Arbeit heißt mehr Geld und mehr Stress. Eine bessere Wohnung
   heißt besserer Schlaf und höhere Fixkosten. Fast Food heißt schnelle
   Sättigung und langfristig schlechtere Gesundheit.
3. **Der Spieler muss verstehen, warum etwas passiert.** Jede gesperrte Aktion
   nennt ihren Grund, jede Transaktion steht im Protokoll, jeder Effekt ist am
   Aktionskärtchen sichtbar. Es gibt keine versteckten Zahlen.

Das Spiel ist **nicht** darauf ausgelegt, verloren zu werden. Der Tod durch
Vernachlässigung ist möglich, aber er braucht wochenlange Ignoranz. Der
eigentliche „Verlust" ist Stillstand: kein Job, kein Fortschritt, keine
Freunde.

---

## 2. Core Loop

```mermaid
graph LR
    A[Bedürfnisse prüfen] --> B[Tag planen]
    B --> C[Aktivitäten ausführen]
    C --> D[Zeit vergeht · Bedürfnisse verfallen]
    D --> E[Geld verdienen / ausgeben]
    E --> F[Fortschritt: Skills · Karriere · Beziehungen]
    F --> G[Neue Optionen freigeschaltet]
    G --> A
    D --> H[Ereignisse & Verpflichtungen]
    H --> B
```

**Minutenschleife (30 Sekunden):** Bedürfnis fällt auf → Aktion wählen → Effekt
sehen.

**Tagesschleife (2–5 Minuten):** Aufstehen → Körperpflege → Essen → Arbeiten →
Freizeit oder Weiterbildung → Schlafen.

**Wochenschleife (15–30 Minuten):** Montags Lohn → Einkaufen → Bewerbungen →
soziale Kontakte pflegen → Skill-Fortschritt → Lerneinheiten im laufenden Kurs.

**Bildungsschleife (Tage bis Monate):** Angebot vergleichen → einschreiben →
Lerneinheiten und Gebühren → Prüfung → Abschluss → qualifizierter Beruf →
Probezeit → unbefristeter Vertrag.

**Monatsschleife:** Miete und Nebenkosten am 1. → Monatsbilanz prüfen →
Wohnungswechsel oder Anschaffung planen.

**Lebensschleife:** Beförderungen, Wohnungsupgrades, Freundschaften,
Lebensziele, Alterung.

---

## 3. Spielerfortschritt

Fortschritt entsteht auf fünf parallelen Achsen, die sich gegenseitig
bedingen:

| Achse | Motor | Belohnung |
|---|---|---|
| **Finanzen** | Arbeit, Sparen | Bessere Wohnung, Ausrüstung, Sicherheit |
| **Karriere** | Schichten, Leistung, Skills | Höherer Lohn, Titel, Zugang zu Berufen |
| **Skills** | Lernen, Arbeiten, Üben | Zugang zu besseren Berufen, bessere Ergebnisse |
| **Wohnen** | Geld + Einkommensnachweis | Komfort → Schlafqualität → mehr freie Zeit |
| **Soziales** | Zeit + Sozial-Skill | Stimmung, Ereigniszugang, Lebensziele |

Der zentrale **Fortschrittskreislauf**: Skills → besserer Job → mehr Geld →
bessere Wohnung → besserer Schlaf → mehr freie Zeit → mehr Skills.

Gegenkräfte, die den Kreislauf bremsen: Stress, Alterung, Fixkosten,
Beziehungsabkühlung und Zufallsereignisse.

---

## 4. Zeit

Ein Spieltag hat 24 Stunden, ein Jahr 365 Tage (12 Monate, Februar immer 28
Tage). Der Spieler steuert die Geschwindigkeit (Pause / 1× / 2× / 4×), aber
der Großteil der Zeit vergeht durch **Aktionen**: Schlafen kostet 8 Stunden,
eine Schicht 5–8 Stunden, ein Kinoabend am Bildschirm 90 Minuten.

Damit ist Zeitplanung echte Spielmechanik: Wer um 9 Uhr arbeiten muss, kann um
7 Uhr nicht ins Fitnessstudio (90 Min. + 30 Min. Fahrt) *und* kochen (45 Min.).

Verpasste Schichten sind der wichtigste Zeitdruck: Wer das Zeitfenster
(2 Stunden vor bis 4 Stunden nach Schichtbeginn) verstreichen lässt, verliert
Zuverlässigkeit — nach drei Abmahnungen den Job.

---

## 5. Bedürfnisse

Sieben Werte, 0–100. Sechs sind „Sättigungswerte" (hoch = gut), Stress ist
invertiert (hoch = schlecht).

| Bedürfnis | Rolle im Spiel |
|---|---|
| **Sättigung** | Der Taktgeber. Zwingt zu 2–3 Essensentscheidungen pro Tag (Geld vs. Zeit vs. Gesundheit) |
| **Energie** | Das Zeitbudget. Bestimmt, wie viel neben der Arbeit noch geht |
| **Hygiene** | Günstig zu decken, aber leicht zu vergessen; wirkt auf Stimmung und Sozialkontakte |
| **Stimmung** | Multiplikator auf Lernen und Beziehungsaufbau; zieht zur Basis 62 |
| **Gesundheit** | Langsamster Wert, Ergebnis des Lebensstils; bei 0 endet das Spiel |
| **Stress** | Die Kehrseite der Arbeit; dauerhaft hoch schadet der Gesundheit |
| **Soziales** | Fordert regelmäßige Zeitinvestition ohne direkten materiellen Nutzen |

Bedürfnisse sind bewusst **vernetzt**: Hunger drückt die Stimmung, schlechte
Stimmung bremst das Lernen, wenig Energie erhöht den Stress, Stress schadet
der Gesundheit. Ein einzelner vernachlässigter Wert zieht das gesamte System
nach unten — das ist die zentrale Spannung des Alltagsmanagements.

---

## 6. Karriere

Der Berufsweg hat fünf Phasen:

1. **Einstieg** (keine Anforderungen): Kurier, Kasse, Lager. Sofort verfügbar,
   1 300–1 900 €/Monat. Deckt das WG-Zimmer bequem.
2. **Qualifikation** (Skill 2–3 + Erfahrung): Verkauf, Büro. ~2 000–2 800 €.
   Ermöglicht Studio oder Stadtwohnung.
3. **Fachberuf** (Skill 4–5 + 20–30 Schichten): Design, Pflege, Entwicklung.
   2 800–4 100 €. Hier lohnt sich jede Lernstunde der ersten Wochen.
4. **Qualifizierter Beruf** (formaler Abschluss): Pflege, Beratung,
   Buchhaltung, IT, UX, Data, Führung. 2 300–6 600 €. Diese Stellen sind ohne
   Urkunde **nicht** erreichbar — kein Skill-Level der Welt ersetzt sie.
5. **Aufstieg im Beruf**: 4 Beförderungsstufen à +16 % Stundenlohn.
   Ein Principal Engineer verdient ~43 €/Stunde.

Der Fortschritt hängt an **Leistung** (Energie, Stress, Gesundheit,
Skillpassung) und **Zuverlässigkeit** (Anwesenheit). Wer ausgebrannt zur
Arbeit geht, wird nicht befördert — auch wenn er jeden Tag erscheint.

**Der Einstieg in einen qualifizierten Beruf ist ein Weg, keine Schaltfläche:**
Bewerbung → Bewerbungsgespräch mit echten Antworten → Zusage → Probezeit →
unbefristeter Vertrag. Wer die Probezeit vergeigt, steht wieder draußen. Wer
sauber ausscheidet, nimmt ein Arbeitszeugnis mit, das jede weitere Bewerbung
verbessert.

**Teilzeit oder Vollzeit** ist die zweite echte Karriereentscheidung. Teilzeit
kostet rund 40 % des Einkommens und bringt dafür Zeit, weniger Stress und den
vollen Lernertrag — genau das, was ein berufsbegleitendes Studium braucht.
Vollzeit finanziert die Ausbildung schneller, macht das Lernen aber mühsamer
(Lernertrag ×0,78, Lernstress ×1,45).

---

## 6a. Bildung

Bildung ist die **Investitionsentscheidung** des Spiels: Zeit und Geld heute
gegen Einkommen morgen.

Acht Angebote spannen den Bogen vom 90-€-Abendkurs an zwei Abenden bis zum
7 200-€-Master über acht Monate. Sie unterscheiden sich nicht nur in der Größe,
sondern in der Struktur:

- **Zahlungsmodell** — komplett vorab, pro Modul (jederzeit aussteigen) oder in
  Monatsraten (günstiger Einstieg, lange Bindung).
- **Mindestdauer** — ein Abendkurs ist an einem Tag machbar, ein Fernstudium
  frühestens nach 180 Tagen, egal wie schnell man lernt.
- **Voraussetzungen** — Skills, Berufserfahrung, Alter und teilweise ein
  vorheriger Abschluss (Pflegeausbildung verlangt den Erste-Hilfe-Schein, der
  Master den Bachelor).

Der Loop je Angebot: einschreiben → Lerneinheiten absolvieren → Gebühren
begleichen → Prüfung ablegen → Abschluss erhalten. Pausieren und Abbrechen sind
jederzeit möglich; ein Abbruch kostet 85 % der bezahlten Gebühren und sperrt das
Angebot für eine Woche.

**Prüfungen sind nachvollziehbar, nicht willkürlich.** Der Bildschirm zeigt vor
der Prüfung sechs Balken: Kursfortschritt, relevante Fähigkeiten, Stimmung,
Energie, Gelassenheit, Prüfungserfahrung. Wer 94 von 100 Punkten erreicht,
besteht sicher. Wer schlecht vorbereitet, übermüdet und gestresst antritt,
scheitert — und weiß genau, warum. Eine Wiederholung kostet 8 % der Gebühr und
bringt vier Punkte Prüfungserfahrung mit.

Abschlüsse sind **dauerhaft**: Sie stehen im Charakterbogen, überleben jeden
Jobwechsel und lassen sich nicht verlieren.

---

## 7. Finanzen

Vollständiges Haushaltsbuch mit Transaktionsprotokoll, Kategorien,
Monatsbilanzen und Fixkostenübersicht.

- **Einnahmen**: Wochenlohn (montags), Boni und Erstattungen aus Ereignissen.
- **Ausgaben**: Miete + Nebenkosten (am 1.), Lebensmittel, Fahrtkosten,
  Freizeit, Anschaffungen, Mahn- und Dispogebühren.
- **Dispo** bis −1 500 € mit Tageszins. Damit ist ein schlechter Monat
  überlebbar, aber teuer.

Die spannendste Finanzentscheidung ist die **Wohnungsfrage**: Eine bessere
Wohnung kostet dauerhaft mehr, verbessert aber die Schlafqualität und damit das
tägliche Zeitbudget. Sie amortisiert sich in Lebensqualität, nicht in Geld.

---

## 8. Beziehungen

Acht NPCs mit eigener Persönlichkeit, Beruf, Interessen und Avatar. Sie werden
über die Aktion „Leute kennenlernen" an Orten entdeckt, die zu ihnen passen.

- Beziehungswerte 0–100 in fünf Stufen.
- Aufbau über gemeinsame Zeit (120 Min., 11 €) oder Telefonate (20 Min.,
  Smartphone nötig).
- **Abkühlung** um 0.85/Tag nach zwei Tagen ohne Kontakt — Freundschaften
  brauchen Pflege.
- Geteilte Interessen, gute Stimmung und Hygiene verstärken den Aufbau;
  je enger die Beziehung, desto langsamer wächst sie weiter.

Der Datensatz trägt bereits ein `type`-Feld (`'friendship'`), damit Romantik ab
v0.3.0 ohne Save-Migration ergänzt werden kann.

---

## 9. Skills

Sechs Skills (Kochen, Fitness, Sozial, Technik, Bildung, Kreativität), Level
1–10 mit geometrisch wachsender XP-Kurve.

Skills sind **eine** Säule der Progression: Sie öffnen Berufe der ersten drei
Phasen, verbessern Ergebnisse (Kochen), erhöhen Chancen (Sozial bei
Bewerbungen und Ereignissen) und werden nebenbei durch Arbeit trainiert.

Die zweite Säule sind **formale Abschlüsse** (§ 6a). Beide greifen ineinander,
ersetzen sich aber nie: Ein Bildungsangebot verlangt Skills als Eintrittskarte
und gibt im Gegenzug große XP-Mengen zurück; ein qualifizierter Beruf verlangt
zusätzlich die Urkunde. Weil Lernen Zeit **und** Energie kostet, ist die
zentrale Frage der ersten Spielwochen: Wie viel investiere ich in die Zukunft,
statt heute zu verdienen?

---

## 10. Wohnen

Fünf Wohnungen vom geteilten WG-Zimmer bis zum Dachloft. Jede hat eine eigene
Innenraum-Illustration, Ausstattungsmerkmale und einen Komfortwert, der die
Schlafqualität (×0.72 … ×1.22) und einen täglichen Stimmungsbonus steuert.

Der Einzug verlangt Kaution + erste Miete und — ab der zweiten Stufe — einen
**Einkommensnachweis**. Das verhindert, dass ein Glücksfund sofort zur
Luxuswohnung führt, und macht den Job zur Voraussetzung für besseres Wohnen.

Möbel und Geräte (Fernseher, Pflanze, Kaffeemaschine) erhöhen den Komfort
zusätzlich — die eigene Einrichtung ist Teil der Wohnqualität.

---

## 11. Events

17 Zufallsereignisse decken Wohnen, Karriere, Gesundheit, Finanzen, Soziales
und Haushalt ab. Sie erfüllen drei Aufgaben:

1. **Unterbrechung der Routine** — der Alltag wird nie ganz planbar.
2. **Echte Entscheidungen** — die meisten Ereignisse bieten 2–3 Optionen mit
   klar unterschiedlichen Kosten und Risiken.
3. **Belohnung für Vorbereitung** — wer ein Erste-Hilfe-Set besitzt, hat bei
   Krankheit eine bessere Option; wer Sozial trainiert hat, kann eine
   Mieterhöhung wegverhandeln.

Ereignisse mit Wahlmöglichkeit pausieren die Zeit, damit die Entscheidung nicht
unter Druck fällt. Manche Optionen sind an Geld oder Gegenstände gebunden und
werden andernfalls sichtbar gesperrt statt versteckt.

---

## 12. Balancing

Ausführlich in `docs/BALANCING.md`. Die drei wichtigsten Leitplanken:

- Ein normaler Arbeitstag ist **energetisch knapp ausgeglichen** — es bleibt
  Raum für genau eine größere Zusatzaktivität.
- Ein Einstiegsjob deckt das WG-Zimmer **mit deutlichem Puffer**, aber keine
  gehobene Wohnung.
- Das Startkapital reicht ohne Einkommen für **2–3 Wochen** — genug Zeit, um
  einen Job zu finden, zu wenig, um sich auszuruhen.

---

## 13. Langzeitmotivation

| Quelle | Wirkung |
|---|---|
| **14 Lebensziele** | Explizite Fernziele in fünf Kategorien mit sichtbarem Fortschritt |
| **Karriereleiter** | 8 Berufe × 5 Stufen = 40 erreichbare Positionen |
| **Wohnungsupgrades** | Fünf spürbar unterschiedliche Lebensstandards |
| **Skill-Maximierung** | 6 × Level 10 ist ein Ziel über viele Spieljahre |
| **Statistiken** | 21 Langzeitzähler dokumentieren das gelebte Leben |
| **Alterung** | Ab 30 wird Zeit knapper — späte Karrieren sind schwerer |
| **Rollenspiel** | Herkunft, Aussehen und Persönlichkeit laden zu bewussten Runden ein („Autodidakt ohne Startkapital") |
| **Abschlussbericht** | Beim Lebensende fasst das Spiel die Bilanz des Lebens zusammen |

Geplante Erweiterungen (siehe `ROADMAP.md`): Bildungswege, Partnerschaft,
Familie, Immobilienerwerb, Fahrzeuge, Krankheiten und ein umfangreicheres
Ereignissystem.
