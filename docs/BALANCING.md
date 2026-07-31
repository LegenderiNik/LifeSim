# Balancing — Life Simulator v0.2.0

Alle Werte stehen in `src/config/balance.js` bzw. in den Inhaltsdateien unter
`src/data/`. Dieses Dokument erklärt die **Absicht** hinter den Zahlen und dient
als Referenz bei Änderungen.

---

## 1. Balancing-Ziele

Der Spieler soll:

- **nicht sofort verhungern** — die ersten Tage sind mit der Startausstattung
  problemlos zu überstehen;
- **nicht sofort bankrottgehen** — das Startkapital deckt ca. 2–3 Wochen ohne
  Einkommen;
- **nicht extrem schnell reich werden** — Vermögensaufbau ist ein Projekt über
  viele Spielmonate;
- **nicht permanent schlafen oder arbeiten müssen** — ein Arbeitstag lässt
  mehrere Stunden frei;
- **nie nichts zu tun haben** — 28 Aktivitäten, davon immer mehrere verfügbar.

---

## 2. Zeit

| Wert | Konstante | Erklärung |
|---|---|---|
| Simulationsschritt | `TICK_MINUTES = 10` | Feinste Auflösung des Verfalls |
| Uhrentakt | `CLOCK_INTERVAL_MS = 250` | Echtzeit-Intervall |
| 1× | 6 Spielminuten/s | Ein Tag ≈ 4 Minuten reine Wartezeit |
| 2× | 15 Spielminuten/s | |
| 4× | 40 Spielminuten/s | Ein Tag ≈ 36 Sekunden |
| Kalender | 12 Monate, Februar immer 28 Tage, 365 Tage/Jahr | Keine Schaltjahre (bewusst) |
| Start | Montag, 1. März 2031, 07:00 | Wochenstart, damit die erste Woche vollständig ist |

Der überwiegende Teil der Zeit vergeht **durch Aktionen**, nicht durch Warten.

---

## 3. Bedürfnisse

### Verfall pro Stunde (wach)

| Bedürfnis | Wert | Volle Leiste hält |
|---|---|---|
| Sättigung | 3.1 | ~32 h |
| Energie | 3.4 | ~29 h |
| Hygiene | 2.0 | ~50 h |
| Soziales | 1.1 | ~91 h |
| Stimmung | 0.8 (zieht zur Basis 62) | — |
| Stress | −0.35 (erholt sich passiv) | — |

Im Schlaf gelten Multiplikatoren: Sättigung 0.45, Hygiene 0.35, Soziales 0.40,
Energie 0 (wird stattdessen aufgefüllt).

### Tagesbilanz eines typischen Arbeitstags

| Posten | Energie | Sättigung | Hygiene |
|---|---|---|---|
| 16 h wach | −54.4 | −49.6 | −32.0 |
| 8 h Arbeit (zusätzlich) | −20.8 | −12.8 | −14.4 |
| 8 h Schlaf | +102 (× Komfort) | −11.2 | −5.6 |
| Duschen | — | — | +52 |
| 3 Mahlzeiten | — | +75 … +90 | — |
| **Summe** | ausgeglichen | leicht positiv | leicht positiv |

Der Tag ist damit **knapp, aber machbar** — genug Spielraum für ein Training
oder ein Treffen, aber nicht für beides plus Überstunden.

### Schwellen

| Schwelle | Wert |
|---|---|
| „niedrig" (Warnung) | ≤ 35 |
| „kritisch" | ≤ 20 |
| Stress hoch | ≥ 65 |
| Stress kritisch | ≥ 80 |

### Wechselwirkungen (pro Stunde, skaliert mit der Unterschreitung)

| Auslöser | Wirkung |
|---|---|
| Sättigung < 25 | Stimmung −2.2 |
| Sättigung < 10 | Gesundheit −0.9 |
| Hygiene < 25 | Stimmung −1.4 |
| Hygiene < 15 | Gesundheit −0.4 |
| Energie < 20 | Stimmung −1.6, Stress +1.4 |
| Soziales < 25 | Stimmung −1.5 |
| Gesundheit < 40 | Energie −1.2 |
| Stress > 65 | Gesundheit −0.55 (bis −0.77) |

### Langzeitwerte

