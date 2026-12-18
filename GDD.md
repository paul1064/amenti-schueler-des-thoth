# AMENTI: Der Schüler des Thoth – Game-Design-Dokument (GDD)

> [!NOTE]
> **Plattform:** Android (Smartphone & Tablet, optional Desktop-Testbuild)  
> **Genre-Mix:** 2D-Top-Down-Action-Adventure × Roguelite-Glyphen-Taktik × Interaktives Entscheidungs-RPG  
> **Visueller Stil:** Stilisierter 2D-Artstyle – Smaragdgrün, Blattgold, Obsidian & animierte heilige Geometrie  
> **Vorlage:** Freie, neu interpretierte Adaption aller 15 *Smaragdtafeln von Thoth dem Atlanter*

---

## 1. High Concept & Vision

Du spielst **nicht Thoth**, sondern **seinen letzten, unvollendeten Schüler** – einen namenlosen Kartographen und Sucher, der Jahrtausende nach dem Untergang von Atlantis die geheimen Kammern unter der Großen Pyramide von Khem betritt.

Statt die Tafeln bloß zu lesen, werden die **15 Smaragdtafeln** als lebendige, sich ständig wandelnde **Bewusstseins-Räume („Raumfalten“)** erfahrbar. Jede Tafel bricht die klassische Heldenreise auf eine andere Weise: Mal bist du in einem tödlichen Geometrie-Labyrinth gefangen, mal führst du philosophische Dialog-Duelle, mal musst du deinen physischen Körper verlassen, um als Lichtfunke durch Mauern zu gleiten.

### Die drei Spielsäulen (Genre-Fusion)

1. **Top-Down 2D-Action & Erkundung (*Hyper Light Drifter / Zelda*):**  
   Flüssige Touch-Bewegung, **Kurven-Dash** (wichtig gegen Winkel-Gegner!), Lichtstab-Angriffe, Schutzkreise per Finger-Geste zeichnen und Wechseln zwischen physischer Ebene und Astral-Ebene.
2. **Roguelite-Loop & Smaragd-Glyphen (*Hades / Slay the Spire*):**  
   Jeder Abstieg in die *Hallen von Amenti* ist ein Run. Du sammelst **Glyphen (Taktik-Karten/Segen)** und **Worte der Macht**, die deine Fähigkeiten drastisch verändern. Fällst du im Kampf, bewahrt die *Blume des Lebens* dein Bewusstsein – du erwachst in der Pyramiden-Kammer mit deinem gesammelten Wissen und neuen Synergien.
3. **Interaktive Story & Entscheidungen (*80 Days / Sorcery!*):**  
   Zwischen den Action-Räumen erlebst du atmosphärische Text- und Entscheidungsszenen mit Echos von Thoth, den *Brüdern der Nacht*, den *Kindern des Lichts* und den *Sieben Herren*. Deine Antworten verschieben deine **Resonanz-Achsen** und verändern Gegner, Routen und Enden dauerhaft.

---

## 2. Core Gameplay Loop

```mermaid
flowchart LR
    A["Pyramiden-Kammer (Hub)"] --> B["Tafel wählen & Glyphen-Deck vorbereiten"]
    B --> C["Knoten-Karte der Raumfalte (Wahl des Pfads)"]
    C --> D["Top-Down Action / Geometrie-Prüfung"]
    C --> E["Interaktive Story / Entscheidungs-Szene"]
    D --> F["Glyphen & Worte der Macht verdienen"]
    E --> F
    F --> G{"Tafel-Prüfung / Boss gemeistert?"}
    G -- "Ja" --> H["Tafel-Siegel brechen & nächste Ebene freischalten"]
    G -- "Nein (Bewusstsein zerfällt)" --> I["Rückkehr durch die Blume des Lebens"]
    I --> A
    H --> A
```

### Die 4 Resonanz-Achsen (RPG & Story-System)

