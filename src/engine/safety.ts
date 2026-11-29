import { frac } from './fx';

/**
 * Obergrenze für Ganz-Strip-Blitze (Strobe, Beat-Flash, Halten-Strobe).
 * Ist der gewählte Teiler bei der aktuellen BPM schneller, wird er so lange verdoppelt,
 * bis die Frequenz darunter liegt. 10 Hz ist für Partylicht üblich; wer empfindliche
 * Gäste hat, setzt den Wert herunter (z. B. 3).
 */
export const MAX_STROBE_HZ = 10;

export function safeDivision(division: number, bpm: number): number {
  let d = division;
  while ((bpm / 60) / d > MAX_STROBE_HZ) d *= 2;
  return d;
}

/** Ist der Strobe zur Beat-Position `beat` gerade an? Kurze Blitze, mind. 30 ms. */
export function strobeOn(beat: number, bpm: number, division: number): boolean {
  const d = safeDivision(division, bpm);
  const periodSec = (d * 60) / bpm;
  const onSec = Math.min(periodSec * 0.5, Math.max(0.03, periodSec * 0.2));
  return frac(beat / d) * periodSec < onSec;
}
