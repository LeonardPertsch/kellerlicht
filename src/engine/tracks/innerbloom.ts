import type { TrackCues } from '../cues';

/**
 * RÜFÜS DU SOL – Innerbloom: die Synth-Schreie ab Takt 176.3 (rekordbox), also −3:51,7 im Track.
 *
 * Gefunden mit der Analyse des Tracks (122 BPM): neue, laute Töne im hohen Register C#6–E7, wo der
 * Schrei sitzt (D#6/A#6/D#7) – Gesang und Flächen liegen tiefer und zählen nicht. Danach von Hand
 * geprüft und bereinigt: kurze Ausreißer (Hi-Hats, Reste) raus, zwei zu spät erkannte Einsätze im
 * Drop (240.3, 248.3) nach vorne gezogen. Kein Schrei = Ruhe.
 *
 * [Start, Ende] in Beats ab dem Drücken; Kommentar = Position in rekordbox (Takt.Beat).
 */
export const INNERBLOOM: TrackCues = {
  screams: [
    // Breakdown: je 8 Takte ein langer Schrei, ein zweiter in Takt 4, dann Ruhe
    [0, 9.5], // 176.3 – 178.4+0.5
    [13.75, 19.75], // 179.4+0.75 – 181.2+0.75
    [32, 41.75], // 184.3 – 186.4+0.75
    [45.75, 51.75], // 187.4+0.75 – 189.2+0.75
    [62.25, 73.75], // 192.1+0.25 – 194.4+0.75
    [77.75, 83.75], // 195.4+0.75 – 197.2+0.75
    [95, 106], // 200.2 – 203.1
    [109.75, 115.25], // 203.4+0.75 – 205.2+0.25
    // Aufbau
    [128, 133.25], // 208.3 – 209.4+0.25
    [142, 146], // 212.1 – 213.1
    [161.75, 165.5], // 216.4+0.75 – 217.4+0.5
    // Drop, erste Hälfte: keine Schreie. Zweite Hälfte: wieder das Muster
    [256, 265.5], // 240.3 – 242.4+0.5
    [270, 273.5], // 244.1 – 244.4+0.5
    [288, 297], // 248.3 – 250.4
    [302, 305.25], // 252.1 – 252.4+0.25
    // Outro
    [319.5, 321.5], // 256.2+0.5 – 256.4+0.5
    [327.5, 330.5], // 258.2+0.5 – 259.1+0.5
    [333.5, 336.75], // 259.4+0.5 – 260.3+0.75
    [350.25, 354.5], // 264.1+0.25 – 265.1+0.5
    [359.5, 362.25], // 266.2+0.5 – 267.1+0.25
    [365.75, 371.75], // 267.4+0.75 – 269.2+0.75
    [432, 434.5], // 284.3 – 285.1+0.5
    [451.75, 458], // 289.2+0.75 – 291.1
  ],
};
