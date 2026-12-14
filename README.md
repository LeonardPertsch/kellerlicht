# Kellerlicht

Lichtpult mit 3D-Vorschau für einen LED-Strip (5 m, 300 LEDs) unter der Kellerdecke und 4 Teller
mit LED-Ring (je 12 LEDs) an der DJ-Wand.
BPM-synchrone Animationen, 48 Presets, eigene Looks, Masterfarbe, für Touch-Laptops gebaut.
Electron + Vite + React + TypeScript, 3D mit Three.js. Läuft komplett offline auf **macOS und Windows**.
Der ESP32 ist noch **nicht** angebunden – die App rechnet das LED-Bild aber schon genau so,
wie es später an den Strip geht.

![Kellerlicht](docs/screenshot.png)

## Windows-Version

Auf einem Windows-Rechner mit [Node.js](https://nodejs.org) (20 oder neuer):

```bash
npm install
npm run dist:win
```

Danach liegen in `release/` zwei Dateien: `Kellerlicht-Setup-….exe` installiert die App für deinen
Benutzer (mit Startmenü- und Desktop-Verknüpfung), `Kellerlicht-…-portable.exe` läuft ohne Installation.
Die App ist nicht signiert: Windows SmartScreen fragt beim ersten Start („Weitere Informationen“ →
„Trotzdem ausführen“). Den Windows-Build kann man auch auf dem Mac erzeugen (gleicher Befehl).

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

## ESP32 mit WLED verbinden

Die App steuert die LEDs über zwei ESP32 mit der fertigen Firmware **[WLED](https://kno.wled.ge)** –
eine eigene Firmware ist nicht nötig. Einer bekommt die Lichterkette (300 LEDs), einer die 4 Teller
(48 LEDs). Die App sendet live per DDP (UDP-Port 4048); WLED schaltet dabei von selbst in den
Live-Modus und zeigt seine eigenen Effekte wieder, sobald die App nicht mehr sendet.

**1. WLED flashen** (je ESP einmal): ESP per USB an den Rechner, in Chrome oder Edge
[install.wled.me](https://install.wled.me) öffnen, „Install“ wählen. Danach öffnet der ESP ein WLAN
`WLED-AP` (Passwort `wled1234`): verbinden, dein WLAN eintragen.

**2. Datenpin einstellen:** In der WLED-Weboberfläche des ESP unter *Config → LED Preferences* den
GPIO eintragen, an dem die Datenleitung hängt. LED-Anzahl und Strom stellt danach die App ein.

**3. Verkabeln**
- Kette: Daten-Eingang (DIN) an den GPIO aus Schritt 2, 5 V und GND an ein Netzteil, das genug Strom
  liefert. GND von Netzteil und ESP verbinden. Ein 330-Ω-Widerstand in der Datenleitung schadet nicht.
- Teller: die 4 Ringe hintereinander (DOUT → DIN) in dieser Reihenfolge: **oben links → oben rechts →
  unten links → unten rechts**. In jedem Ring ist LED 0 oben (12 Uhr), weiter im Uhrzeigersinn von
  vorne gesehen. Sitzt LED 0 bei dir woanders, stimmt nur die Drehrichtung von „Kreisen“ nicht – die
  Reihenfolge der Teller muss passen.

**4. In der App verbinden:** Laptop und ESPs im selben WLAN. Oben rechts **GERÄTE** → *Suchen*. Jedes
gefundene WLED-Gerät mit **ALS KETTE** bzw. **ALS TELLER** zuordnen (falls die Suche nichts findet:
IP-Adresse eintragen – steht in der WLED-Oberfläche oder im Router). Beim ersten Mal **AUF ESP
SPEICHERN** tippen: Die App setzt Name, LED-Anzahl (300 bzw. 48), Strombegrenzung und volle Helligkeit
und startet den ESP neu. Die Zuordnung wird gespeichert; beim nächsten Start sendet die App sofort.

**Strom (mA):** Pro Gerät stellst du ein, wie viel Strom es höchstens bekommen darf – den Wert deines
Netzteils mit etwas Reserve (z. B. 5 V / 4 A → 3500 mA). Die App schätzt den Strom jedes Bildes
(55 mA pro LED bei vollem Weiß, wie WLED) und dimmt das ganze Bild gleichmäßig, wenn es mehr wäre.
Im Fenster siehst du live den gesendeten Strom und „gedrosselt“, wenn begrenzt wird. Zusätzlich
begrenzt WLED selbst auf denselben Wert. Zum Vergleich: 300 LEDs voll weiß ≈ 16,6 A, voll rot ≈ 5,6 A.

Unter Windows fragt die Firewall beim ersten Suchen nach Zugriff – für *private Netzwerke* erlauben.

## Handy als Fernbedienung (über die Website)

Die Desktop-App am DJ-Pult bleibt die Brücke zu den Lichtern. Handys steuern sie über die
Kellerlicht-Webseite, auch aus einem anderen Netz: Die App baut die Verbindung **von innen nach
außen** zu einem kleinen PHP-Relais auf dem Webserver auf (`api/kellerlicht.php`), die Handys schicken
ihre Befehle dorthin. Es gibt genau einen Kanal: `/kellerlicht` steuert die laufende App. Die Animationen rechnet weiter die App – schläft ein Handy ein, laufen die
Lichter einfach weiter.

**Webseite bauen:** `npm run build:web` legt eine leichte Variante ohne 3D (nur Kette und Teller in 2D,
fürs Handy optimiert) nach `../nas-website/kellerlicht/`. Zusammen mit `nas-website/api/kellerlicht.php`
auf den Webserver laden; das Relais braucht PHP und einen beschreibbaren Ordner `uploads/`.

**Verbinden:** In der App oben **HANDY** – die Adresse der Kellerlicht-Webseite eintragen (endet auf
`/kellerlicht/`); die Fernbedienung ist standardmäßig an. Der Punkt wird grün, sobald die App mit dem
Relais verbunden ist. Auf dem iPad oder Handy dann einfach `/kellerlicht` öffnen – kein Code, kein
QR-Code. Die Statuszeile zeigt „Laptop verbunden“; ohne laufende App ist die Seite eine Vorschau.
Alles außer Geräten und 3D-Ansicht lässt sich steuern: Presets, eigene Looks, Effekte, Teller,
BPM/Tap/Sync, Masterfarbe, Master, Blackout, Halten. Mehrere Geräte gleichzeitig gehen auch.
Befehle, die geschickt werden, während die App aus ist, werden beim Start nicht nachgeholt.

Wer die Seite öffnet, kann steuern, solange die App läuft und die Fernbedienung an ist. Zum Sperren
in der App **HANDY → AUS**. SYNC vom iPad hat die Verzögerung des Internets (meist 0,1–0,3 s) – für
exaktes Sync am Laptop drücken.

**Auf dem iPad** (dafür ist die Fernbedienung gedacht): Seite in Safari öffnen, dann *Teilen → Zum
Home-Bildschirm*. Kellerlicht startet danach als Vollbild-App ohne Safari-Leisten. Quer sieht es aus
wie die Desktop-App, hoch stehen die Einstellungen unter dem Bedienfeld. Solange die Seite offen ist,
bleibt der Bildschirm an; nach dem Aufwecken verbindet sie sich sofort neu.

**Alte iPads:** Die volle Webseite läuft ab iOS 12 (der Web-Build übersetzt den Code in älteres
JavaScript, rüstet fehlende Funktionen nach und ersetzt Pointer-Events durch Touch). Noch ältere Geräte
– z. B. ein **iPad mini 1 mit iOS 9** – werden automatisch auf `einfach.html` umgeleitet: eine schlichte
Fernbedienung in reinem HTML und altem JavaScript, mit einer flachen Live-Vorschau (Streifen + 4 Teller)
und allen wichtigen Knöpfen
(Looks, Effekte mit Editor für Takt/Stärke/Größe/Farbe/Richtung je Effekt, Teller, Masterfarbe, BPM (−/+, eintippen, TAP, SYNC) mit Takt-Anzeige, Master, Blackout, Flash/Strobe). Sie schickt
einfache Befehle („Preset 5“, „Teller Kreuz“ …), die Lichter rechnet die App. Die Vorschau rechnet
dieselbe Licht-Engine auf dem Gerät selbst (`engine-es5.js`, von `scripts/build-engine-es5.mjs` nach ES5
übersetzt; ein Test prüft, dass sie für alle Presets exakt dasselbe Bild liefert wie die App). `einfach.html` lässt sich
auch auf neuen Geräten direkt öffnen; mit `?voll` im Link wird nie umgeleitet.

**iPad als feste Fernbedienung:** Seite in Safari öffnen → *Teilen → Zum Home-Bildschirm* → ab dann über
das Icon starten (Vollbild ohne Adressleiste; ein Hinweis erklärt das beim ersten Öffnen in Safari).
Wach bleiben: neuere Geräte per Wake-Lock; auf iOS 9 und älter startet die Seite alle 15 s einen
abgebrochenen Seitenaufruf, der als Aktivität zählt. Ganz sicher: *Einstellungen → Allgemein →
Automatische Sperre → Nie*; mit *Geführter Zugriff* (Bedienungshilfen) bleibt das iPad zusätzlich in der App.

Die Adresse lässt sich für eigene Builds in `.env.local` vorbelegen (`VITE_REMOTE_URL=…`).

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
- **Teller**: Die 4 metallischen Teller an der DJ-Wand haben innen einen LED-Ring (10 cm, 12 LEDs),
  dessen Licht die Schale nach außen spiegelt. Die Modi liegen unten in der Reihe **TELLER**
  (antippen = Modus, nochmal = aus): *Folgen* (jeder Teller zeigt ein Viertel der Kette), *Glühen*,
  *Atmen*, *Puls*, *Wechsel* (reihum wie Clublichter), *Seiten* (links/rechts), *Reihen* (oben/unten),
  *Kreuz* (diagonal), *Kreisen*, *Funkeln*, *Blitz*. Farbe, Tempo und Stärke stehen rechts, wenn die
  Zeile *Teller* in *Aktiv* gewählt ist. Jedes Preset bringt passende Teller mit, eigene Looks
  speichern sie mit.
- **DJ-WAND / RAUM** (unten rechts in der Vorschau) wechselt zwischen dem Blick über den Raum und
  dem frontalen Blick auf Pult und Teller.
- **3D AUS** (unten rechts in der Vorschau) schaltet die Kellersimulation ab. Dann zeigt eine schlanke
  Leiste alle 300 LEDs, die Pads werden größer und die Grafikkarte hat Pause – gut für schwächere
  Windows-Laptops. **3D AN** holt die Simulation zurück; die Einstellung wird gespeichert.
- **Blackout** schaltet sofort alles aus und hat Vorrang vor allem anderen.

Gespeichert werden eigene Looks, aktuelle Effekte, BPM und Master in
`kellerlicht.json` im App-Datenordner
(macOS: `~/Library/Application Support/Kellerlicht/`,
Windows: `%APPDATA%\Kellerlicht\`). Ältere Speicherstände (Ordner „Keller Light Studio“) werden beim ersten Start übernommen.

**Helligkeit wie echte LEDs:** Die Vorschauen zeigen LED-Werte so, wie eine echte LED sie wirken
lässt – schwaches Licht sieht auf dem Strip viel heller aus als auf dem Bildschirm (5 % Strom wirken wie
gut 25 % Helligkeit). Deshalb haben nur Presets einen Grundschein („Einfarbig“), bei denen er zum
Look gehört (Neon Bar, Gezeiten, Pulsader, Glimmen); Lauf-, Blitz- und Funkeneffekte laufen auf Schwarz.

## An den echten Keller anpassen

Alles steht in [`src/config/basement.ts`](src/config/basement.ts), im Grundriss wie auf der Skizze
(x von der linken Wand, y von der unteren Wand, h = Höhe, in Metern):
Raumgröße (`ROOM`), Kettenverlauf (`STRIP_POINTS`), DJ-Tisch (`DJ_TABLE`, vier Ecken + Höhe) und
die Teller an der DJ-Wand (`DISCS`: Mittelpunkte, Durchmesser, LEDs pro Teller).
Die 300 LEDs werden in gleichen Abständen über die gezeichnete Kurve verteilt, LED 0 am ersten
Punkt (über dem DJ-Tisch). Die Skizze ist nicht maßstabsgetreu: Gezeichnet ist die Kette etwa 14 m
lang. Mit `STRIP.fitToLength = true` wird sie auf die echten 5 m verkleinert.

## Aufbau

```
electron/            Fenster, Speichern als JSON, WLED-Anbindung (Suche, API, DDP)
src/config/          Raum und Kettenverlauf
src/engine/          reines TypeScript, kein React/Three
  clock.ts           Beat-Clock (Anker-basiert, driftfrei, Tap, Sync)
  engine.ts          mischt die Ebenen → Uint8Array mit 300 × RGB
  effects/           ein Modul pro Effekt + Registry (index.ts)
  presets.ts         die 48 Presets
  masterColor.ts     Masterfarbe (dreht alle Farbtöne)
  discs.ts           die 4 Teller: Modi und Ring-Rendering
  output.ts          LedSink-Schnittstelle für weitere Ausgänge (ESP32)
  safety.ts          Strobe-Grenze
src/scene/           Three.js-Keller mit DJ-Tisch, Spline + LED-Verteilung
src/output/          Ausgabe an die WLED-Geräte, Strombegrenzung
src/remote/          Fernbedienung übers Webserver-Relais (App als Host, Handy als Client)
src/state/           Store, Aktionen, Persistenz
src/ui/              Pult-Oberfläche
tests/               Vitest
```

**Datenfluss pro Frame:** Beat-Clock → `engine.render()` → `engine.frame`
(3 Bytes pro LED, Master/Blackout eingerechnet; erst die 300 Strip-LEDs, dann die 4 Teller mit je
12 LEDs – oben links, oben rechts, unten links, unten rechts, im Ring ab 12 Uhr im Uhrzeigersinn) → 3D-Vorschau und alle angemeldeten Sinks.

**Mischen der Ebenen** (von unten nach oben): jede Ebene liefert Farbe *c* und Deckkraft *a*
pro LED, k = a · Intensität.
*Überdecken*: bild·(1−k) + c·k · *Addieren*: bild + c·k · *Maximum*: max(bild, c·k).
Danach Halten-Strobe, Halten-Flash, Begrenzen auf 0..1, Master, Blackout.

**Neuer Effekt:** Datei in `src/engine/effects/` nach dem Muster der anderen anlegen,
in `effects/index.ts` eintragen und die ID in `types.ts` ergänzen – das Pad erscheint automatisch.

**Ausgabe an die ESP32:** `OUTPUTS` (`src/config/basement.ts`) teilt das Bild in Kette und Teller.
`WledOutput` (`src/output/wled.ts`) schneidet je Gerät seinen Abschnitt aus, begrenzt den Strom
(`src/output/current.ts`) und schickt ihn über den Hauptprozess (`electron/wled.cjs`: mDNS-Suche,
WLED-JSON-API, DDP) an die WLED-Geräte.

**Sicherheit:** Strobe, Beat-Flash und Halten-Strobe sind auf `MAX_STROBE_HZ = 10` begrenzt
(`src/engine/safety.ts`). Bei lichtempfindlichen Gästen den Wert senken.

## Was wirklich getestet ist

- **macOS (Apple Silicon, Electron 45):** App startet aus dem Quellcode und installiert, Keller mit Kette,
  DJ-Tisch und 300 LEDs wird gerendert, Typecheck und alle 44 Tests grün.
- **Oberfläche im Browser (Chromium) bei 1280 × 770:** Presets, Effekte, eigene Looks, Masterfarbe,
  BPM-Eingabe, 3D an/aus – nichts wird abgeschnitten, 60 fps. Bedient mit Maus, nicht per Touchscreen.
- **WLED:** gegen ein simuliertes WLED-Gerät getestet (Suche per mDNS, Einrichten über die JSON-API,
  DDP-Pakete), dazu ein Durchlauf der echten App, die an das simulierte Gerät sendet. Mit echten
  ESP32 und LEDs ist es noch nicht ausprobiert.
- **Fernbedienung:** lokal komplett durchgespielt – PHP-Relais (PHP 8.2), Desktop-App als Brücke,
  zwei Browser-Tabs als Handys: Presets, BPM, Teller und Masterfarbe kommen in beiden Richtungen an;
  ohne laufende App zeigt die Seite „Vorschau“, alte Befehle werden beim Start nicht nachgeholt.
  Auf dem echten NAS noch nicht.
- **Windows:** Installer und portable .exe werden fehlerfrei gebaut (auf dem Mac erzeugt). Die App
  selbst wurde noch nicht auf einem echten Windows-Gerät mit Touchscreen gestartet.
- Nicht automatisch prüfbar: ob die Effekte hörbar auf dem Beat eines laufenden Songs liegen –
  die Clock selbst ist per Test driftfrei.
