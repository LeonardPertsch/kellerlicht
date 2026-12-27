/**
 * Ablauf für einen bestimmten Track: einzelne Teller blitzen an festen Stellen auf, gezählt in Beats
 * ab dem Moment, in dem der Look gedrückt wurde. Weil alles in Beats steht, läuft der Ablauf mit,
 * wenn das Tempo (BPM) geändert wird.
 */
export interface Cue {
  /** Beats nach dem Start. */
  beat: number;
  /** Teller 0 (links) … 3 (rechts). */
  disc: number;
  /** Helligkeit 0..1. */
  strength: number;
}

export interface CueRun {
  /** Beat der Beat-Clock, bei dem der Ablauf startet (NaN = startet beim nächsten Bild). */
  start: number;
  list: readonly Cue[];
}

/** So lange (in Beats) klingt ein Blitz ab. */
export const CUE_DECAY = 0.75;

/** Startpunkt: auf den nächsten Schlag gerundet, wenn der Druck nah genug dran war – sonst genau der Moment. */
export function snapStart(beat: number): number {
  const r = Math.round(beat);
  return Math.abs(beat - r) <= 0.15 ? r : beat;
}

/** Blitze über die Teller legen (das hellere gewinnt). `color` ist die Teller-Farbe mit Masterfarbe. */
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
  if (!(t >= 0)) return;
  for (const c of run.list) {
    const ph = t - c.beat;
    if (ph < 0 || ph >= CUE_DECAY || c.disc < 0 || c.disc >= discs) continue;
    const a = c.strength * Math.pow(1 - ph / CUE_DECAY, 2);
    for (let k = 0; k < perDisc; k++) {
      const o = (offset + c.disc * perDisc + k) * 3;
      acc[o] = Math.max(acc[o], color[0] * a);
      acc[o + 1] = Math.max(acc[o + 1], color[1] * a);
      acc[o + 2] = Math.max(acc[o + 2], color[2] * a);
    }
  }
}

// ---------- Innerbloom (RÜFÜS DU SOL), Start bei −3:51,7 im Track ----------

/**
 * Aus der Analyse des Tracks (122 BPM, Start auf dem Einsatz bei 346,4 s): Im Breakdown und im Outro
 * wiederholt sich alle 8 Takte dasselbe Motiv, dazu kommen der Aufbau mit dem einsetzenden Kick und
 * die harten Bass-Schläge im Drop. Takt 0 = der Takt, in dem gedrückt wird.
 */
function innerbloom(): Cue[] {
  const out: Cue[] = [];
  let ring = 0;
  /** Teller reihum von links nach rechts. */
  const hit = (beat: number, strength: number) => {
    out.push({ beat, disc: ring, strength });
    ring = (ring + 1) % 4;
  };
  const at = (bar: number, beat: number) => bar * 4 + beat;

  // Breakdown: 4 Phrasen à 8 Takte. [Takt in der Phrase, Beat, Stärke]
  const MOTIF: [number, number, number][] = [
    [0, 0, 1],
    [0, 1.5, 0.5],
    [1, 0.5, 0.6],
    [1, 3.5, 0.6],
    [3, 2, 0.9],
    [5, 1.25, 0.9],
    [5, 2.75, 0.9],
    [6, 1, 0.8],
  ];
  for (let p = 0; p < 4; p++) {
    ring = 0;
    for (const [bar, beat, s] of MOTIF) hit(at(p * 8 + bar, beat), s);
    if (p > 0) hit(at(p * 8 + 7, 2.25), 0.6);
  }

  // Aufbau (Takt 32–47): erst ein Blitz pro Takt, dann jeder halbe Takt, ab dem Kick jeder Schlag.
  ring = 0;
  for (let bar = 32; bar < 44; bar++) hit(at(bar, 0), 0.4 + ((bar - 32) / 12) * 0.35);
  for (let b = 0; b < 6; b += 2) hit(at(44, b), 0.75);
  for (let b = at(45, 2); b < at(48, 0); b++) hit(b, 0.7 + ((b - at(45, 2)) / 10) * 0.3);

  // Drop (Takt 48–79): Phrasenanfänge alle 4 Takte und die herausstechenden Bass-Schläge.
  const DROP_HITS: [number, number][] = [
    [50, 3], [51, 0], [51, 1], [51, 2.75], [52, 0.5], [52, 2], [52, 3], [53, 0],
    [54, 3], [56, 3], [57, 1], [57, 2.75], [58, 1], [58, 2],
    [71, 1], [72, 1.5], [72, 3], [78, 3], [79, 1],
  ];
  const drop: [number, number][] = [...DROP_HITS.map(([b, x]) => [at(b, x), 0.8] as [number, number])];
  for (let bar = 48; bar < 80; bar += 4) drop.push([at(bar, 0), 1]);
  drop.sort((a, b) => a[0] - b[0]);
  ring = 0;
  for (const [beat, s] of drop) hit(beat, s);

  // Outro (ab Takt 80): dasselbe Motiv wie im Breakdown, nur die zweite Hälfte, und leiser werdend.
  const OUTRO: [number, number, number][] = [
    [0, 0, 0.8],
    [3, 2, 0.5],
    [5, 0.25, 0.5],
    [5, 1.25, 0.7],
    [5, 2.75, 0.8],
    [6, 1, 0.7],
  ];
  for (let p = 0; p < 4; p++) {
    ring = 0;
    const fade = 1 - p * 0.15;
    for (const [bar, beat, s] of OUTRO) hit(at(80 + p * 8 + bar, beat), s * fade);
  }
  return out.sort((a, b) => a.beat - b.beat);
}

export const INNERBLOOM_CUES: readonly Cue[] = innerbloom();
