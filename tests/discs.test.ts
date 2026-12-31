import { describe, expect, it } from 'vitest';
import { DEFAULT_DISCS, DISC_MODES, type DiscSettings } from '../src/engine/discs';
import { LightEngine } from '../src/engine/engine';
import { makeLayer } from '../src/engine/layers';
import { builtinScenes } from '../src/engine/presets';
import { DISCS, STRIP } from '../src/config/basement';

const base = { bpm: 120, time: 0, master: 1, blackout: false, holdFlash: false, holdStrobe: false };
const N = STRIP.ledCount;
const PER = DISCS.ledsPerDisc;
const disc = (f: Uint8Array, d: number) => f.slice((N + d * PER) * 3, (N + (d + 1) * PER) * 3);
const sum = (a: Uint8Array) => a.reduce((s, v) => s + v, 0);

describe('Teller', () => {
  it('LED-Bild hat 300 + 4 × 16 LEDs', () => {
    const e = new LightEngine(N, 4, PER);
    expect(e.render({ ...base, beat: 0, layers: [] }).length).toBe((300 + 4 * 16) * 3);
  });

  it('jeder Modus bleibt im Wertebereich', () => {
    const e = new LightEngine(N, 4, PER);
    for (const m of DISC_MODES) {
      for (const beat of [0, 0.3, 1.7, 999.9]) {
        const f = e.render({ ...base, beat, layers: [makeLayer('wave')], discs: { ...DEFAULT_DISCS, mode: m.id } });
        for (const v of f) expect(v >= 0 && v <= 255).toBe(true);
      }
    }
  });

  it('Aus = dunkel, Glühen = alle gleich hell', () => {
    const e = new LightEngine(N, 4, PER);
    const off = e.render({ ...base, beat: 0, layers: [], discs: { ...DEFAULT_DISCS, mode: 'off' } });
    expect(sum(off.slice(N * 3))).toBe(0);
    const glow = e.render({ ...base, beat: 0, layers: [], discs: { mode: 'glow', color: '#ff0000', division: 1, intensity: 1 } });
    for (let d = 0; d < 4; d++) expect(disc(glow, d)[0]).toBe(255);
  });

  it('Lauf: auf jedem Schlag ist der nächste Teller hell, von links nach rechts', () => {
    const e = new LightEngine(N, 4, PER);
    const s: DiscSettings = { mode: 'alternate', color: '#ff0000', division: 1, intensity: 1 };
    const brightest = (beat: number) => {
      const f = e.render({ ...base, beat, layers: [], discs: s });
      const sums = [0, 1, 2, 3].map((d) => sum(disc(f, d)));
      return sums.indexOf(Math.max(...sums));
    };
    expect([0, 1, 2, 3, 4].map((b) => brightest(b + 0.01))).toEqual([0, 1, 2, 3, 0]);
  });

  it('Hin & her: ein Teller wandert links → rechts → links, die anderen bleiben dunkel', () => {
    const e = new LightEngine(N, 4, PER);
    const s: DiscSettings = { mode: 'pingpong', color: '#ff0000', division: 1, intensity: 1 };
    const lit = (beat: number) => {
      const f = e.render({ ...base, beat, layers: [], discs: s });
      return [0, 1, 2, 3].filter((d) => sum(disc(f, d)) > 0);
    };
    expect([0, 1, 2, 3, 4, 5, 6].map((b) => lit(b + 0.01))).toEqual([[0], [1], [2], [3], [2], [1], [0]]);
  });

  it('Punkt: pro Teller leuchten höchstens zwei benachbarte LEDs', () => {
    const e = new LightEngine(N, 4, PER);
    const s: DiscSettings = { mode: 'dot', color: '#ff0000', division: 4, intensity: 1 };
    for (const beat of [0, 0.37, 1.9, 3.2]) {
      const f = e.render({ ...base, beat, layers: [], discs: s });
      for (let d = 0; d < 4; d++) {
        const on = disc(f, d).filter((v, i) => i % 3 === 0 && v > 0).length;
        expect(on).toBeGreaterThan(0);
        expect(on).toBeLessThanOrEqual(2);
      }
    }
  });

  it('Folgen übernimmt die Farbe der Kette', () => {
    const e = new LightEngine(N, 4, PER);
    const f = e.render({ ...base, beat: 0, layers: [makeLayer('solid', { color: '#0000ff' })], discs: { ...DEFAULT_DISCS, mode: 'follow', intensity: 1 } });
    const d0 = disc(f, 0);
    expect(d0[2]).toBe(255);
    expect(d0[0]).toBe(0);
  });

  it('Blackout und Master gelten auch für die Teller', () => {
    const e = new LightEngine(N, 4, PER);
    const glow: DiscSettings = { mode: 'glow', color: '#ff0000', division: 1, intensity: 1 };
    expect(sum(e.render({ ...base, beat: 0, layers: [], discs: glow, blackout: true }))).toBe(0);
    expect(disc(e.render({ ...base, beat: 0, layers: [], discs: glow, master: 0.5 }), 0)[0]).toBe(128);
  });

  it('alle Presets bringen Teller-Einstellungen mit', () => {
    for (const scene of builtinScenes()) expect(scene.discs?.mode).toBeTruthy();
  });
});

describe('Ausgänge für zwei ESP32', () => {
  it('Kette und Teller sind getrennte, lückenlose Abschnitte', async () => {
    const { OUTPUTS } = await import('../src/config/basement');
    const { slice } = await import('../src/engine/output');
    const e = new LightEngine(N, 4, PER);
    const f = e.render({ ...base, beat: 0, layers: [makeLayer('solid', { color: '#0000ff' })], discs: { mode: 'glow', color: '#ff0000', division: 1, intensity: 1 } });
    const [strip, discs] = OUTPUTS;
    expect(strip.from + strip.count).toBe(discs.from);
    expect((discs.from + discs.count) * 3).toBe(f.length);
    expect(slice(f, strip).length).toBe(300 * 3);
    expect(Array.from(slice(f, strip).slice(0, 3))).toEqual([0, 0, 255]);
    expect(Array.from(slice(f, discs).slice(0, 3))).toEqual([255, 0, 0]);
  });
});

describe('Teller-Flash', () => {
  it('blitzt den gewählten Teller auf und blendet in einem Takt aus, nur dieser eine', () => {
    const e = new LightEngine(N, 4, PER);
    const off: DiscSettings = { mode: 'off', color: '#ff0000', division: 1, intensity: 1 };
    const at = (beat: number, disc: number) => e.render({ ...base, beat, layers: [], discs: off, discFlash: { disc, start: 100 } });
    const levels = (f: Uint8Array) => [0, 1, 2, 3].map((d) => sum(disc(f, d)));
    expect(levels(at(100.05, 2))).toEqual([0, 0, 255 * PER, 0]);
    const mid = levels(at(102, 2));
    expect(mid[2]).toBeGreaterThan(0);
    expect(mid[2]).toBeLessThan(255 * PER / 2);
    expect(levels(at(104.01, 2))).toEqual([0, 0, 0, 0]);
    expect(levels(at(99.9, 2))).toEqual([0, 0, 0, 0]);
  });
});