- **Fitness**: Start 45, −0.55/Tag, steigt durch Training (+0.6 … +3.6 je
  Einheit, × Ausrüstungsbonus). Obergrenze sinkt mit dem Alter.
- **Ernährung**: Start 60, −1.1/Tag; jede Mahlzeit verschiebt den Wert
  (Salat +5.4, Gemüsekiste gekocht +8.4, Fast Food −6.5).
- **Gesundheit**: driftet in Richtung `(Fitness × 0.45 + Ernährung × 0.55)`.
  Bei gutem Lebensstil ≈ +4/Tag, bei schlechtem deutlich negativ.

### Zusammenbruch

Energie 0 ⇒ −6 Gesundheit, 7 Stunden Zwangsschlaf, Benachrichtigung.
Das ist die einzige „Strafe", die dem Spieler Zeit nimmt.

---

## 4. Alterung

| Ab Alter | Energiefaktor | Gesundheit/Jahr | Fitnessgrenze |
|---|---|---|---|
| 18 | 1.00 | 0.0 | 100 |
| 30 | 0.97 | −0.4 | 98 |
| 40 | 0.93 | −0.9 | 94 |
| 50 | 0.88 | −1.6 | 88 |
| 60 | 0.80 | −2.4 | 80 |
| 70 | 0.70 | −3.4 | 70 |
| 80 | 0.58 | −4.8 | 60 |

Höchstalter: 90 Jahre. Gesundheit 0 beendet das Leben ebenfalls.

---

## 5. Skills

XP bis zum nächsten Level: `round(100 × 1.45^(level−1))`.

| Level | XP-Bedarf | Kumuliert |
|---|---|---|
| 1 → 2 | 100 | 100 |
| 2 → 3 | 145 | 245 |
| 3 → 4 | 210 | 455 |
| 4 → 5 | 305 | 760 |
| 5 → 6 | 442 | 1 202 |
| 6 → 7 | 641 | 1 843 |
| 7 → 8 | 930 | 2 773 |
| 8 → 9 | 1 348 | 4 121 |
| 9 → 10 | 1 955 | 6 076 |

XP-Quellen: Bibliothek 46 (2 h), Online lernen 40 (1.5 h), Kreativ 34 (1.25 h),
Kochen üben 30 (1 h), Fitnessstudio 42 (1.5 h), Arbeit 7 pro Stunde je
trainiertem Skill. Modifikatoren: Stimmung ×0.6 … ×1.25, Lernitems bis +47 %.

Level 5 in einem Skill ist damit in etwa 2–3 Spielwochen fokussierten Lernens
erreichbar — Level 10 ist ein Langzeitziel.

---

## 6. Berufe

| Beruf | €/Std. | Std./Woche | ≈ €/Monat | Voraussetzungen | Stress |
|---|---|---|---|---|---|
| Fahrradkurier:in | 12.20 | 25 | 1 325 | — | 0.85 |
| Kassierer:in | 12.80 | 30 | 1 669 | — | 1.00 |
| Lagerarbeiter:in | 13.40 | 32 | 1 863 | Fitness 1 | 1.10 |
| Verkäufer:in | 13.10 | 35 | 1 991 | Sozial 2 | 0.95 |
| Büroangestellte:r | 15.90 | 40 | 2 762 | Bildung 3, 15 Schichten | 1.00 |
| Grafikdesigner:in | 18.20 | 35 | 2 767 | Kreativität 4, Technik 2, 20 Schichten | 1.05 |
| Krankenpfleger:in | 19.40 | 40 | 3 371 | Bildung 4, Sozial 3, 25 Schichten | 1.45 |
| Softwareentwickler:in | 23.50 | 40 | 4 083 | Technik 5, Bildung 3, 30 Schichten | 1.20 |

**Qualifizierte Berufe (v0.2.0)** — jeder verlangt einen formalen Abschluss,
beginnt mit einem Bewerbungsgespräch und einer Probezeit:

