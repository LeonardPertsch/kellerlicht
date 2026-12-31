/**
 * Raum, DJ-Tisch und Lichterkette – alles, was du an deinen echten Keller anpassen willst, steht hier.
 *
 * Alle Angaben im Grundriss (von oben gesehen, wie auf deiner Skizze), in Metern:
 *   x = Abstand von der linken Wand   (0 … ROOM.width)
 *   y = Abstand von der unteren Wand  (0 … ROOM.depth)
 *   h = Höhe über dem Boden           (0 … ROOM.height)
 * Die Kamera steht in der Ecke links unten (x = 0, y = 0) und schaut zur Ecke rechts oben.
 */
export const ROOM = {
  width: 4,
  depth: 4,
  height: 2.4,
};

export const STRIP = {
  /** Anzahl LEDs. Sie werden in gleichen Abständen entlang der Kurve verteilt, LED 0 am ersten Punkt. */
  ledCount: 300,
  /**
   * Länge des echten Strips in Metern. `fitToLength: true` verkleinert die Form so lange, bis die
   * Kurve genau so lang ist (Grundriss und Durchhang schrumpfen mit). Aus (Standard) wird die Form so gezeichnet, wie die Punkte sie vorgeben –
   * die Skizze ist nicht maßstabsgetreu und wäre sonst sehr klein.
   */
  length: 5,
  fitToLength: false,
};

/** Kettenverlauf nach der Skizze: [x, y, h]. Durch die Punkte wird eine weiche Kurve gelegt. */
export const STRIP_POINTS: [number, number, number][] = [
  [1.36, 2.82, 1.55], // LED 0 – freies Ende über dem DJ-Tisch
  [1.31, 2.59, 1.95],
  [1.35, 2.34, 2.36], // Befestigung an der Decke
  [1.54, 2.46, 2.2], // kleine Schlaufe
  [1.84, 2.58, 2.05],
  [2.13, 2.61, 1.98],
  [2.06, 2.37, 2.0],
  [1.87, 2.2, 2.08],
  [1.61, 2.16, 2.2],
  [1.41, 2.27, 2.33],
  [1.2, 2.14, 2.36], // Befestigung
  [0.98, 1.87, 2.1], // großer Bogen links
  [0.85, 1.51, 1.95],
  [0.92, 1.18, 2.05],
  [1.15, 0.95, 2.36], // Befestigung
  [1.51, 0.79, 2.05],
  [1.87, 0.73, 1.95],
  [2.23, 0.79, 2.15],
  [2.4, 0.89, 2.3], // Kreuzung
  [2.66, 1.24, 2.02], // große Schlaufe, rechte Seite
  [2.96, 1.83, 1.92],
  [3.12, 2.45, 2.15],
  [3.16, 2.88, 2.36], // Befestigung oben rechts
  [2.96, 2.84, 2.15],
  [2.63, 2.61, 1.98], // große Schlaufe, linke Seite
  [2.33, 2.12, 1.95],
  [2.18, 1.59, 2.15],
  [2.22, 1.16, 2.36], // Befestigung
  [2.45, 0.84, 2.1],
  [2.82, 0.69, 1.98],
  [3.12, 0.71, 2.15],
  [3.29, 1.01, 2.36], // Befestigung
  [3.29, 1.18, 2.2], // Kringel am Ende
  [3.15, 1.21, 2.08],
  [3.04, 1.05, 1.9],
  [3.0, 0.94, 1.7], // LED 299 – freies Ende
];

/**
 * DJ-Tisch: steht mittig an der oberen Wand (y = ROOM.depth), wie auf der Wand-Skizze.
 * Vier Ecken im Grundriss [x, y] (zuerst die kurze Kante an der linken Seite) plus Höhe.
 */
export const DJ_TABLE = {
  corners: [
    [0.8, 4.0],
    [0.8, 3.2],
    [3.35, 3.2],
    [3.35, 4.0],
  ] as [number, number][],
  height: 0.9,
};

/**
 * Die 4 Teller an der DJ-Wand (obere Wand, y = ROOM.depth) über dem Pult.
 * centers: [x, h] – Abstand von der linken Wand und Höhe der Tellermitte. Die Teller hängen in einer
 * Reihe; LED-Reihenfolge von links nach rechts, so wie die Ringe per Daten-Kette verbunden sind.
 */
export const DISCS = {
  /** Joycabin-Ringe: 16 LEDs je Ring (nachgezählt). */
  ledsPerDisc: 16,
  /** Durchmesser der Teller (Schale) in Metern. */
  diameter: 0.4,
  /** Durchmesser des LED-Rings innen in der Schale – die Schale spiegelt sein Licht nach außen. */
  ringDiameter: 0.1,
  centers: [
    [1.05, 1.78],
    [1.73, 1.8],
    [2.42, 1.8],
    [3.1, 1.78],
  ] as [number, number][],
};

/** Grundriss [x, y, h] → 3D-Weltkoordinaten (x, Höhe, z). */
export function planToWorld([x, y, h]: [number, number, number]): [number, number, number] {
  return [x, h, ROOM.depth - y];
}

/**
 * Ausgänge: welche LEDs aus dem Gesamtbild an welchen Controller gehen. Geplant: ein ESP32 für die
 * Kette, ein eigener ESP32 für die Teller. `from`/`count` zählen LEDs im Gesamtbild
 * (erst die Kette, dann die Teller). Adresse/Protokoll kommen dazu, wenn die ESPs angeschlossen werden.
 */
export const OUTPUTS = [
  { id: 'strip', name: 'ESP32 Kette', from: 0, count: STRIP.ledCount },
  { id: 'discs', name: 'ESP32 Teller', from: STRIP.ledCount, count: DISCS.centers.length * DISCS.ledsPerDisc },
] as const;
