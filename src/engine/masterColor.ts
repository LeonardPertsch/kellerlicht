import { frac, hexToRgb, hsv, rgbToHex, rgbToHsv } from './fx';
import type { RGB } from './types';

/**
 * Masterfarbe: Alle Looks sind in Rot gestaltet. Die Masterfarbe dreht jeden Farbton um denselben
 * Betrag (Rot → Masterfarbe) und kann die Sättigung senken (Weiß). Gespeichert wird immer die
 * Rot-Variante – ein Look passt dadurch zu jeder Masterfarbe.
 */
export interface MasterColor {
  id: string;
  name: string;
  /** Farbton-Verschiebung 0..1 (0 = Rot bleibt Rot). */
  hue: number;
  /** Faktor auf die Sättigung (1 = unverändert). */
  sat: number;
}

export const MASTER_COLORS: MasterColor[] = [
  { id: 'red', name: 'Rot', hue: 0, sat: 1 },
  { id: 'orange', name: 'Orange', hue: 0.07, sat: 1 },
  { id: 'yellow', name: 'Gelb', hue: 0.14, sat: 1 },
  { id: 'green', name: 'Grün', hue: 0.33, sat: 1 },
  { id: 'cyan', name: 'Türkis', hue: 0.5, sat: 1 },
  { id: 'blue', name: 'Blau', hue: 0.64, sat: 1 },
  { id: 'violet', name: 'Violett', hue: 0.76, sat: 1 },
  { id: 'pink', name: 'Pink', hue: 0.9, sat: 1 },
  { id: 'white', name: 'Weiß', hue: 0.07, sat: 0.12 },
];

export const masterById = (id: string) => MASTER_COLORS.find((m) => m.id === id) ?? MASTER_COLORS[0];

export function applyMaster(rgb: RGB, m: MasterColor): RGB {
  if (m.hue === 0 && m.sat === 1) return rgb;
  const [h, s, v] = rgbToHsv(rgb);
  return hsv(frac(h + m.hue), s * m.sat, v);
}

export const applyMasterHex = (hex: string, m: MasterColor) => rgbToHex(applyMaster(hexToRgb(hex), m));