| Beruf | €/Std. | Std./Woche | ≈ €/Monat | Abschluss | Weitere Voraussetzungen | Stress | Probezeit |
|---|---|---|---|---|---|---|---|
| Pflegehilfskraft | 15.20 | 35 | 2 311 | Erste-Hilfe-Schein | — | 1.35 | 8 Schichten |
| Kundenberater:in | 19.20 | 40 | 3 337 | Fachzertifikat Kundenberatung | Sozial 4, 20 Schichten | 1.10 | 8 Schichten |
| Buchhalter:in | 20.40 | 40 | 3 546 | Kaufmännische Fachkraft | Bildung 4, 20 Schichten | 0.95 | 8 Schichten |
| Pflegefachassistent:in | 21.50 | 40 | 3 737 | Pflegefachassistenz | Sozial 4, 40 Schichten | 1.40 | 10 Schichten |
| IT-Systemadministrator:in | 22.60 | 40 | 3 928 | IT-Fachkraft Systeme | Technik 5, 20 Schichten | 1.15 | 10 Schichten |
| UX Designer:in | 24.10 | 35 | 3 664 | Diplom Mediengestaltung | Kreativität 5, Technik 3, 20 Schichten | 1.05 | 8 Schichten |
| Data Analyst:in | 27.50 | 40 | 4 779 | B.Sc. Wirtschaftsinformatik | Technik 4, Bildung 5, 40 Schichten | 1.15 | 10 Schichten |
| Abteilungsleitung | 34.00 | 45 | 6 649 | M.A. Management & Führung | Bildung 6, Sozial 5, 90 Schichten, ab 21 | 1.50 | 12 Schichten |

Löhne sind **netto**; Steuern und Sozialabgaben werden bewusst nicht simuliert.

### Arbeitszeitmodelle (v0.2.0)

| Größe | Vollzeit | Teilzeit |
|---|---|---|
| Schichtlänge | wie im Beruf definiert | `max(3; round(Stunden × 0,6))` |
| Wochenlohn | 100 % | ≈ 60 % (über die Stunden) |
| Stressfaktor | ×1.00 | ×0.78 |
| Beförderungsfortschritt je Schicht | 1.0 | 0.6 |
| Lernertrag beim Studieren | ×0.78 | ×1.00 |
| Zusätzlicher Lernstress | ×1.45 | ×1.00 |

Ohne Job: Lernertrag ×1.15, Lernstress ×0.85. Der Modellwechsel hat eine
Sperrfrist von 14 Tagen; nicht jeder Arbeitgeber bietet Teilzeit an
(Lagerlogistik und Abteilungsleitung nur Vollzeit).

Beispiel Kassierer:in: Vollzeit 30 Std./Woche = 384 €, Teilzeit 20 Std./Woche
= 256 €. Der Verlust von 128 € pro Woche ist der Preis für ~10 zusätzliche
freie Stunden und den vollen Lernertrag.

### Probezeit (v0.2.0)

Jeder qualifizierte Beruf startet mit einer Probezeit. Nach der geforderten
Schichtzahl wird geprüft:

- **bestanden**: Leistung ≥ Zielwert **und** Zuverlässigkeit ≥ Zielwert **und**
  höchstens die erlaubten versäumten Schichten
- **verlängert** (einmalig, +5 Schichten): beide Werte höchstens 12 Punkte
  unter dem Ziel, Anwesenheit in Ordnung
- **nicht bestanden**: alles andere, oder mehr versäumte Schichten als erlaubt
  ⇒ das Arbeitsverhältnis endet sofort

Während der Probezeit gibt es keine Beförderung.

### Arbeitszeugnisse (v0.2.0)

Ab 8 Schichten beim selben Arbeitgeber. Wert = Leistung × 0,6 +
Zuverlässigkeit × 0,4; nach einer Kündigung durch den Arbeitgeber auf 45
gedeckelt.

| Wert | Note | Bezeichnung |
|---|---|---|
| ≥ 88 | 1 | Sehr gut |
| ≥ 72 | 2 | Gut |
| ≥ 55 | 3 | Befriedigend |
| ≥ 38 | 4 | Ausreichend |
| < 38 | 5 | Mangelhaft |

Das **beste** Zeugnis erhöht jede Bewerbungschance um bis zu 12 Punkte
(linear zwischen Wert 40 und 95) und geht mit bis zu 12 Punkten in den
Gesprächswert ein.

### Auszahlung

**Wöchentlich, montags 08:00** für die Vorwoche. Grund: Bei monatlicher
Auszahlung wäre die erste Spielstunde ohne jede Rückmeldung (siehe
`DECISIONS.md` D-004).

### Bewerbungschance

