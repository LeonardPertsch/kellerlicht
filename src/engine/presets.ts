import { DEFAULT_DISCS, type DiscSettings } from './discs';
import { makeLayer as L } from './layers';
import { INNERBLOOM } from './tracks/innerbloom';

export const PRESETS_PER_PAGE = 16;
import type { Scene } from './types';

/**
 * Ein schwacher Grundschein („Einfarbig“) wirkt auf echten LEDs viel heller als auf dem Bildschirm
 * und nimmt Lauf- und Blitzeffekten den Kontrast – er steht nur dort, wo er zum Look gehört.
 *
 * 64 fertige Looks, gestaltet in Rot (die Masterfarbe dreht sie in jede andere Farbe).
 * Je 16: ruhig, Party, Beauty (weiche Wellen mit Akzentfarben), Club (minimalistisch).
 * Club steht in der App vorne, liegt aber hinten in der Liste, damit gespeicherte Indizes gültig bleiben.
 * Danach (ab 64) die Track-Looks mit festem Ablauf.
 * Presets bleiben immer unverändert: laden, anpassen und unter „Eigene“ speichern.
 */
function looks(): Scene[] {
  return [
    // ---------- ruhig ----------
    {
      name: 'Neon Bar',
      layers: [
        L('solid', { color: '#ff0a0a', intensity: 0.7 }),
        L('wave', { color: '#ff2a2a', division: 16, size: 0.05, intensity: 0.3, blend: 'add' }),
      ],
    },
    {
      name: 'Glut',
      layers: [
        L('fire', { color: '#ff2400', color2: '#2a0000', division: 4, size: 0.5 }),
        L('sparkle', { color: '#ff6a20', division: 2, size: 0.12, intensity: 0.7 }),
      ],
    },
    {
      name: 'Lava',
      layers: [
        L('gradient', { color: '#4a0000', color2: '#ff2a00', division: 16, size: 0.35 }),
        L('wave', { color: '#ff5000', division: 8, size: 0.15, intensity: 0.35, blend: 'add' }),
      ],
    },
    {
      name: 'Atem',
      layers: [
        L('breathe', { color: '#ff0000', division: 8, size: 0.85 }),
        L('sparkle', { color: '#ff2000', division: 4, size: 0.06, intensity: 0.5 }),
      ],
    },
    {
      name: 'Tiefrot',
      layers: [
        L('gradient', { color: '#160000', color2: '#900000', division: 16, size: 0.1 }),
        L('comet', { color: '#ff0000', division: 16, size: 0.8, intensity: 0.8 }),
      ],
    },
    {
      name: 'Herzschlag',
      layers: [
        L('heartbeat', { color: '#ff0000', division: 2, size: 0.35, intensity: 0.9 }),
        L('fill', { color: '#b00000', division: 16, direction: 'out', intensity: 0.35, blend: 'add' }),
      ],
    },
    {
      name: 'Funkenregen',
      layers: [
        L('sparkle', { color: '#ff2a00', division: 1, size: 0.45 }),
        L('sparkle', { color: '#ffc8b0', division: 2, size: 0.04, intensity: 0.8 }),
      ],
    },
    {
      name: 'Komet',
      layers: [
        L('comet', { color: '#ff0000', division: 4, size: 0.45 }),
        L('comet', { color: '#ff3000', division: 8, size: 0.25, direction: 'rev', intensity: 0.8, blend: 'add' }),
      ],
    },
    {
      name: 'Kerze',
      layers: [
        L('fire', { color: '#ff3a00', color2: '#200000', division: 8, size: 0.3, intensity: 0.6 }),
        L('sparkle', { color: '#ff8a40', division: 8, size: 0.03, intensity: 0.5 }),
      ],
    },
    {
      name: 'Abendrot',
      layers: [L('gradient', { color: '#600000', color2: '#ff5a00', division: 16, size: 0.15 })],
    },
    {
      name: 'Nebel',
      layers: [
        L('wave', { color: '#800000', division: 16, size: 0.05 }),
        L('wave', { color: '#ff1a1a', division: 16, size: 0.2, direction: 'rev', intensity: 0.4, blend: 'add' }),
      ],
    },
    {
      name: 'Glühwurm',
      layers: [
        L('sparkle', { color: '#ff3000', division: 4, size: 0.08 }),
        L('sparkle', { color: '#ffc8b0', division: 8, size: 0.02, intensity: 0.6 }),
      ],
    },
    {
      name: 'Gezeiten',
      layers: [
        L('solid', { color: '#ff0000', intensity: 0.2 }),
        L('fill', { color: '#ff0000', division: 16, direction: 'out', intensity: 0.8 }),
      ],
    },
    {
      name: 'Pulsader',
      layers: [
        L('solid', { color: '#ff0000', intensity: 0.18 }),
        L('comet', { color: '#ff0000', division: 2, size: 0.3, intensity: 0.7 }),
      ],
    },
    {
      name: 'Dämmerung',
      layers: [
        L('breathe', { color: '#ff0000', division: 16, size: 0.5, intensity: 0.6 }),
        L('wave', { color: '#ff4000', division: 16, size: 0.1, intensity: 0.3, blend: 'add' }),
      ],
    },
    {
      name: 'Glimmen',
      layers: [
        L('solid', { color: '#ff0000', intensity: 0.25 }),
        L('sparkle', { color: '#ff0000', division: 2, size: 0.3, intensity: 0.5 }),
      ],
    },
    // ---------- Party ----------
    {
      name: 'Scanner',
      layers: [
        L('scanner', { color: '#ff0000', division: 2, size: 0.12 }),
        L('scanner', { color: '#ff2000', division: 2, size: 0.4, intensity: 0.35, blend: 'add' }),
      ],
    },
    {
      name: 'Doppel-Lauf',
      layers: [
        L('runner', { color: '#ff0000', division: 2, size: 0.12 }),
        L('runner', { color: '#ff3a00', division: 2, size: 0.12, direction: 'rev', blend: 'add' }),
      ],
    },
    {
      name: 'Puls Mitte',
      layers: [
        L('fill', { color: '#ff0000', division: 4, direction: 'out' }),
        L('beatflash', { color: '#ff0000', division: 1, size: 0.2, intensity: 0.4 }),
      ],
    },
    {
      name: 'Rote Welle',
      layers: [
        L('wave', { color: '#ff0000', division: 4, size: 0.3 }),
        L('wave', { color: '#ff0060', division: 8, size: 0.15, direction: 'rev', intensity: 0.6, blend: 'add' }),
      ],
    },
    {
      name: 'Chase 1/8',
      layers: [
        L('chase', { color: '#ff0000', division: 0.5, size: 0.15 }),
        L('beatflash', { color: '#ff0000', division: 4, size: 0.5, intensity: 0.6 }),
      ],
    },
    {
      name: 'Gewitter',
      layers: [
        L('segments', { color: '#ff0000', division: 0.5, size: 0.5 }),
        L('beatflash', { color: '#ff4040', division: 4, size: 0.3, intensity: 0.5 }),
      ],
    },
    {
      name: 'Rave Rot',
      layers: [
        L('breathe', { color: '#ff0000', division: 8, size: 0.6, intensity: 0.3 }),
        L('chase', { color: '#ff0000', division: 0.5, size: 0.2 }),
        L('segments', { color: '#ff2a2a', division: 1, size: 0.35, intensity: 0.7 }),
        L('beatflash', { color: '#ff0000', division: 4, size: 0.5 }),
      ],
    },
    {
      name: 'Drop',
      layers: [
        L('fill', { color: '#ff0000', division: 4, direction: 'out' }),
        L('strobe', { color: '#ff1a1a', division: 0.5, intensity: 0.9 }),
      ],
    },
    {
      name: 'Stroboskop',
      layers: [
        L('strobe', { color: '#ff0000', division: 0.25, intensity: 0.9 }),
      ],
    },
    {
      name: 'Ping-Pong',
      layers: [
        L('scanner', { color: '#ff0000', division: 1, size: 0.08 }),
        L('scanner', { color: '#ff3000', division: 1, size: 0.08, direction: 'rev', blend: 'add' }),
      ],
    },
    {
      name: 'Lauffeuer',
      layers: [
        L('fire', { color: '#ff2400', color2: '#200000', division: 2, size: 0.6 }),
        L('runner', { color: '#ff6000', division: 1, size: 0.15, blend: 'add' }),
      ],
    },
    {
      name: 'Bassdrum',
      layers: [
        L('beatflash', { color: '#ff0000', division: 1, size: 0.25 }),
        L('fill', { color: '#ff0000', division: 1, direction: 'out', intensity: 0.6, blend: 'add' }),
      ],
    },
    {
      name: 'Treppe',
      layers: [
        L('fill', { color: '#ff0000', division: 2 }),
        L('chase', { color: '#ff3a3a', division: 0.25, size: 0.05, intensity: 0.5, blend: 'add' }),
      ],
    },
    {
      name: 'Laser',
      layers: [
        L('comet', { color: '#ff0000', division: 0.5, size: 0.1 }),
        L('comet', { color: '#ff2000', division: 1, size: 0.1, direction: 'rev', blend: 'add' }),
      ],
    },
    {
      name: 'Funkensturm',
      layers: [
        L('sparkle', { color: '#ff1a00', division: 0.25, size: 0.6 }),
        L('beatflash', { color: '#ff0000', division: 4, size: 0.4, intensity: 0.5 }),
      ],
    },
    {
      name: 'Finale',
      layers: [
        L('wave', { color: '#ff0000', division: 1, size: 0.5 }),
        L('segments', { color: '#ff2a2a', division: 0.25, size: 0.6, intensity: 0.6, blend: 'add' }),
        L('beatflash', { color: '#ff0000', division: 2, size: 0.3 }),
      ],
    },
    // ---------- Beauty ----------
    {
      name: 'Polarlicht',
      layers: [L('aurora', { color: '#ff0000', color2: '#ff0090', division: 16, size: 0.4 })],
    },
    {
      name: 'Rosenquarz',
      layers: [
        L('colorwave', { color: '#ff0030', color2: '#ff80b0', division: 16, size: 0.2 }),
        L('sparkle', { color: '#ffd0e0', division: 4, size: 0.05, intensity: 0.5 }),
      ],
    },
    {
      name: 'Brandung',
      layers: [
        L('surf', { color: '#c00000', color2: '#ffc8b0', division: 4, size: 0.2, direction: 'in' }),
      ],
    },
    {
      name: 'Perlmutt',
      layers: [L('shimmer', { color: '#ff1a1a', color2: '#ffd8c8', division: 8, size: 0.3 })],
    },
    {
      name: 'Sonnenwind',
      layers: [L('aurora', { color: '#ff2a00', color2: '#ff9a20', division: 8, size: 0.6 })],
    },
    {
      name: 'Koralle',
      layers: [
        L('colorwave', { color: '#ff2400', color2: '#ff5a80', division: 8, size: 0.4 }),
        L('wave', { color: '#ff8060', division: 16, size: 0.1, direction: 'rev', intensity: 0.3, blend: 'add' }),
      ],
    },
    {
      name: 'Lavalampe',
      layers: [
        L('colorwave', { color: '#800000', color2: '#ff3000', division: 16, size: 0 }),
        L('aurora', { color: '#ff0000', color2: '#ff6a00', division: 16, size: 0.2, intensity: 0.7, blend: 'add' }),
      ],
    },
    {
      name: 'Kirschblüte',
      layers: [
        L('shimmer', { color: '#ff0040', color2: '#ff90c0', division: 16, size: 0.2 }),
        L('sparkle', { color: '#ffffff', division: 8, size: 0.03, intensity: 0.6 }),
      ],
    },
    {
      name: 'Strömung',
      layers: [
        L('surf', { color: '#ff0000', color2: '#ff60a0', division: 8, size: 0.4, direction: 'fwd' }),
        L('surf', { color: '#ff0000', color2: '#ff60a0', division: 8, size: 0.4, direction: 'rev', intensity: 0.6, blend: 'add' }),
      ],
    },
    {
      name: 'Glut & Gold',
      layers: [
        L('aurora', { color: '#ff1a00', color2: '#ffb040', division: 8, size: 0.5 }),
        L('sparkle', { color: '#ffd080', division: 2, size: 0.08, intensity: 0.6 }),
      ],
    },
    {
      name: 'Nordlicht',
      layers: [L('aurora', { color: '#ff0000', color2: '#a000ff', division: 16, size: 0.3 })],
    },
    {
      name: 'Herzwelle',
      layers: [
        L('colorwave', { color: '#ff0000', color2: '#ff0080', division: 4, size: 0.3 }),
        L('heartbeat', { color: '#ff4060', division: 4, size: 0.3, intensity: 0.4 }),
      ],
    },
    {
      name: 'Seide',
      layers: [
        L('colorwave', { color: '#c00000', color2: '#ff4040', division: 16, size: 0.1 }),
        L('shimmer', { color: '#ff0000', color2: '#ffc8b0', division: 8, size: 0.5, intensity: 0.5, blend: 'add' }),
      ],
    },
    {
      name: 'Flammen',
      layers: [
        L('fire', { color: '#ff2400', color2: '#200000', division: 4, size: 0.4 }),
        L('surf', { color: '#ff2400', color2: '#ffb040', division: 2, size: 0.5, direction: 'out', intensity: 0.7, blend: 'add' }),
      ],
    },
    {
      name: 'Wellenreiter',
      layers: [
        L('surf', { color: '#ff0000', color2: '#ffffff', division: 1, size: 0.2, direction: 'in' }),
        L('beatflash', { color: '#ff0040', division: 4, size: 0.4, intensity: 0.3 }),
      ],
    },
    {
      name: 'Abendglühen',
      layers: [
        L('gradient', { color: '#400000', color2: '#ff3000', division: 16, size: 0.2 }),
        L('colorwave', { color: '#ff0000', color2: '#ff60a0', division: 8, size: 0.2, intensity: 0.5, blend: 'add' }),
      ],
    },
    // ---------- Club (minimalistisch: wenig auf einmal, viel Dunkel, klare Akzente) ----------
    { name: 'Rotlicht', layers: [L('solid', { color: '#ff0000', intensity: 0.35 })] },
    { name: 'Langsam', layers: [L('breathe', { color: '#ff0000', division: 16, size: 0.95, intensity: 0.8 })] },
    { name: 'Kick', layers: [L('beatflash', { color: '#ff0000', division: 1, size: 0.15 })] },
    { name: 'Nur Teller', layers: [] },
    { name: 'Scan', layers: [L('scanner', { color: '#ff0000', division: 8, size: 0.06 })] },
    { name: 'Punkt', layers: [L('runner', { color: '#ff0000', division: 16, size: 0, intensity: 0.9 })] },
    { name: 'Blöcke', layers: [L('blocks', { color: '#ff0000', division: 1, size: 0.2 })] },
    { name: 'Halbtakt', layers: [L('beatflash', { color: '#ff0000', division: 2, size: 0.4 })] },
    { name: 'Mitte', layers: [L('blocks', { color: '#ff0000', division: 1, size: 0.2, direction: 'out' })] },
    { name: 'Taktblitz', layers: [L('beatflash', { color: '#ff2a10', division: 4, size: 0.05 })] },
    { name: 'Funke', layers: [L('sparkle', { color: '#ff1a00', division: 2, size: 0.03 })] },
    { name: 'Pendel', layers: [L('scanner', { color: '#ff0000', division: 4, size: 0.25 })] },
    { name: 'Lauf', layers: [L('runner', { color: '#ff0000', division: 1, size: 0.04 })] },
    { name: 'Schatten', layers: [L('solid', { color: '#ff0000', intensity: 0.1 })] },
    { name: 'Wechsel', layers: [L('blocks', { color: '#ff0000', division: 2, size: 0 })] },
    { name: 'Doppelkick', layers: [L('beatflash', { color: '#ff0000', division: 0.5, size: 0.1, intensity: 0.8 })] },
    // ---------- Tracks (Looks mit festem Ablauf für ein bestimmtes Lied, an der passenden Stelle drücken) ----------
    {
      // RÜFÜS DU SOL – Innerbloom: bei −3:51,7 drücken (Takt 176.3 in rekordbox). Kette atmet dunkelrot im Takt,
      // bei jedem Synth-Schrei leuchtet ein Teller auf (reihum), dazwischen Ruhe.
      name: 'Innerbloom',
      layers: [L('breathe', { color: '#ff0000', division: 4, size: 0.5, intensity: 0.25 })],
      track: INNERBLOOM,
    },
  ];
}

