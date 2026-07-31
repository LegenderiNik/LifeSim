# Art Direction — Life Simulator

Verbindliche Gestaltungsvorgaben. Jedes neue Asset und jede neue UI-Komponente
muss diesem Dokument folgen. Abweichungen sind nur zulässig, wenn dieses
Dokument im selben Arbeitspaket mit geändert wird.

---

## 1. Art Direction

**Modern Flat / Semi-Flat Illustration** in einem dunklen, ruhigen
Dashboard-Umfeld.

Leitgedanke: Das Spiel soll wirken wie ein **hochwertiges Werkzeug**, nicht wie
ein Mobile-Game. Die Oberfläche tritt zurück, die Zahlen und Entscheidungen
stehen im Vordergrund. Illustrationen sind stilisiert, aber erwachsen:
klare Formen, wenige Farben pro Motiv, sanfte Tiefe durch zwei bis drei
Helligkeitsstufen statt durch Verläufe oder Schlagschatten.

**Verwendet wird:**
- klare geometrische Formen mit weichen Rundungen
- flächige Farben mit einer Schattenfläche zur Tiefenwirkung
- dezente Akzentfarben, sparsam eingesetzt
- konsistente Linienstärken
- viel negativer Raum

**Nicht verwendet wird:**
- Pixel Art
- Cartoon-Kinderstil, Anime, übertriebene Comicdarstellung
- Fantasy-UI, Skeuomorphismus, Glasoptik, Neon-Overkill
- generische Mobile-Game-Optik
- Emojis, Unicode-Symbole oder Buchstaben als Grafikersatz
- Verläufe innerhalb von Icons

---

## 2. Farbpalette

Alle Werte sind als CSS-Variablen in `src/styles/tokens.css` definiert. In
Komponenten-CSS wird **niemals** ein Hex-Wert geschrieben.

### Hintergrund & Oberflächen

| Token | HEX | Einsatzzweck |
|---|---|---|
| `--bg-base` | `#0B0F14` | Seitenhintergrund (mit dezenten Radial-Gradients) |
| `--bg-surface` | `#111823` | Sidebar, Topbar |
| `--bg-panel` | `#151E2B` | Karten-Oberkante, Modals, Startpanel |
| `--bg-card` | `#1A2431` | Karten, Listeneinträge |
| `--bg-elevated` | `#202C3C` | Hervorgehobene Elemente, sekundäre Buttons |
| `--bg-hover` | `#243244` | Hover-Zustand |
| `--bg-inset` | `#0E151E` | Eingelassene Flächen: Tracks, Inputs, Icon-Kacheln |

### Rahmen

| Token | HEX | Einsatzzweck |
|---|---|---|
| `--border` | `#24303F` | Standardrahmen |
| `--border-strong` | `#334458` | Betonte Rahmen, Modals, Scrollbars |
| `--border-subtle` | `#1B2534` | Trennlinien innerhalb von Karten |

### Marke & Akzente

| Token | HEX | Einsatzzweck |
|---|---|---|
| `--primary` | `#4C8DFF` | Primäraktion, aktive Navigation, Fokus |
| `--primary-strong` | `#6FA5FF` | Hover auf Primär, Icon-Highlights |
| `--secondary` | `#2FD3C2` | Zweitakzent: Arbeitgeber, Debug, Teal-Motive |
| `--accent` | `#A78BFA` | Fortschritt, Lebensziele, Skills |

### Status

| Token | HEX | Einsatzzweck |
|---|---|---|
| `--success` | `#34D399` | Positiv, Einnahmen, erfüllte Bedingung |
| `--warning` | `#FBBF24` | Warnung, gesperrte Aktion, niedriger Wert |
| `--danger` | `#F87171` | Kritisch, Schulden, Kündigung |
| `--info` | `#60A5FA` | Neutrale Hervorhebung |

Jede Statusfarbe hat eine `-soft`-Variante (14 % Alpha) für Flächen.

### Text

| Token | HEX | Einsatzzweck |
|---|---|---|
| `--text-primary` | `#E9EFF8` | Fließtext, Werte, Überschriften |
| `--text-secondary` | `#9AA9BF` | Beschreibungen, Labels |
| `--text-muted` | `#6B7C93` | Metadaten, Hinweise, deaktiviert |
| `--text-inverse` | `#0B0F14` | Text auf gefüllten Buttons |

### Bedürfnisfarben

Jedes Bedürfnis hat eine feste Identitätsfarbe (Icon **und** Balken):