```
qualifikation = keine Anforderung ? 1.0 : clamp(0.5 + Ø(Level/Anforderung) × 0.25, 0, 1)
chance = qualifikation × 0.75
       + Sozial-Bonus (0 … 0.18)
       + Erfahrung (0 … 0.16 bei 120 Schichten)
       + Stimmung (−0.06 … +0.06)
       + Items (Business-Outfit +0.09)
       + Empfehlung (+0.12 durch Ereignis)
       + bestes Arbeitszeugnis (0 … 0.12)      // v0.2.0
       − Schwierigkeit × 0.45
chance = clamp(chance, 0.05, 0.94)
```

Richtwerte für einen Startcharakter: Kurier ≈ 59 %, Kassierer ≈ 55 %,
Lagerarbeiter ≈ 36 %. Für exakt qualifizierte Bewerber: Krankenpflege ≈ 29 %,
Entwicklung ≈ 20 % — mit Business-Outfit und höheren Skills deutlich mehr.

Bewerbungssperre pro Stelle: 3 Tage. Antwort am Folgetag.

### Leistung, Zuverlässigkeit, Beförderung

- **Schichtwertung** = Energie ×0.34 + (100−Stress) ×0.22 + Gesundheit ×0.12 +
  Skillpassung ×0.32. Die Leistung nähert sich der Wertung mit Faktor 0.28.
- **Zuverlässigkeit**: Start 75, +2.2 pro Schicht, −12 pro versäumter Schicht.
- **Abmahnung** unter 45 Zuverlässigkeit, **Kündigung** nach 3 Abmahnungen bei
  Zuverlässigkeit < 22 oder Leistung < 20.
- **Beförderung**: 22 Schichten auf dem Level **und** Leistung ≥ 68 ⇒ +16 %
  Stundenlohn, maximal 4 Beförderungen (Level 5).

Überstunden: 3 Stunden, 125 % Lohn, 150 % Stress, 20-Stunden-Sperre.

### Bewerbungsgespräch (v0.2.0)

Bei qualifizierten Berufen ersetzt ein Gespräch den reinen Würfelwurf. Der
Gesprächswert startet bei 20 Punkten und wächst um:

| Komponente | Maximum |
|---|---|
| Geforderter Abschluss vorhanden | 16 |
| Relevante Fähigkeiten (Ø Level/Anforderung, max. Faktor 1,25) | 18 |
| Berufserfahrung (0 … 150 Schichten) | 12 |
| Bestes Arbeitszeugnis (Wert 30 … 95) | 12 |
| Zuverlässigkeit | 8 |
| Stimmung | 6 |
| Gelassenheit (100 − Stress) | 6 |

Dazu kommen zwei Antworten mit −9 bis +16 Punkten. Die Zusagechance ist
`clamp(Gesprächswert / 100; 0,05; 0,95)`. Ein exakt qualifizierter Bewerber ohne
Berufserfahrung landet bei ~68 Punkten Grundwert; gute Antworten bringen ihn auf
~85–95, schlechte auf ~55. **Ein Abschluss garantiert also keine Zusage.**
Das Gespräch selbst kostet 90 Minuten.

---

## 6a. Bildung (v0.2.0)

| Angebot | Typ | Kosten | Zahlung | Einheiten | je Einheit | Mindestdauer | Abschluss | Öffnet |
|---|---|---|---|---|---|---|---|---|
| Erste-Hilfe-Schein | Abendkurs | 90 € | komplett | 2 | 2 Std. | 0 Tage | Erste-Hilfe-Schein | Pflegehilfskraft |
| Fachzertifikat Kundenberatung | Zertifikat | 420 € | 70 €/Modul | 6 | 2,5 Std. | 10 Tage | Fachzertifikat Kundenberatung | Kundenberater:in |
| Kaufmännische Weiterbildung | Weiterbildung | 980 € | 4 × 245 €/Monat | 12 | 3 Std. | 45 Tage | Kaufmännische Fachkraft | Buchhalter:in |
| Technische Weiterbildung IT-Systeme | Weiterbildung | 1 250 € | 3 × 416,67 €/Monat | 14 | 3 Std. | 55 Tage | IT-Fachkraft Systeme | IT-Systemadministration |
| Pflegefachassistenz-Ausbildung | Ausbildung | 640 € | 40 €/Modul | 16 | 3,5 Std. | 60 Tage | Pflegefachassistenz | Pflegefachassistent:in |
| Diplom Mediengestaltung | Weiterbildung | 1 450 € | 3 × 483,33 €/Monat | 15 | 3 Std. | 60 Tage | Diplom Mediengestaltung | UX Designer:in |
| Fernstudium B.Sc. Wirtschaftsinformatik | Fernstudium | 4 800 € | 6 × 800 €/Monat | 30 | 3 Std. | 180 Tage | B.Sc. Wirtschaftsinformatik | Data Analyst:in |
| M.A. Management & Führung | Hochschulabschluss | 7 200 € | 8 × 900 €/Monat | 36 | 3,5 Std. | 240 Tage | M.A. Management & Führung | Abteilungsleitung |