Statt klassischer „Gut/Böse“-Moral misst das Spiel vier hermetische Spannungsfelder aus den Tafeln:

| Achse | Pol A | Pol B | Spielerischer Effekt |
| :--- | :--- | :--- | :--- |
| **Wille** | **Ordnung (Licht)** | **Chaos (Schatten)** | Ordnung verstärkt Schutzkreise, Präzision & Heilung; Chaos verstärkt Risiko-Schaden, Zeit-Risse & verbotene Magie. |
| **Geist** | **Stille (Weisheit)** | **Stolz (Macht)** | Stille schaltet geheime Dialog-Optionen & gewaltfreie Lösungen frei; Stolz stärkt offensive Worte der Macht, lockt aber die *Brüder der Nacht* an. |
| **Form** | **Körper (Erde / Ka)** | **Flamme (Äther / Ba)** | Körper gibt Stabilität & Abwehr; Flamme verlängert Astral-Projektion und Geschwindigkeit. |
| **Bewegung** | **Kurve (Freiheit)** | **Winkel (Bindung)** | Kurven entkommen den *Hunden der Schranke*; Winkel zerschmettern starre Barrieren und Gegner-Formationen. |

---

## 3. Kernmechaniken (Speziell für Android-Touch designt)

1. **Kurven-Steuerung & Geste-Zeichnen:**
   - **Links:** Virtueller Analog-Stick (oder freies Berühren) für flüssige Bewegung.
   - **Rechts:** Dash-Button (zieht eine leuchtende Kurve), Licht-Impuls und ein **Glyphen-Rad** (2–3 aktive Karten/Worte aus deinem Run-Deck).
   - **Direktes Zeichnen (Tafel VI & VIII):** In speziellen Momenten verlangsamt sich die Zeit leicht, und du ziehst mit dem Finger einen **Kreis** (Schutz gegen Winkel-Jäger) oder eine **Kurve** über das Display, um dich aus der Bindung zu lösen.
2. **Astral-Shift (Körper verlassen):**
   - Auf Knopfdruck trennst du dein Bewusstsein (*Ba*) von deinem Körper (*Ka*).
   - Dein Körper bleibt verwundbar zurück (muss in einem sicheren Bereich oder Schutzkreis stehen), während dein Lichtfunke durch Wände schwebt, unsichtbare Raumfalten erkennt und Schalter in der 4. Dimension aktiviert.
3. **Smaragd-Glyphen (Roguelite-Deckbuilding):**
   - Keine überladenen 40-Karten-Decks fürs Handy, sondern ein **kompaktes 6-bis-9-Glyphen-Resonanzdeck**.
   - Während eines Action-Kampfes rotieren 3 aktive Glyphen am unteren Bildschirmrand (z. B. *Flamme von Unal*, *Kreis aus Zinnober*, *Spiegel von Khem*, *Wort ZIN-URU*).
   - Jede Glyphe lädt sich durch Bewegung, Ausweichen oder Treffer auf – taktisches Timing trifft Action-Flow.
4. **Entscheidungs-Karten (80-Days-Stil):**
   - Auf der Raumfalten-Karte wählst du deinen Pfad zwischen Kampf-Knoten, Rätsel-Kammern, Schreinen und **Begegnungen**.
   - Begegnungen zeigen handgezeichnete 2D-Porträts in Smaragd/Gold und prägnante Entscheidungen mit sichtbaren oder verborgenen Resonanz-Konsequenzen.

---

## 4. Story-Bogen & Neuinterpretation aller 15 Smaragdtafeln

Die 15 Tafeln sind in **3 große Zyklen à 5 Kapitel** gegliedert. Jeder Zyklus endet mit einer großen Transformation des Schülers.

### Zyklus I: Der Abstieg der Materie (Tafeln I–V)
*Thema: Erwachen, Verlust von Atlantis, Eintritt in die Raumfalte.*

