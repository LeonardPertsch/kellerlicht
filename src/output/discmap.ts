import { DISCS } from '../config/basement';

/**
 * Teller-Ausgabe an die echten Ringe: Die App rechnet mit DISCS.ledsPerDisc LEDs pro Teller; hat ein
 * Ring in Wirklichkeit eine andere Zahl, wird sein Bild auf diese Zahl umgerechnet – sonst verschiebt
 * sich alles danach (ein Ring mit mehr LEDs „frisst“ die Daten des nächsten).
 * Dazu ein Testbild zum Nachzählen: ein Ring ganz an oder eine einzelne LED.
 */
export type DiscTest = { kind: 'ring'; disc: number } | { kind: 'led'; index: number };

export const DEFAULT_DISC_LEDS = DISCS.centers.map(() => DISCS.ledsPerDisc);
export const MAX_DISC_LEDS = 64;

export function sanitizeDiscLeds(raw: unknown, discs = 4): number[] {
  const a = Array.isArray(raw) ? raw : [];
  return Array.from({ length: discs }, (_, d) => {
    const n = Math.round(Number(a[d]));
    return Number.isFinite(n) && n >= 1 && n <= MAX_DISC_LEDS ? n : DEFAULT_DISC_LEDS[d] ?? DISCS.ledsPerDisc;
  });
}

export const totalLeds = (counts: readonly number[]) => counts.reduce((s, n) => s + n, 0);

/** App-Bild (je Teller `perDisc` LEDs) → echte Ringe mit `counts[d]` LEDs (nächstliegende LED im Ring). */
export function toPhysical(part: Uint8Array, counts: readonly number[], perDisc: number, out: Uint8Array): Uint8Array {
  let o = 0;
  counts.forEach((n, d) => {
    for (let j = 0; j < n; j++) {
      const k = Math.min(perDisc - 1, Math.floor((j * perDisc) / n));
      const src = (d * perDisc + k) * 3;
      out[o++] = part[src];
      out[o++] = part[src + 1];
      out[o++] = part[src + 2];
    }
  });
  return out;
}

/** Testbild: ein Ring ganz rot oder eine einzelne LED (gezählt über alle Ringe ab 0). */
export function testFrame(counts: readonly number[], test: DiscTest, out: Uint8Array): Uint8Array {
  out.fill(0);
  const total = totalLeds(counts);
  const on = (i: number) => {
    if (i < 0 || i >= total) return;
    out[i * 3] = 200;
  };
  if (test.kind === 'led') on(test.index);
  else {
    const from = totalLeds(counts.slice(0, test.disc));
    for (let j = 0; j < (counts[test.disc] ?? 0); j++) on(from + j);
  }
  return out;
}
