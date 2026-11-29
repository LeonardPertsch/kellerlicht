import { applyMasterHex, masterById } from '../engine/masterColor';
import { useStore } from '../state/store';

/** Farbfelder in Rot-Variante – angezeigt und gerendert werden sie in der Masterfarbe. */
export const SWATCHES = [
  { hex: '#ff0000', name: 'Rot' },
  { hex: '#c00000', name: 'Tiefrot' },
  { hex: '#600000', name: 'Dunkelrot' },
  { hex: '#ff2400', name: 'Feuer' },
  { hex: '#ff5a00', name: 'Orange' },
  { hex: '#ff0040', name: 'Kirsch' },
  { hex: '#ff0090', name: 'Pink' },
  { hex: '#a000ff', name: 'Violett' },
  { hex: '#1e3cff', name: 'Blau' },
  { hex: '#ffc8b0', name: 'Warmweiß' },
  { hex: '#ffffff', name: 'Weiß' },
  { hex: '#000000', name: 'Aus' },
];

/** Anzeigefarbe für UI-Markierungen: dunkle Farben auf volle Helligkeit ziehen. */
export function tint(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#ff2a2a';
  const n = parseInt(m[1], 16);
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const max = Math.max(...rgb);
  if (max === 0) return '#55555c';
  return `#${rgb.map((v) => Math.round((v / max) * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** Farbe so, wie sie mit der aktuellen Masterfarbe tatsächlich leuchtet. */
export function useShow() {
  const m = masterById(useStore((s) => s.masterColor));
  return (hex: string) => applyMasterHex(hex, m);
}