| Tafel | Original-Titel | Neuinterpretation & Gameplay-Fokus |
| :--- | :--- | :--- |
| **I** | *Die Geschichte von Thoth dem Atlanter* | **Prolog & Tutorial:** Du erwachst nicht als Gottkönig, sondern als verstoßener Schreiber in Khem, der die versunkenen Erinnerungen von *Keor* und *Undal* in einer Vision durchlebt. Du findest den zerbrochenen Lichtstab und betrittst den Sarkophag unter der Großen Pyramide. |
| **II** | *Die Hallen von Amenti* | **Hub-Eröffnung & Roguelite-Erwachen:** Abstieg in die Raumfalte unter der Erde. Du entdeckst die *32 Throne der Kinder des Lichts* und die *kalte Blume des Lebens* – deinen Anker gegen den Tod. Erster Kontakt mit dem *Herrn des Todes*, der sich nicht als Feind, sondern als strenger Prüfer entpuppt. |
| **III** | *Der Schlüssel der Weisheit* | **Stille vs. Stolz (Story-Fokus):** Eine Prüfung in einem verzerrten Abbild des alten Khem. Statt Gegner nur zu bekämpfen, triffst du auf korrupte Richter, Narren und verirrte Suchende. Du lernst, wann Schweigen mächtiger ist als ein Angriff – und schaltest den *Weisheits-Pfad* frei. |
| **IV** | *Der Raumgeborene* | **Astral-Projektion:** Die Schwerkraft löst sich auf. Du verlässt deinen Körper und reist als Lichtfunke zwischen zerbrochenen Sterneninseln und Städten aus *Rosa und Gold* (den Äther-Eroberern). Fokus auf Dual-Ebenen-Erkundung und Ausweich-Passagen. |
| **V** | *Der Resident von Unal* | **Zyklus-I-Boss / Prüfung:** Der gigantische, schwarze Tempel der 9. Dimension. Keine physische Waffe kann ihn verletzen. Du bestehst die Prüfung der *Drei Boten* und trittst vor **Horlet, den Residenten**. Entscheidung: Bewahrst du das verbotene Wissen von Atlantis oder versiegelst du es für immer? |

---

### Zyklus II: Der Krieg der Schatten & Geometrie (Tafeln VI–X)
*Thema: Täuschung, Dimensionen, Zeit und der Kampf gegen die Brüder der Nacht.*

| Tafel | Original-Titel | Neuinterpretation & Gameplay-Fokus |
| :--- | :--- | :--- |
| **VI** | *Der Schlüssel der Magie* | **Schutzkreis & Schattenkrieg:** Die *Brüder der Nacht* infiltrieren deine Runs und tarnen sich sogar als hilfreiche NPCs und falsche Glyphen! Neue Mechanik: Du zeichnest Schutzkreise und rufst die Namen der Sieben (*Untanas, Quertas, Chietal...*), um falsche Lichter zu entlarven. |
| **VII** | *Die Sieben Herren* | **Die Konklave-Prüfung:** Du begegnest den *Herren der Zyklen (Drei bis Neun)* – abstrakten, geometrischen Entitäten. Jeder Herr bietet dir einen radikalen Deck-Archetyp an (z. B. *Vier* = Befreiung/Heilung, *Fünf* = Klang/Magie, *Sieben* = Raum-Manipulation). |
| **VIII** | *Der Schlüssel der Mysterien* | **Signatur-Kapitel (Hunde der Schranke & Schlangenköpfe):** Zwei legendäre Motive verschmelzen: 1) Du musst Gestaltwandler mit dem Klangwort *KININIGEN* enttarnen. 2) Im Nebel am Ende der Raum-Zeit jagen dich die **Hunde der Schranke** – sie bewegen sich rasend schnell in geraden Linien und scharfen Winkeln; nur wer in sauberen **Kurven und Kreisen** flieht, überlebt. |
| **IX** | *Der Schlüssel zur Freiheit des Raumes* | **9 ineinander verschlungenen Dimensionen:** Ein räumliches Puzzle-Action-Labyrinth, in dem du mit einem Tap zwischen überlagerten Dimensionen umschaltest. Ziel ist das *Verlorene Wort* – das Prinzip, Chaos-Gegner direkt in geordnete Licht-Energie zu verwandeln. |
| **X** | *Der Schlüssel der Zeit* | **Zeitschleifen & Rettung aus Arulu:** Die Zeit steht still – nur dein Bewusstsein bewegt sich hindurch. Du kannst kurze Zeit-Echos zurückspulen, um vergangene Räume zu verändern. Höhepunkt: Die Befreiung der *Herrin des Lichts* aus dem düsteren Reich von *Arulu* mit dem Wort *ZIN-URU*. |