**Voraussetzungen**

| Angebot | Skills | Abschluss | Erfahrung | Alter |
|---|---|---|---|---|
| Erste-Hilfe-Schein | — | — | — | 18 |
| Fachzertifikat Kundenberatung | Sozial 2 | — | — | 18 |
| Kaufmännische Weiterbildung | Bildung 2 | — | 10 Schichten | 18 |
| Technische Weiterbildung IT-Systeme | Technik 3 | — | 10 Schichten | 18 |
| Pflegefachassistenz-Ausbildung | Sozial 2, Bildung 2 | Erste-Hilfe-Schein | — | 18 |
| Diplom Mediengestaltung | Kreativität 3 | — | — | 18 |
| Fernstudium B.Sc. | Bildung 3, Technik 2 | — | 20 Schichten | 18 |
| M.A. Management & Führung | Bildung 5, Sozial 4 | B.Sc. Wirtschaftsinformatik | 60 Schichten | 21 |

### Absicht hinter den Zahlen

- **Der Einstieg ist bezahlbar.** 90 € entsprechen knapp drei Arbeitsstunden als
  Kurier:in. Nach zwei Abenden steht der erste Abschluss — und mit ihm ein Job,
  der pro Woche rund 220 € mehr bringt als die Kasse. Das ist die Lernkurve, die
  das ganze System trägt.
- **Bildung ist nie geschenkt.** Jede Einheit kostet 2–3,5 Stunden Spielzeit,
  13–21 Energie und Stress. Ein Studium bindet über Monate Zeit *und* Geld.
- **Der Zeitrahmen bleibt spürbar, aber nicht zermürbend.** Die Mindestdauer
  reicht von 0 Tagen (Abendkurs) bis 240 Tagen (Master). Zwischen zwei Einheiten
  liegen 0 bis 12 Stunden Abklingzeit, damit ein Kurs nicht an einem Tag
  „durchgeklickt" werden kann.
- **Ein Einstiegsjob finanziert den ersten Kurs.** Eine Woche als Kassierer:in
  (384 €) deckt den Abendkurs viermal.
- **Skills ersetzen keinen Abschluss.** Technik 10 öffnet keine einzige Stelle,
  die eine IT-Fachkraft-Urkunde verlangt.
- **Ein Abschluss garantiert keine Stelle.** Die Zusage entscheidet das
  Bewerbungsgespräch.

### Prüfungen

Punkte (max. 100): Kursfortschritt 40, relevante Fähigkeiten 26, Stimmung 10,
Energie 10, Gelassenheit 10, Prüfungserfahrung 4 (4 je vorherigem Versuch).

```
chance = clamp(punkte / 100 − schwierigkeit × 0,6; 0,04; 0,96)
```

Ab **94 Punkten** ist das Bestehen sicher, bis **22 Punkte** das Nichtbestehen —
dazwischen entscheidet der gespeicherte RNG. Damit ist jedes Ergebnis
nachvollziehbar, und die Oberfläche zeigt alle sechs Komponenten einzeln an.

Schwierigkeit: Abendkurs 0,06 · Zertifikat 0,24 · Weiterbildungen 0,30–0,34 ·
Ausbildung 0,32 · Fernstudium 0,38 · Master 0,42.

Wiederholung: Gebühr 8 % der Gesamtkosten, Sperrfrist 0–10 Tage je Angebot.
Abbruch: 15 % der bezahlten Gebühren zurück, 7 Tage Sperrfrist.

Prüfungsgebühren werden erst fällig, wenn alle Studiengebühren beglichen sind —
bei Ratenzahlung kann der Restbetrag jederzeit vorzeitig überwiesen werden.

