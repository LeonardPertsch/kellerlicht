import type { Direction, LayerBuffer, RGB } from './types';

export const frac = (x: number) => x - Math.floor(x);
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Position einer LED (0..1) in Effekt-Koordinaten gemäß Richtung. */
export function coord(x: number, dir: Direction): number {
  switch (dir) {
    case 'rev':
      return 1 - x;
    case 'out':
      return Math.abs(x - 0.5) * 2;
    case 'in':
      return 1 - Math.abs(x - 0.5) * 2;
    default:
      return x;
  }
}

/** LED-Mittelpunkt i als 0..1. */
export const pos = (i: number, n: number) => (i + 0.5) / n;

export function put(out: LayerBuffer, i: number, c: RGB, a: number) {
  const o = i * 3;
  out.rgb[o] = c[0];
  out.rgb[o + 1] = c[1];
  out.rgb[o + 2] = c[2];
  out.a[i] = a;
}

export function putMix(out: LayerBuffer, i: number, c1: RGB, c2: RGB, t: number, a: number) {
  const o = i * 3;
  out.rgb[o] = c1[0] + (c2[0] - c1[0]) * t;
  out.rgb[o + 1] = c1[1] + (c2[1] - c1[1]) * t;
  out.rgb[o + 2] = c1[2] + (c2[2] - c1[2]) * t;
  out.a[i] = a;
}

/** Deterministischer Hash zweier Ganzzahlen → 0..1 (gleiches Ergebnis bei gleichem Beat). */
export function hash2(a: number, b: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x9e3779b9, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function hsv(h: number, s: number, v: number): RGB {
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  switch (((i % 6) + 6) % 6) {
    case 0: return [v, t, p];
    case 1: return [q, v, p];
    case 2: return [p, v, t];
    case 3: return [p, q, v];
    case 4: return [t, p, v];
    default: return [v, p, q];
  }
}

export function hexToRgb(hex: string): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [1, 0, 0];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function rgbToHex([r, g, b]: RGB): string {
  const h = (v: number) => Math.round(clamp01(v) * 255).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function rgbToHue([r, g, b]: RGB): number {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return h / 6;
}

export function rgbToHsv([r, g, b]: RGB): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return [rgbToHue([r, g, b]), max === 0 ? 0 : (max - min) / max, max];
}

/** Glattes 1D-Rauschen (Value Noise), 0..1 – für Flackern und fließende Farbschleier. */
export function noise(x: number, seed: number) {
  const i = Math.floor(x);
  const f = x - i;
  const t = f * f * (3 - 2 * f);
  const a = hash2(i, seed);
  return a + (hash2(i + 1, seed) - a) * t;
}