---

### Zyklus III: Die Meisterschaft des Schülers (Tafeln XI–XV)
*Thema: Ursache & Wirkung, Polarität, eigenes Vermächtnis.*

| Tafel | Original-Titel | Neuinterpretation & Gameplay-Fokus |
| :--- | :--- | :--- |
| **XI** | *Der Schlüssel zu oben und unten* | **Mikrokosmos × Makrokosmos:** Der geheime Korridor zwischen Sphinx und Pyramide. Die Arena ist geteilt: Jede Änderung in der kleinen Innenwelt spiegelt sich sofort in der riesigen kosmischen Ebene darüber. |
| **XII** | *Gesetz von Ursache & Wirkung / Prophezeiung* | **Das Echo deiner Taten:** Alle deine früheren Entscheidungen aus Tafeln I–XI manifestieren sich physisch! Verbündete, die du verschont hast, helfen dir; gebrochene Schwüre werden zu Schatten-Bossen. Vision vom „Krieg am Himmel“ und dem verborgenen Schiff unter der Sphinx. |
| **XIII** | *Die Schlüssel zum Leben und zum Tod* | **Polaritäts-Balance (Nord/Süd):** Ein spannendes Risiko-Belohnungs-Kapitel. Deine Lebensenergie wird durch eine Dual-Waage ersetzt. Hältst du beide Pole im Gleichgewicht, bist du immun gegen tödliche Treffer – kippst du zu einer Seite, greift der „Finger des Todes“. |
| **XIV** | *Das Gesetz von Ursache und Wirkung (Duat)* | **Der Große Gauntlet:** Durchquerung von *Duat* (7 Wohnungen, 12 Häuser der Illusion, 42 Prüfer). Du steuerst *Ba* (Essenz) und *Ka* (Schatten) synchron durch ein taktisches Finale aus Action-Wellen und moralischen Urteilen. |
| **XV** | *Das Geheimnis der Geheimnisse* | **Shamballa & Die 16. Tafel (Finale):** Vor den Toren der Zwölf und des Einen stellst du dich dem Echo von Thoth selbst – nicht im Hass, sondern als ebenbürtiger Schüler. Statt nur seinen Weg zu kopieren, prägst du am Ende deine eigene **16. Smaragdtafel** (3+ verschiedene Enden je nach Resonanz). |

---

## 5. Visuelle Richtung & Audio-Konzept

### Artstyle: „Lebendige Smaragd-Gravur“
- **Farbpalette:**
  - *Hintergründe:* Tiefes Obsidian (`#070D0B`), dunkles Jade-Schwarz (`#0D1F1A`).
  - *Architektur & Linien:* Leuchtendes Smaragdgrün (`#10B981`, `#34D399`), graviertes Blattgold (`#D4AF37`, `#FDE047`).
  - *Gefahr / Winkel / Schatten:* Tiefes Karmin-Zinnober (`#DC2626`) und kaltes Violett-Schwarz (`#3B0764`).
  - *Astral-Ebene / Äther:* Schimmerndes Weiß-Türkis (`#67E8F9`) und Rosa-Gold (Tafel IV).