### Bedürfniskosten je Lerneinheit

| Angebot | Energie | Stress | Stimmung | Sättigung |
|---|---|---|---|---|
| Erste-Hilfe-Schein | −13 | +4 | −1 | −6 |
| Fachzertifikat Kundenberatung | −15 | +6 | −2 | −7 |
| Kaufmännische Weiterbildung | −18 | +8 | −3 | −8 |
| Technische Weiterbildung IT | −19 | +9 | −3 | −8 |
| Pflegefachassistenz | −21 | +10 | −2 | −10 |
| Diplom Mediengestaltung | −16 | +7 | +2 | −7 |
| Fernstudium B.Sc. | −18 | +10 | −4 | −8 |
| M.A. Management | −20 | +12 | −4 | −9 |

Der Stresswert wird zusätzlich mit dem Arbeitszeitfaktor multipliziert
(Vollzeit ×1,45). Mindestens 15 Energie sind zum Lernen nötig, 22 für eine
Prüfung.

---

## 7. Lebenshaltungskosten

### Wohnen (monatlich, am 1. fällig)

| Wohnung | Miete | Nebenkosten | Gesamt | m² | Komfort | Nachweis |
|---|---|---|---|---|---|---|
| WG-Zimmer Lindenhof | 340 | 80 | **420** | 14 | 32 | — |
| Mikroapartment Hafenkante | 470 | 105 | **575** | 21 | 48 | 240 €/Woche |
| Altbaustudio Rosental | 640 | 135 | **775** | 36 | 62 | 380 €/Woche |
| Stadtwohnung Parkallee | 880 | 175 | **1 055** | 62 | 76 | 540 €/Woche |
| Dachloft Skyline 12 | 1 390 | 245 | **1 635** | 88 | 93 | 820 €/Woche |

Einzug: Kaution = 2 Monatsmieten + erste Monatsmiete, abzüglich 70 % der alten
Kaution. Komfort steuert die Schlafqualität (×0.72 … ×1.22) und einen täglichen
Stimmungsbonus (bis +2.4).

### Ernährung

| Produkt | Preis | Sättigung | Ernährung |
|---|---|---|---|
| Apfel | 0.90 | +11 | +3.6 |
| Naturjoghurt | 1.20 | +10 | +2.8 |
| Energieriegel | 1.60 | +9 (+7 Energie) | −0.8 |
| Belegtes Sandwich | 3.60 | +26 | +1.0 |
| Gemischter Salat | 4.20 | +24 | +5.4 |
| Fertiggericht | 3.10 | +32 | −2.4 |
| Tiefkühlpizza | 3.50 | +38 | −3.2 |
| Burger-Menü | 8.90 | +46 | −6.5 |
| Sushi-Box | 11.50 | +34 | +6.2 |
| Nudeln & Sauce (Zutat) | 2.60 | +40 gekocht | +2.6 |
| Hähnchen & Reis (Zutat) | 5.20 | +44 gekocht | +5.8 |
| Gemüsekiste (Zutat) | 6.40 | +38 gekocht | +8.4 |

Kochen multipliziert das Ergebnis mit `1 + (Kochen-Level − 1) × 0.06 +
Kochbuch-Bonus`. Selbst kochen ist damit **günstiger und gesünder**,
kostet aber 45 Minuten.

Tagesbudget: sparsam gekocht ≈ 6–8 €, bequem ≈ 12–16 €, Lieferservice/Fast Food
≈ 20–30 €.

### Sonstige laufende Kosten

Fahrt in die Stadt 3.60 € hin und zurück (mit Stadtrad −50 %),
Fitnessstudio-Tageskarte 9.50 €, Café-Besuch 6.50 €, Treffen mit Freunden
11.00 €, Lieferservice 13.50 €.

### Finanzen

Dispolimit −1 500 €, Zinsen 0.06 %/Tag auf den negativen Saldo,
Mahngebühr 25 € bei ungedeckter Miete. Startkapital wählbar 250–2 500 €
(Standard 850 €, Herkunft ändert es um −150 … +600 €).

---

## 8. Soziales

