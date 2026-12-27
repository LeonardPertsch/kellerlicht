/**
 * Teller-Flash: auf Knopfdruck blitzt ein Teller auf und blendet über einen Takt aus. Jeder weitere
 * Druck nimmt den nächsten Teller (links → rechts) und beendet den vorigen sofort – es leuchtet immer
 * nur einer. Gezählt in Beats, das Ausblenden passt sich also dem Tempo an.
 */
export interface DiscFlash {
  /** Teller 0 (links) … 3 (rechts). */
  disc: number;
  /** Beat der Beat-Clock beim Drücken (NaN = wird beim nächsten Bild gesetzt). */
  start: number;
}

/** Ausblenden über einen Takt. */
export const FLASH_BEATS = 4;

/** Helligkeit 0..1 zum Zeitpunkt `t` (Beats nach dem Drücken). */
export function flashLevel(t: number): number {
  if (!(t >= 0) || t >= FLASH_BEATS) return 0;
  if (t < 0.125) return 1; // kurz voll
  const r = (t - 0.125) / (FLASH_BEATS - 0.125);
  return (1 - r) * (1 - r);
}

/** Den Flash über die Teller legen (das hellere gewinnt). `color` ist die Teller-Farbe mit Masterfarbe. */
export function renderDiscFlash(
  acc: Float32Array,
  offset: number,
  discs: number,
  perDisc: number,
  f: DiscFlash,
  beat: number,
  color: readonly [number, number, number],
) {
  const a = flashLevel(beat - f.start);
  if (a <= 0 || f.disc < 0 || f.disc >= discs) return;
  for (let k = 0; k < perDisc; k++) {
    const o = (offset + f.disc * perDisc + k) * 3;
    acc[o] = Math.max(acc[o], color[0] * a);
    acc[o + 1] = Math.max(acc[o + 1], color[1] * a);
    acc[o + 2] = Math.max(acc[o + 2], color[2] * a);
  }
}
