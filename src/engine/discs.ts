import { clamp01, frac, hash2 } from './fx';
import { safeDivision, strobeOn } from './safety';
import type { RGB } from './types';

/**
 * Die 4 Teller an der DJ-Wand: je ein Ring aus 12 LEDs.
 * Reihenfolge im LED-Bild nach den 300 Strip-LEDs: Teller 0 oben links, 1 oben rechts,
 * 2 unten links, 3 unten rechts; im Ring LED 0 oben (12 Uhr), dann im Uhrzeigersinn.
 */
export type DiscMode =
  | 'off'
  | 'follow'
  | 'glow'
  | 'breathe'
  | 'pulse'
  | 'alternate'
  | 'sides'
  | 'rows'
  | 'cross'
  | 'rotate'
  | 'sparkle'
  | 'strobe';

export interface DiscSettings {
  mode: DiscMode;
  color: string;
  /** Tempo in Beats (wie bei den Effekten). */
  division: number;
  intensity: number;
}

export const DISC_MODES: { id: DiscMode; name: string; hint: string; timed: boolean }[] = [
  { id: 'off', name: 'Aus', hint: 'Teller dunkel', timed: false },
  { id: 'follow', name: 'Folgen', hint: 'jeder Teller zeigt ein Viertel der Kette', timed: false },
  { id: 'glow', name: 'Glühen', hint: 'ruhiges Dauerlicht', timed: false },
  { id: 'breathe', name: 'Atmen', hint: 'alle werden langsam hell und dunkel', timed: true },
  { id: 'pulse', name: 'Puls', hint: 'alle blitzen im Takt auf', timed: true },
  { id: 'alternate', name: 'Wechsel', hint: 'reihum, einer nach dem anderen', timed: true },
  { id: 'sides', name: 'Seiten', hint: 'links und rechts im Wechsel', timed: true },
  { id: 'rows', name: 'Reihen', hint: 'obere und untere Reihe im Wechsel', timed: true },
  { id: 'cross', name: 'Kreuz', hint: 'diagonale Paare im Wechsel', timed: true },
  { id: 'rotate', name: 'Kreisen', hint: 'Lichtpunkt läuft im Ring', timed: true },
  { id: 'sparkle', name: 'Funkeln', hint: 'einzelne LEDs blitzen zufällig im Takt', timed: true },
  { id: 'strobe', name: 'Blitz', hint: 'alle Teller als Strobe (max. 10 Hz)', timed: true },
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
        case 'breathe': {
          const ph = frac(beat / div);
          a = 0.06 + 0.94 * (0.5 - 0.5 * Math.cos(2 * Math.PI * ph));
          break;
        }
        case 'sides':
        case 'rows':
        case 'cross': {
          // Zwei Paare im Wechsel: links/rechts, oben/unten oder diagonal.
          const sd = safeDivision(div, bpm);
          const step = Math.floor(beat / sd);
          const ph = frac(beat / sd);
          const group = s.mode === 'sides' ? d % 2 : s.mode === 'rows' ? (d < 2 ? 0 : 1) : d === 0 || d === 3 ? 0 : 1;
          a = group === ((step % 2) + 2) % 2 ? 0.15 + 0.85 * Math.pow(1 - ph, 1.5) : 0.04;
          break;
        }
        case 'sparkle': {
          const i = d * perDisc + k;
          const t = beat / div + Math.floor(hash2(i, 5) * 4) / 4;
          a = hash2(i, Math.floor(t)) < 0.3 ? Math.pow(1 - frac(t), 2) : 0.03;
          break;
        }
        case 'strobe':
          a = strobeOn(beat, bpm, div) ? 1 : 0;
          break;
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
