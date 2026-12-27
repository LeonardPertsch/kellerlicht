/**
 * Ablauf für einen bestimmten Track: bei jedem Schrei (Abschnitt im Lied) leuchtet genau ein Teller,
 * reihum von links nach rechts; dazwischen ist Ruhe. Gezählt in Beats ab dem Moment, in dem der Look
 * gedrückt wurde – wird das Tempo (BPM) geändert, läuft alles mit.
 */
export interface TrackCues {
  /** [Start, Ende] in Beats ab dem Drücken, aufsteigend und ohne Überlappung. */
  screams: readonly (readonly [number, number])[];
}

export interface CueRun {
  /** Beat der Beat-Clock, bei dem der Ablauf startet (NaN = startet beim nächsten Bild). */
  start: number;
  track: TrackCues;
}

/** Ausklingen nach dem Ende eines Schreis (Beats) – endet sofort, wenn der nächste beginnt. */
const RELEASE = 0.5;

/** Startpunkt: auf den nächsten Schlag gerundet, wenn der Druck nah genug dran war – sonst genau der Moment. */
export function snapStart(beat: number): number {
  const r = Math.round(beat);
  return Math.abs(beat - r) <= 0.15 ? r : beat;
}

/** Welcher Teller wie hell ist (immer höchstens einer) – oder null, wenn gerade Ruhe ist. */
export function cueAt(track: TrackCues, t: number, discs: number): { disc: number; a: number } | null {
  const sc = track.screams;
  // Letzter Schrei, der schon begonnen hat (binäre Suche).
  let lo = 0;
  let hi = sc.length - 1;
  let k = -1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (sc[m][0] <= t) {
      k = m;
      lo = m + 1;
    } else hi = m - 1;
  }
  if (k < 0) return null;
  const [s, e] = sc[k];
  let a: number;
  if (t < e) {
    // Voll beim Einsatz, im Lauf des Schreis leicht zurück.
    a = 1 - 0.25 * Math.min(1, (t - s) / Math.max(0.5, e - s));
  } else {
    const r = (t - e) / RELEASE;
    if (r >= 1) return null;
    a = 0.75 * (1 - r) * (1 - r);
  }
  return { disc: k % discs, a };
}

/** Den Ablauf über die Teller legen (das hellere gewinnt). `color` ist die Teller-Farbe mit Masterfarbe. */
export function renderCues(
  acc: Float32Array,
  offset: number,
  discs: number,
  perDisc: number,
  run: CueRun,
  beat: number,
  color: readonly [number, number, number],
) {
  const t = beat - run.start;
  if (!(t >= 0) || discs <= 0) return;
  const c = cueAt(run.track, t, discs);
  if (!c) return;
  for (let k = 0; k < perDisc; k++) {
    const o = (offset + c.disc * perDisc + k) * 3;
    acc[o] = Math.max(acc[o], color[0] * c.a);
    acc[o + 1] = Math.max(acc[o + 1], color[1] * c.a);
    acc[o + 2] = Math.max(acc[o + 2], color[2] * c.a);
  }
}