- **Grafik-Vorteil für Solo-/Duo-Entwicklung:**  
  Statt tausender aufwendiger 3D-Modelle leben die Welten von **klaren 2D-Vektoren, leuchtenden Geometrie-Mustern (Blume des Lebens, Spiralen, Winkel-Gitter), Partikeln und 2D-Licht-Shadern**. Das sieht auf OLED-Android-Displays extrem edel aus und läuft butterweich mit 60 FPS.

### Audio & Resonanz
- Da **Klang und Worte der Macht** zentral in den Tafeln sind, reagiert die Musik dynamisch:
  - In ruhigen Story-Passagen: Tiefe Drones, sanfte Harfen-/Klangschalen-Texturen.
  - Bei Winkel-Gegnern (*Hunde der Schranke*): Scharfe, rhythmische Percussion und harte Synth-Kanten.
  - Beim Wirken eines *Wortes der Macht*: Ein kurzer, tiefer Resonanz-Akkord mit spürbarem **Android-Haptic-Feedback (Vibration)**.

---

## 6. Technische Architektur für Android

Für dieses Projekt gibt es zwei sehr starke technische Wege – meine klare Empfehlung ist **Godot 4**:

| Kriterium | **Option A: Godot 4 (Empfohlen)** | Option B: Web-Stack (TypeScript + PixiJS + Capacitor) |
| :--- | :--- | :--- |
| **2D-Action & 60 FPS** | Exzellent (native 2D-Engine, Physik, Partikel, Glow-Shader) | Sehr gut für mittlere Komplexität |
| **Android-Export (APK/AAB)** | Direkt integriert, schlanke APK, natives Haptic-Feedback | Gut via Capacitor-Wrapper (WebView) |
| **Story & Deck-UI** | Sehr sauber mit Godot Control-Nodes + JSON-Dialogdaten | Extrem flexibel mit HTML/CSS-UI |
| **Schnelles Testen** | Sofort auf Windows + Android-Gerät testbar | Sofort im Browser + Android testbar |

> [!TIP]
> **Pragmatische Alternative für den allerersten Prototyp:** Wenn wir **heute noch** direkt hier im Browser testen wollen, bevor wir das Android-SDK/Godot-Setup anfassen, können wir den Vertical Slice (Tafel I & VIII) auch in **HTML5 Canvas/TypeScript** bauen und später 1:1 per **Capacitor** als Android-APK verpacken – oder direkt sauber in **Godot 4** starten, falls du Godot auf deinem Rechner nutzen möchtest.

---

## 7. Entwicklungs-Roadmap (4 Meilensteine)

1. **Meilenstein 1 – Spielbarer Prototyp / Vertical Slice (1–2 Wochen):**
   - Top-Down-Steuerung (Kurven-Dash + Lichtstab) & Gesten-Kreis.
   - 1 Story-Begegnung + 1 Action-Arena (**Tafel VIII: Hunde der Schranke** als sofort spürbares Alleinstellungsmerkmal).
   - 3 funktionale Smaragd-Glyphen.
   - Erster lauffähiger Android-APK-Testbuild.
2. **Meilenstein 2 – Core Loop & Zyklus I (3–4 Wochen):**
   - Pyramiden-Hub (*Blume des Lebens*), Knoten-Karte, 4 Resonanz-Achsen.
   - Tafeln I–V komplett spielbar inkl. Astral-Shift & Boss-Prüfung (Resident von Unal).
3. **Meilenstein 3 – Zyklus II & III (Content-Ausbau):**
   - Tafeln VI–XV, Deck-Synergien, alle Enden & *16. Tafel*-Generator.
4. **Meilenstein 4 – Polish & Android-Release:**
   - OLED-Shader-Feinschliff, dynamisches Audio, Haptics, Balancing, Google Play Store (AAB).
