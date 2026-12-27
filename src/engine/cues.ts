/**
 * Ablauf für einen bestimmten Track: die Teller folgen einer aufgezeichneten Hüllkurve (z. B. den
 * Synth-Schreien), gezählt in 16teln ab dem Moment, in dem der Look gedrückt wurde. Weil alles in Beats
 * steht, läuft der Ablauf mit, wenn das Tempo (BPM) geändert wird.
 */
export interface TrackCues {
  /** Helligkeit pro 16tel, '0'–'9' (0 = Ruhe). */
  env: string;
  /** [16tel, Teller]: ab diesem 16tel leuchtet dieser Teller (0 = links … 3 = rechts). */
  switches: readonly (readonly [number, number])[];
}

export interface CueRun {
  /** Beat der Beat-Clock, bei dem der Ablauf startet (NaN = startet beim nächsten Bild). */
  start: number;
  track: TrackCues;
}

/** So viele 16tel klingt der vorherige Teller nach, wenn der nächste übernimmt. */
const HANDOFF = 2;

/** Startpunkt: auf den nächsten Schlag gerundet, wenn der Druck nah genug dran war – sonst genau der Moment. */
export function snapStart(beat: number): number {
  const r = Math.round(beat);
  return Math.abs(beat - r) <= 0.15 ? r : beat;
}

const level = (env: string, i: number) => {
  const c = env.charCodeAt(i) - 48;
  return c >= 0 && c <= 9 ? c / 9 : 0;
};

/** Index des letzten Wechsels bei oder vor 16tel `i` (−1 = noch keiner). */
function switchAt(sw: TrackCues['switches'], i: number): number {
  let lo = 0;
  let hi = sw.length - 1;
  let k = -1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (sw[m][0] <= i) {
      k = m;
      lo = m + 1;
    } else hi = m - 1;
  }
  return k;
}

function light(acc: Float32Array, offset: number, perDisc: number, disc: number, color: readonly [number, number, number], a: number) {
  if (a <= 0) return;
  for (let k = 0; k < perDisc; k++) {
    const o = (offset + disc * perDisc + k) * 3;
    acc[o] = Math.max(acc[o], color[0] * a);
    acc[o + 1] = Math.max(acc[o + 1], color[1] * a);
    acc[o + 2] = Math.max(acc[o + 2], color[2] * a);
  }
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
  const { env, switches } = run.track;
  const s = (beat - run.start) * 4;
  if (!(s >= 0) || s >= env.length) return;
  const i = Math.floor(s);
  const f = s - i;
  const a = level(env, i) + (level(env, i + 1) - level(env, i)) * f;
  const k = switchAt(switches, i);
  if (k < 0) return;
  const [at, disc] = switches[k];
  if (disc >= 0 && disc < discs) light(acc, offset, perDisc, disc, color, a);
  // Der vorherige Teller klingt kurz nach, statt hart auszugehen.
  const since = s - at;
  if (k > 0 && since < HANDOFF) {
    const prev = switches[k - 1][1];
    if (prev !== disc && prev >= 0 && prev < discs) light(acc, offset, perDisc, prev, color, level(env, at - 1) * (1 - since / HANDOFF));
  }
}