/** Teller pro Seite (ruhig, Party, Beauty, Club) und Abweichungen für einzelne Looks. */
const PAGE_DISCS: Partial<DiscSettings>[] = [
  { mode: 'follow' },
  { mode: 'alternate', division: 1 },
  { mode: 'follow' },
  { mode: 'off' },
  { mode: 'off' },
];

const DISC_LOOKS: Record<string, Partial<DiscSettings>> = {
  // ruhig
  'Neon Bar': { mode: 'glow', color: '#ff0a0a', intensity: 0.7 },
  Herzschlag: { mode: 'pulse', division: 2 },
  Kerze: { mode: 'glow', color: '#ff3a00', intensity: 0.4 },
  Glühwurm: { mode: 'rotate', division: 8, intensity: 0.5 },
  Komet: { mode: 'rotate', division: 4 },
  // Party
  Scanner: { mode: 'rotate', division: 2 },
  'Doppel-Lauf': { mode: 'rotate', division: 1 },
  'Puls Mitte': { mode: 'pulse', division: 1 },
  'Rote Welle': { mode: 'follow' },
  'Chase 1/8': { mode: 'alternate', division: 0.5 },
  Gewitter: { mode: 'alternate', division: 0.5 },
  Drop: { mode: 'pulse', division: 0.5 },
  Stroboskop: { mode: 'pulse', division: 0.25 },
  Lauffeuer: { mode: 'rotate', division: 1 },
  Bassdrum: { mode: 'pulse', division: 1 },
  Treppe: { mode: 'alternate', division: 0.5 },
  Laser: { mode: 'rotate', division: 0.5 },
  Funkensturm: { mode: 'alternate', division: 0.25 },
  Finale: { mode: 'pulse', division: 1 },
  // Beauty
  Brandung: { mode: 'rotate', division: 4, color: '#ffc8b0', intensity: 0.6 },
  Perlmutt: { mode: 'glow', color: '#ffd8c8', intensity: 0.5 },
  Herzwelle: { mode: 'pulse', division: 4 },
  Wellenreiter: { mode: 'alternate', division: 1 },
  Kirschblüte: { mode: 'rotate', division: 16, color: '#ff90c0', intensity: 0.6 },
  'Glut & Gold': { mode: 'glow', color: '#ffb040', intensity: 0.5 },
  // Club
  Rotlicht: { mode: 'glow', intensity: 0.35 },
  Langsam: { mode: 'breathe', division: 16, intensity: 0.6 },
  'Nur Teller': { mode: 'pulse', division: 1 },
  Scan: { mode: 'dot', division: 8, intensity: 0.7 },
  Blöcke: { mode: 'alternate', division: 1 },
  Halbtakt: { mode: 'sides', division: 2 },
  Mitte: { mode: 'rows', division: 1 },
  Taktblitz: { mode: 'pulse', division: 4 },
  Pendel: { mode: 'pingpong', division: 1 },
  Lauf: { mode: 'alternate', division: 1 },
  Schatten: { mode: 'dot', division: 16, intensity: 0.5 },
  Wechsel: { mode: 'sides', division: 2 },
  Doppelkick: { mode: 'cross', division: 0.5 },
};

export function builtinScenes(): Scene[] {
  return looks().map((scene, i) => ({
    ...scene,
    discs: { ...DEFAULT_DISCS, ...PAGE_DISCS[Math.floor(i / PRESETS_PER_PAGE)], ...DISC_LOOKS[scene.name] },
  }));
}

/** Einmal berechnet – Presets ändern sich nie. */
export const PRESETS: Scene[] = builtinScenes();