| Bedürfnis | Token | HEX |
|---|---|---|
| Sättigung | `--need-hunger` | `#F59E0B` |
| Energie | `--need-energy` | `#38BDF8` |
| Hygiene | `--need-hygiene` | `#2FD3C2` |
| Stimmung | `--need-mood` | `#A78BFA` |
| Gesundheit | `--need-health` | `#34D399` |
| Stress | `--need-stress` | `#F87171` |
| Soziales | `--need-social` | `#F472B6` |

### Illustrationsfarben

Illustrationen verwenden gedämpfte Varianten derselben Palette plus wenige
Materialtöne: Holz `#B98A50` / `#8A6A44`, Metall `#5A667A` / `#3A4557`,
Textil `#3E5C86` / `#2E7D74`, Pflanzen `#6DA85F` / `#4E8348`,
Warmlicht `#E8C877` / `#FBBF24`.

**Kontrast:** Fließtext auf Kartenflächen erreicht mindestens 4.5:1,
sekundärer Text mindestens 4.0:1.

---

## 3. Typography

**Font Stack** (System-Fonts, keine Webfonts, keine Netzwerkanfrage):

```css
--font-sans: "Segoe UI", "Inter", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif;
--font-mono: "Cascadia Mono", "SF Mono", "Consolas", "Roboto Mono", ui-monospace, monospace;
```

| Rolle | Token | Größe | Gewicht | Bemerkung |
|---|---|---|---|---|
| Screen-Titel (H1) | `--text-2xl` | 1.75 rem | 680 | `letter-spacing: -0.015em` |
| Karten-/Modaltitel (H2) | `--text-lg` | 1.125 rem | 680 | |
| Abschnittstitel (H3) | `--text-md` | 1 rem | 550 | |
| Fließtext | `--text-base` | 0.9375 rem | 400 | `line-height: 1.5` |
| Sekundärtext | `--text-sm` | 0.8125 rem | 400 | `--text-secondary` |
| Labels/Metadaten | `--text-xs` | 0.6875 rem | 400 | oft `uppercase`, `letter-spacing: 0.06–0.08em` |
| Große Kennzahlen | `--text-xl` | 1.375 rem | 680 | |

**Zahlen** stehen immer mit `font-variant-numeric: tabular-nums`, damit Werte in
Listen und Tabellen nicht springen. Uhrzeit, Versionsnummern und Debug-Werte
verwenden `--font-mono`.

**UI-Hierarchie:** Screen-Titel → Kartentitel → Abschnittstitel → Fließtext →
Metadaten. Innerhalb einer Karte gibt es nie mehr als drei Ebenen.

---

## 4. Icon System

| Eigenschaft | Vorgabe |
|---|---|
| **ViewBox** | `0 0 24 24` |
| **Renderweise** | Inline-SVG über die `AssetRegistry` |
| **Farbe** | `stroke="currentColor"` — Icons erben die Textfarbe |
| **Linienstärke** | `1.6` (Standard), `1.8`–`2.4` nur für sehr kurze Striche/Punkte |
| **Linienenden** | `stroke-linecap="round"`, `stroke-linejoin="round"` |
| **Füllung** | Grundsätzlich `fill="none"` |
| **Akzentfläche** | optional eine Fläche mit `fill="currentColor" opacity=".12"–".16"` und `stroke="none"` für Tiefe |
| **Rundungen** | Rechtecke mit `rx` 2–2.6 |
| **Detailgrad** | maximal 5 Pfade; alles muss bei 16 px lesbar bleiben |
| **Sicherheitsrand** | mindestens 2 Einheiten Abstand zum ViewBox-Rand |
| **Verboten** | Text im Icon, Verläufe, Filter, `<image>`, externe Referenzen |

Standardgrößen: 13–14 px (Effekt-Chips), 16 px (kleine Buttons), 18 px
(Listen, Zeilen), 20 px (Navigation, Kartentitel), 22–24 px (Modal-Titel),
30–44 px (Karten-Icon-Kacheln).

---

## 5. Illustration System

Größere Motive (Wohnungen, Produkte, Berufe, Logos) folgen eigenen Regeln:

| Kategorie | ViewBox | Charakteristik |
|---|---|---|
| Wohnungen | `0 0 320 200` | Frontale Innenraum-Szene, durchlaufende Bodenkante, ein Fenster als Lichtquelle, 8–20 Formen |
| Items/Foods | `0 0 48 48` | Einzelobjekt, zentriert, zwei Töne (Fläche + Schattenfläche), keine Outline |
| Berufe | `0 0 48 48` | Kreisförmiges Badge `#1F2A3A` + berufstypisches Motiv |
| Bildungsangebote | `0 0 48 48` | Kreisförmiges Badge `#1F2A3A` + Motiv des Fachgebiets, gleiche Bauweise wie Berufe |
| Marken/Logos | `0 0 48 48` | Abgerundetes Quadrat (`rx 12`) in gedämpfter Markenfarbe + geometrisches Zeichen |
| Avatare | `0 0 120 120` | Kreisausschnitt, Brustbild, siehe Abschnitt 6 |

Regeln für alle Illustrationen:

- **Flächig, nicht linear** — Illustrationen verwenden Füllungen statt Konturen.
- Höchstens **zwei Helligkeitsstufen** pro Materialfläche.
- Verläufe ausschließlich für Himmel, Wandflächen und Hintergrundstimmung.
- Keine Perspektivkonstruktion — frontal oder leicht schematisch.
- Keine Menschen in Umgebungsillustrationen (Menschen entstehen nur über die
  `AvatarFactory`).

---

## 6. Character Design

Charaktere sind **modular** aus projekteigenen SVG-Bausteinen zusammengesetzt
(`src/assets/characters/AvatarFactory.js`). Ein Avatar besteht aus:

1. Hintergrundscheibe (8 Farbvarianten) mit weichem Lichtkreis
2. Haar-Rückseite (bei langen Frisuren)
3. Kleidung inkl. Schulterpartie (5 Schnitte × 8 Farben)
4. Hals mit Schattenfläche
5. Kopf (Ellipse) + seitliche Schattenfläche + Ohren
6. Haar-Vorderseite (8 Frisuren × 7 Farben)
7. Augenbrauen, Augen (3 Farben) mit Lichtpunkt, Nase, Mund, Wangen
8. Gesichtsbehaarung (4 Varianten)
9. Accessoire (Brille, Ohrringe, Mütze)

Ergebnis: 8 × 7 × 5 × 5 × 8 × 4 × 3 × 8 Kombinationen — jede NPC-Darstellung ist
eindeutig und wird aus `src/data/npcs.js` deterministisch erzeugt.

Vorgaben:
- Kopfmittelpunkt `(60, 54)`, Radien `rx 25` / `ry 29`.
- Hautton, Haarfarbe und Kleidung besitzen je einen Grund- und einen
  Schattenton, die **nie** frei gewählt, sondern aus den Paletten in
  `appearance.js` bezogen werden.
- Keine Animation (Stand v0.2.0). Wichtiger sind Sauberkeit, Unterscheidbarkeit und
  Wiedererkennbarkeit.
- Eine ungültige oder unvollständige Beschreibung wird von
  `normaliseAppearance()` repariert — ein Avatar darf nie „kaputt" rendern.

---

## 7. UI Design

**Prinzipien**

1. **Information vor Dekoration.** Jedes Pixel dient einer Aussage.
2. **Eine Karte, ein Thema.** Karten haben Titel, optionalen Untertitel und
   optionale Aktionen — nie zwei Themen in einer Karte.
3. **Zahlen sind das Interface.** Kennzahlen groß, tabellarisch, mit Einheit.
4. **Ursache sichtbar machen.** Gesperrte Aktionen zeigen immer den Grund
   (`title` und sichtbarer Text), nie nur ein deaktiviertes Element.
5. **Zurückhaltende Bewegung.** Animationen nur für: Toast-Ein-/Ausblenden,
   Modal-Öffnen, Screen-Wechsel, Balkenveränderungen. Alles unter 220 ms.
   Abschaltbar über Einstellungen und `prefers-reduced-motion`.

**Raster & Abstände**: 4-px-Basisraster (`--space-1` … `--space-9` = 4 … 48 px).
Karteninnenabstand 20 px, Abstand zwischen Karten 20 px, Screen-Padding 24 px.

**Radien**: 4 / 6 / 10 / 14 / 20 px, Pills `999px`. Karten `--radius-lg` (14),
Modals und Hero `--radius-xl` (20), Buttons und Inputs `--radius-md` (10).

**Schatten**: sehr sparsam. `--shadow-sm` auf Karten, `--shadow-md` auf Toasts,
`--shadow-lg` auf Modals und Startpanel. Kein Schatten innerhalb von Karten.

**Layout**: Sidebar 244 px (ab 1120 px auf 76 px reduziert), Topbar 68 px,
Inhaltsbereich maximal 1520 px zentriert.

---

## 8. Asset Structure

