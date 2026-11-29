# Kellerlicht

Lichtpult mit 3D-Vorschau für einen LED-Strip (5 m, 300 LEDs) unter der Kellerdecke.
BPM-synchrone Animationen, 48 Presets, eigene Looks, Masterfarbe, für Touch-Laptops gebaut.
Electron + Vite + React + TypeScript, 3D mit Three.js. Läuft komplett offline auf **macOS und Windows**.
Der ESP32 ist noch **nicht** angebunden – die App rechnet das LED-Bild aber schon genau so,
wie es später an den Strip geht.

![Kellerlicht](docs/screenshot.png)

## Fertige App herunterladen

Unter [Actions](https://github.com/LeonardPertsch/kellerlicht/actions) baut GitHub bei jedem Push
automatisch eine Windows- und eine Mac-Version (Artefakt `kellerlicht-Windows` bzw. `kellerlicht-macOS`).
Bei einem Versions-Tag (`v0.2.0` …) landen sie zusätzlich unter
[Releases](https://github.com/LeonardPertsch/kellerlicht/releases).

- **Windows:** `Kellerlicht-Setup-….exe` installiert die App für deinen Benutzer und legt Startmenü- und
  Desktop-Verknüpfung an. `Kellerlicht-…-portable.exe` läuft ohne Installation.
- **Mac:** `.dmg` öffnen und Kellerlicht in Programme ziehen.

Die App ist nicht signiert: Windows SmartScreen fragt beim ersten Start („Weitere Informationen“ →
„Trotzdem ausführen“), macOS ebenso (Rechtsklick → Öffnen).

## Aus dem Quellcode starten

Voraussetzung: [Node.js](https://nodejs.org) 20 oder neuer. Gleiche Befehle auf macOS und Windows
(PowerShell, cmd oder Terminal):

```bash
npm install
npm run dev        # Entwicklung: Vite + Electron-Fenster mit Hot Reload
npm start          # gebaute Version starten
npm test           # Tests (Beat-Clock, LED-Verteilung, Engine)
```

Nur die Oberfläche im Browser: `npm run web` → http://127.0.0.1:5199
(Looks werden dann im localStorage des Browsers statt in der App-Datei gespeichert.)

## Selbst bauen / installieren

```bash
npm run dist:win      # auf Windows: Installer + portable .exe in release/
npm run dist:mac      # auf dem Mac: .dmg + .zip in release/
npm run install:mac   # Mac: baut Kellerlicht.app und legt sie nach /Programme (Spotlight, Launchpad)
```

Die installierte App ist ein fester Stand – nach Code-Änderungen neu bauen.
Das App-Icon liegt in `build/icon.svg` (Vorlage) und `build/icon.png` (1024 px; daraus baut
electron-builder die Icons für Mac und Windows).

## Bedienung

- **Presets**: 48 fertige Looks auf drei Seiten. *Ruhig*: Neon Bar, Glut, Lava, Atem, Tiefrot,
  Herzschlag, Funkenregen, Komet, Kerze, Abendrot, Nebel, Glühwurm, Gezeiten, Pulsader, Dämmerung,
  Glimmen. *Party*: Scanner, Doppel-Lauf, Puls Mitte, Rote Welle, Chase 1/8, Gewitter, Rave Rot, Drop,
  Stroboskop, Ping-Pong, Lauffeuer, Bassdrum, Treppe, Laser, Funkensturm, Finale.
  *Beauty*: Polarlicht, Rosenquarz, Brandung, Perlmutt, Sonnenwind, Koralle, Lavalampe, Kirschblüte,
  Strömung, Glut & Gold, Nordlicht, Herzwelle, Seide, Flammen, Wellenreiter, Abendglühen –
  weiche Wellen mit Akzentfarben (Rosé, Gold, Perlweiß, Pink, Violett).
  Antippen lädt, mit einer ganz kurzen Überblendung (150 ms, `FADE_MS` in `src/runtime.ts`).
  Presets selbst bleiben immer gleich.
- **Masterfarbe** (oben rechts): Alle Looks sind in Rot gestaltet. Die Masterfarbe färbt alles um –
  Rot, Orange, Gelb, Grün, Türkis, Blau, Violett, Pink oder Weiß. Die Farbfelder im Einstellungsbereich
  richten sich danach, und gespeicherte Looks passen zu jeder Masterfarbe.
- **Eigene Looks**: Preset laden oder Effekte selbst zusammenstellen, anpassen, dann *Speichern* →
  Namen eingeben → Platz unter *Eigene* antippen (16 Plätze). Speichern mit leerer Auswahl leert den Platz.
  Ein veränderter Look ist mit „geändert“ markiert.
- **Effekte** antippen = an, nochmal = aus. *Basis* (immer nur eine), *Akzente* und *Bewegung* kombinierbar.
  *Beauty*-Effekte (Polarlicht, Farbwelle, Brandung, Schimmer) mischen eine Grundfarbe mit einer
  Akzentfarbe, die du im Einstellungsbereich getrennt wählst.
  *Halten*: Flash und Strobe wirken nur, solange gedrückt. *Alles aus* entfernt alle Effekte.
- **Rechte Spalte**: oben die aktiven Effekte (antippen = auswählen, × = entfernen), darunter die
  Einstellungen des gewählten Effekts: An/Aus, Farbe, Tempo, Stärke, Länge/Dichte, Richtung.
- **BPM**: − / + (gedrückt halten wiederholt), Zahl antippen → Zahlenfeld (oder Tastatur),
  TAP für Tap-Tempo, **SYNC** setzt Zählzeit 1 auf genau diesen Moment.
  So bekommst du die Lichter auf den Song: BPM einstellen, auf der „1“ SYNC drücken.
- **Vorschau**: ziehen = leicht umschauen, Mausrad / zwei Finger = zoomen,
  *Ansicht zurücksetzen* bringt die Standardansicht (Kamera oben in der Ecke links unten).
- **3D AUS** (unten rechts in der Vorschau) schaltet die Kellersimulation ab. Dann zeigt eine schlanke
  Leiste alle 300 LEDs, die Pads werden größer und die Grafikkarte hat Pause – gut für schwächere
  Windows-Laptops. **3D AN** holt die Simulation zurück; die Einstellung wird gespeichert.
- **Blackout** schaltet sofort alles aus und hat Vorrang vor allem anderen.

Gespeichert werden eigene Looks, aktuelle Effekte, BPM und Master in
`kellerlicht.json` im App-Datenordner
(macOS: `~/Library/Application Support/Kellerlicht/`,
Windows: `%APPDATA%\Kellerlicht\`). Ältere Speicherstände (Ordner „Keller Light Studio“) werden beim ersten Start übernommen.

## An den echten Keller anpassen

Alles steht in [`src/config/basement.ts`](src/config/basement.ts), im Grundriss wie auf der Skizze
(x von der linken Wand, y von der unteren Wand, h = Höhe, in Metern):
Raumgröße (`ROOM`), Kettenverlauf (`STRIP_POINTS`), DJ-Tisch (`DJ_TABLE`, vier Ecken + Höhe).
Die 300 LEDs werden in gleichen Abständen über die gezeichnete Kurve verteilt, LED 0 am ersten
Punkt (über dem DJ-Tisch). Die Skizze ist nicht maßstabsgetreu: Gezeichnet ist die Kette etwa 14 m
lang. Mit `STRIP.fitToLength = true` wird sie auf die echten 5 m verkleinert.

## Aufbau

```
electron/            Fenster + Speichern als JSON (preload-Brücke)
src/config/          Raum und Kettenverlauf
src/engine/          reines TypeScript, kein React/Three
  clock.ts           Beat-Clock (Anker-basiert, driftfrei, Tap, Sync)
  engine.ts          mischt die Ebenen → Uint8Array mit 300 × RGB
  effects/           ein Modul pro Effekt + Registry (index.ts)
  presets.ts         die 48 Presets
  masterColor.ts     Masterfarbe (dreht alle Farbtöne)
  output.ts          LedSink-Schnittstelle für weitere Ausgänge (ESP32)
  safety.ts          Strobe-Grenze
src/scene/           Three.js-Keller mit DJ-Tisch, Spline + LED-Verteilung
src/state/           Store, Aktionen, Persistenz
src/ui/              Pult-Oberfläche
tests/               Vitest
```

**Datenfluss pro Frame:** Beat-Clock → `engine.render()` → `engine.frame`
(3 Bytes pro LED, Master/Blackout eingerechnet) → 3D-Vorschau und alle angemeldeten Sinks.

**Mischen der Ebenen** (von unten nach oben): jede Ebene liefert Farbe *c* und Deckkraft *a*
pro LED, k = a · Intensität.
*Überdecken*: bild·(1−k) + c·k · *Addieren*: bild + c·k · *Maximum*: max(bild, c·k).
Danach Halten-Strobe, Halten-Flash, Begrenzen auf 0..1, Master, Blackout.

**Neuer Effekt:** Datei in `src/engine/effects/` nach dem Muster der anderen anlegen,
in `effects/index.ts` eintragen und die ID in `types.ts` ergänzen – das Pad erscheint automatisch.

**ESP32 später:** eine Klasse, die `LedSink` aus `src/engine/output.ts` implementiert
(z. B. UDP mit DDP/WLED-Protokoll oder seriell), und `engine.addSink(...)` in `src/runtime.ts`.

**Sicherheit:** Strobe, Beat-Flash und Halten-Strobe sind auf `MAX_STROBE_HZ = 10` begrenzt
(`src/engine/safety.ts`). Bei lichtempfindlichen Gästen den Wert senken.

## Was wirklich getestet ist

- **macOS (Apple Silicon, Electron 45):** App startet aus dem Quellcode und installiert, Keller mit Kette,
  DJ-Tisch und 300 LEDs wird gerendert, Typecheck und alle 24 Tests grün.
- **Oberfläche im Browser (Chromium) bei 1280 × 770:** Presets, Effekte, eigene Looks, Masterfarbe,
  BPM-Eingabe, 3D an/aus – nichts wird abgeschnitten, 60 fps. Bedient mit Maus, nicht per Touchscreen.
- **Windows:** Tests, Typecheck und der Bau von Installer und portabler .exe laufen automatisch auf
  einem Windows-Rechner von GitHub (siehe Actions). Die gebaute App selbst wurde noch nicht auf einem
  echten Windows-Gerät mit Touchscreen ausprobiert.
- Nicht automatisch prüfbar: ob die Effekte hörbar auf dem Beat eines laufenden Songs liegen –
  die Clock selbst ist per Test driftfrei.
