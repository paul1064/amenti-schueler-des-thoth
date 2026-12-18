# AMENTI: Der Schüler des Thoth

Ein 2D-Top-Down-Action-Adventure mit Roguelite-Glyphen-Taktik und interaktivem Entscheidungs-RPG für Android & Browser.

Das Projekt interpretiert die 15 Smaragdtafeln als lebendige Bewusstseins-Räume („Raumfalten“) frei neu. Weitere Details, Story, Mechaniken und Roadmap stehen im [Game-Design-Dokument](GDD.md).

## Vision

- Flüssige Top-Down-Action mit **Kurven-Dash**, Lichtstab und **Zeitlupen-Gestenzeichnen** (Schutzkreis & Befreiungs-Kurve)
- Kompaktes **Smaragd-Glyphen-Deck** mit taktischem Timing (*Wort KININIGEN*, *Kreis aus Zinnober*, *Flamme von Unal*)
- **4 Resonanz-Achsen** (*Wille*, *Geist*, *Form*, *Bewegung*) mit verzweigten Story-Entscheidungen im 80-Days-Stil
- Stilisierter **„Lebendige Smaragd-Gravur“**-Artstil (Obsidian, Smaragdgrün, Blattgold) mit dynamischem WebAudio-Synthesizer & Android-Haptics

## Status: Meilenstein 1 — Spielbarer Vertical Slice (Tafel VIII)

- **Pyramiden-Kammer & Kalte Blume des Lebens:** Roguelite-Hub mit den 4 Resonanz-Achsen und freischaltbaren Erinnerungs-Segen.
- **Interaktive Story-Begegnung:** *Der Richter am Rand der Raum-Zeit* – 2-stufige Entscheidungsszene vor dem Nebeltor mit direkter Auswirkung auf die Arena.
- **Tafel-VIII-Action-Arena (*Der Schlüssel der Mysterien*):**
  - **Hunde der Schranke** (Winkel-Jäger, die durch Kurvenläufe & gezeichnete Schutzkreise gebrochen werden)
  - **Schlangenköpfe der Nacht** (getarnte Priester-Schemen, enttarnbar durch *Wort KININIGEN*)
  - **Kothar, Herr des Scharfen Winkels** (Welle-3-Siegelwächter mit rotierendem 90°-Winkel-Gitter)
- **Android-APK & Browser-Build:** TypeScript + HTML5 Canvas + schlanker 60-FPS-OLED-Android-Host (`dev.paul1064.amenti`).

## Schnellstart (Browser / Desktop)

```bash
npm install
npm test
npm run dev
```

Produktions-Build erzeugen:

```bash
npm run build
```

## Android-APK bauen

Voraussetzungen: **JDK 17** und installiertes **Android SDK**:

```powershell
.\Build-Amenti-APK.ps1
```

Synchronisiert `dist/` in den Android-Wrapper und erzeugt `Amenti-Schueler-des-Thoth.apk`.

## Lizenz

Dieses Projekt ist unter der [MIT-Lizenz](LICENSE) veröffentlicht.
