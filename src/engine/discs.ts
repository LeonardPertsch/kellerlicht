import { clamp01, frac } from './fx';
import { safeDivision } from './safety';
import type { RGB } from './types';

/**
 * Die 4 Teller an der DJ-Wand: je ein Ring aus 12 LEDs.
 * Reihenfolge im LED-Bild nach den 300 Strip-LEDs: Teller 0 oben links, 1 oben rechts,
 * 2 unten links, 3 unten rechts; im Ring LED 0 oben (12 Uhr), dann im Uhrzeigersinn.
 */
export type DiscMode = 'off' | 'follow' | 'glow' | 'pulse' | 'alternate' | 'rotate';

export interface DiscSettings {
  mode: DiscMode;
  color: string;
  /** Tempo in Beats (wie bei den Effekten). */
  division: number;
  intensity: number;
}

export const DISC_MODES: { id: DiscMode; name: string; hint: string }[] = [
  { id: 'off', name: 'Aus', hint: 'Teller dunkel' },
  { id: 'follow', name: 'Folgen', hint: 'jeder Teller zeigt ein Viertel der Kette' },
  { id: 'glow', name: 'Glühen', hint: 'ruhiges Dauerlicht' },
  { id: 'pulse', name: 'Puls', hint: 'alle blitzen im Takt auf' },
  { id: 'alternate', name: 'Wechsel', hint: 'reihum, einer nach dem anderen' },
  { id: 'rotate', name: 'Kreisen', hint: 'Lichtpunkt läuft im Ring' },
];

export const DEFAULT_DISCS: DiscSettings = { mode: 'follow', color: '#ff0000', division: 1, intensity: 0.85 };

/** Kreis-Reihenfolge für „Wechsel“: oben links → oben rechts → unten rechts → unten links. */
const RING_ORDER = [0, 1, 3, 2];

export function sanitizeDiscs(input: unknown): DiscSettings {
  const d = (input && typeof input === 'object' ? input : {}) as Partial<DiscSettings>;
  return {
    mode: DISC_MODES.some((m) => m.id === d.mode) ? (d.mode as DiscMode) : DEFAULT_DISCS.mode,
    color: typeof d.color === 'string' ? d.color : DEFAULT_DISCS.color,
    division: typeof d.division === 'number' && d.division > 0 ? d.division : DEFAULT_DISCS.division,
    intensity: typeof d.intensity === 'number' ? clamp01(d.intensity) : DEFAULT_DISCS.intensity,
  };
}

/**
 * Schreibt die Teller-LEDs (0..1) in `acc` ab `offset` (in LEDs). `strip` sind die bereits
 * gemischten Strip-Farben (für „Folgen“), `color` die Teller-Farbe mit Masterfarbe.
 */
export function renderDiscs(
  acc: Float32Array,
  offset: number,
  discs: number,
  perDisc: number,
  s: DiscSettings,
  color: RGB,
  beat: number,
  bpm: number,
  strip: Float32Array,
  stripCount: number,
) {
  const put = (d: number, k: number, r: number, g: number, b: number) => {
    const o = (offset + d * perDisc + k) * 3;
    acc[o] = r * s.intensity;
    acc[o + 1] = g * s.intensity;
    acc[o + 2] = b * s.intensity;
  };
  const div = Math.max(0.0625, s.division);
  for (let d = 0; d < discs; d++) {
    for (let k = 0; k < perDisc; k++) {
      let a = 0;
      switch (s.mode) {
        case 'follow': {
          // Ein Viertel der Kette auf den Ring abbilden, je 6 LEDs gemittelt, etwas angehoben.
          const seg = stripCount / discs;
          const center = Math.floor(d * seg + ((k + 0.5) * seg) / perDisc);
          let r = 0;
          let g = 0;
          let b = 0;
          let n = 0;
          for (let i = Math.max(0, center - 3); i < Math.min(stripCount, center + 3); i++, n++) {
            r += strip[i * 3];
            g += strip[i * 3 + 1];
            b += strip[i * 3 + 2];
          }
          const boost = 1.4 / Math.max(1, n);
          put(d, k, clamp01(r * boost), clamp01(g * boost), clamp01(b * boost));
          continue;
        }
        case 'glow':
          a = 1;
          break;
        case 'pulse': {
          const ph = frac(beat / safeDivision(div, bpm));
          a = 0.06 + 0.94 * Math.pow(1 - ph, 3);
          break;
        }
        case 'alternate': {
          const step = Math.floor(beat / safeDivision(div, bpm));
          const ph = frac(beat / safeDivision(div, bpm));
          const on = RING_ORDER[((step % discs) + discs) % discs] === d;
          a = on ? 0.15 + 0.85 * Math.pow(1 - ph, 1.5) : 0.04;
          break;
        }
        case 'rotate': {
          // Linke Teller im Uhrzeigersinn, rechte gespiegelt; Kopf mit Schweif.
          const dir = d % 2 === 0 ? 1 : -1;
          const head = frac(beat / div);
          const pos = frac((dir > 0 ? k : perDisc - k) / perDisc);
          const dist = frac(head - pos);
          a = 0.05 + 0.95 * Math.pow(1 - dist, 4);
          break;
        }
        default:
          a = 0;
      }
      put(d, k, color[0] * a, color[1] * a, color[2] * a);
    }
  }
}