```
src/assets/
├── AssetRegistry.js          Zentrale Registry (import.meta.glob, Aliase)
├── characters/
│   ├── appearance.js         Paletten, Optionen, Normalisierung
│   └── AvatarFactory.js      SVG-Komposition
├── icons/
│   ├── nav/                  13 Navigationsicons
│   ├── needs/                7 Bedürfnisicons
│   ├── ui/                   26 allgemeine UI-Icons
│   ├── skills/               6 Skill-Icons
│   ├── categories/           12 Kategorie-Icons
│   ├── actions/              28 Aktionsicons
│   ├── events/               18 Ereignisicons
│   ├── education/            9 Bildungsicons (Typ, Prüfung, Zertifikat, Einheit)
│   └── backgrounds/          6 Herkunfts-Icons
├── items/                    24 Gegenstände
├── foods/                    12 Lebensmittel
├── jobs/                     14 Berufs-Badges
├── education/                8 Badges der Bildungsangebote
├── locations/                14 Orte & Geschäfte
├── housing/                  5 Wohnungsillustrationen
└── branding/                 8 Logos (Spiel + 7 fiktive Marken)

**Zwei Ordner, ein Namensraum:** `icons/education/` liefert die 24 × 24
Strich-Icons (`education.exam`, `education.certificate`, `education.unit`,
`education.type_*`), `education/` die 48 × 48 Badges der einzelnen Angebote
(`education.first_aid`, `education.master`, …). Das ist bewusst so: Ein
Bildungsangebot ist ein Motiv wie ein Beruf, ein Prüfungssymbol ist ein
UI-Icon. Die Dateinamen überschneiden sich nicht.
```

`public/favicon.svg` ist die einzige Grafik außerhalb von `src/assets/`, weil
sie vom Browser direkt geladen wird.

---

## 9. Naming Convention

Der Registry-Key ergibt sich aus dem Pfad: `icons/` entfällt, Ordnertrenner
werden zu Punkten.

| Datei | Key |
|---|---|
| `icons/nav/dashboard.svg` | `nav.dashboard` |
| `icons/needs/hunger.svg` | `needs.hunger` |
| `icons/ui/money.svg` | `ui.money` |
| `icons/actions/sleep.svg` | `actions.sleep` |
| `icons/events/rent.svg` | `events.rent` |
| `foods/apple.svg` | `foods.apple` |
| `items/laptop.svg` | `items.laptop` |
| `jobs/cashier.svg` | `jobs.cashier` |
| `icons/education/exam.svg` | `education.exam` |
| `education/first_aid.svg` | `education.first_aid` |
| `housing/studio.svg` | `housing.studio` |
| `branding/nordmarkt.svg` | `branding.nordmarkt` |

Dateinamen: `snake_case`, englisch, ohne Präfix, ohne Versionsnummer, ohne
Größenangabe. Der Ordner liefert bereits den Namensraum.

**Aliase** (in `AssetRegistry.js`) sind erlaubt, wenn zwei logische Keys
dieselbe Aussage haben — z. B. `goals.job` → `nav.career`. Ein Alias ist eine
bewusste Gestaltungsentscheidung, **niemals** ein Ersatz für ein fehlendes
Asset.

Seit v0.2.0 zusätzlich: `goals.degree` → `education.certificate`,
`goals.qualified` → `education.type_vocational`, `goals.academic` →
`education.type_degree`, `goals.learning` → `nav.education`.

---

## 10. Asset Rules

**Erlaubt**
- selbst gezeichnete SVG-Dateien nach diesem Dokument
- prozedural mit eigenem Code erzeugte Grafiken (`AvatarFactory`)
- Wiederverwendung eigener Assets über Registry-Aliase
- CSS-Gradients und CSS-Formen für Flächen und Stimmung

**Verboten**
- externe Icon-Packs, Stock-Assets, fremde Illustrationen, fremde Logos
- Emojis oder Unicode-Symbole als Game-Asset
- Rasterbilder (PNG/JPG/WebP) und Daten-URIs mit Rasterinhalt
- `<image>`-Elemente, `@import`, externe URLs innerhalb von SVG
- externe Webfonts
- Platzhalter: farbige Rechtecke, Buchstaben als Icon, „TODO"-Grafiken
- Vermischung mehrerer Artstyles

**Prüfung**: `npm run verify` erzwingt diese Regeln. Zusätzlich schlägt
`tests/unit/assets.test.js` fehl, wenn ein referenzierter Key fehlt, und die
Playwright-Suite bricht bei jedem fehlgeschlagenen Request ab.