| Wert | Konstante |
|---|---|
| Abkühlung | 0.85/Tag nach 2 Tagen ohne Kontakt |
| Grundgewinn je Treffen | `(6 + Sozial-Level × 0.9) × Gewichtung` |
| Modifikatoren | Stimmung ×0.7–1.25, Hygiene ×0.6–1.1, geteiltes Interesse ×1.3, Brettspiele ×1.2, NPC-Wärme ×0.8–1.2 |
| Abnehmender Ertrag | ×1.15 bei Wert 0 → ×0.45 bei Wert 100 |
| Neue Bekanntschaft | 62 % + bis zu 30 % durch Sozial-Level; **die allererste Bekanntschaft gelingt garantiert** |

Stufen: 0 Bekanntschaft · 25 Lockerer Kontakt · 50 Freund:in ·
72 Gute:r Freund:in · 90 Beste:r Freund:in.

---

## 9. Ereignisse

- Wurf einmal pro Tag, Auslösewahrscheinlichkeit **55 %**.
- Mindestens 1 Tag Abstand zwischen zwei Ereignissen.
- Jedes Ereignis hat eine eigene Sperrfrist (20–120 Tage).
- Auswahl gewichtet (`weight` 5–10) über alle Ereignisse, deren `conditions`
  erfüllt sind.

Finanzielle Spannweite: −260 € (Nebenkostennachzahlung) bis +430 €
(Steuererstattung) bzw. ein halbes Wochengehalt als Bonus.

---

## 10. Lebensziele

| Ziel | Stufe | Zielwert |
|---|---|---|
| Erster Job | 1 | 1 Anstellung |
| Eigene vier Wände | 1 | 1 Umzug |
| Notgroschen | 1 | 2 500 € |
| Spezialist:in | 2 | Skill-Level 5 |
| Allrounder | 2 | 3 Skills auf Level 3 |
| Aufstieg | 2 | 1 Beförderung |
| Fester Freundeskreis | 2 | 3 Freundschaften |
| Rundum gesund | 2 | Gesundheit & Fitness ≥ 80 |
| Gut vernetzt | 2 | 6 Bekanntschaften |
| Erster Abschluss | 1 | 1 Abschluss |
| Lebenslanges Lernen | 2 | 50 Lerneinheiten |
| Qualifizierter Beruf | 3 | 1 bestandene Probezeit |
| Akademischer Grad | 4 | 1 Qualifikation ab Stufe 4 |
| Vermögen aufbauen | 3 | 10 000 € |
| 100 Schichten | 3 | 100 Schichten |
| Gutverdiener:in | 3 | 700 €/Woche |
| 100 Trainingseinheiten | 3 | 100 Einheiten |
| Angekommen | 4 | Wohnkomfort ≥ 90 |

Jedes erreichte Ziel gibt +6 … +16 Stimmung.

---

## 11. Erwartete Fortschrittskurve

| Zeitraum | Erwarteter Stand |
|---|---|
| Tag 1–3 | Bedürfnisse im Griff, Bewerbungen laufen |
| Woche 1 | Erster Job, erster Wochenlohn, erste Skill-Level |
| Woche 1–2 | Abendkurs belegt und bestanden, Pflegehilfskraft erreichbar |
| Woche 2–4 | Erste Miete gezahlt, 1–2 Bekanntschaften, Skill 3, Probezeit bestanden |
| Monat 2–3 | Umzug ins Mikroapartment oder Studio, Beförderung, ~2 000 €, Zertifikat oder Weiterbildung begonnen |
| Monat 4–8 | Qualifizierter Beruf mit Abschluss, Freundeskreis, Notgroschen, erstes Arbeitszeugnis |
| Monat 8–18 | Fernstudium berufsbegleitend (idealerweise in Teilzeit), Data Analytics in Sicht |
| Jahr 1–2 | Stadtwohnung, Skill-Level 5+, 10 000 € Vermögen |
| Jahr 2–4 | Master, Abteilungsleitung, Dachloft |

---

## 12. Vorgehen bei Balancing-Änderungen

1. Wert **ausschließlich** in `src/config/balance.js` oder `src/data/` ändern.
2. `npm test` — mehrere Tests prüfen implizit die Spielbarkeit, insbesondere
   „überlebt eine realistisch gespielte Woche".
3. Diese Datei aktualisieren (Tabelle **und** Begründung).
4. Eintrag in `CHANGELOG.md` unter „Changed".
