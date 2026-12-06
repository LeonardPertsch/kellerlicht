import { describe, expect, it } from 'vitest';
import { DEFAULT_DISCS, DISC_MODES, type DiscSettings } from '../src/engine/discs';
import { LightEngine } from '../src/engine/engine';
import { makeLayer } from '../src/engine/layers';
import { builtinScenes } from '../src/engine/presets';

const base = { bpm: 120, time: 0, master: 1, blackout: false, holdFlash: false, holdStrobe: false };
const N = 300;
const PER = 12;
const disc = (f: Uint8Array, d: number) => f.slice((N + d * PER) * 3, (N + (d + 1) * PER) * 3);
const sum = (a: Uint8Array) => a.reduce((s, v) => s + v, 0);

describe('Teller', () => {
  it('LED-Bild hat 300 + 4 × 12 LEDs', () => {
    const e = new LightEngine(N, 4, PER);
    expect(e.render({ ...base, beat: 0, layers: [] }).length).toBe(348 * 3);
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

  it('Wechsel: auf jedem Schlag ist ein anderer Teller hell, im Kreis', () => {
    const e = new LightEngine(N, 4, PER);
    const s: DiscSettings = { mode: 'alternate', color: '#ff0000', division: 1, intensity: 1 };
    const brightest = (beat: number) => {
      const f = e.render({ ...base, beat, layers: [], discs: s });
      const sums = [0, 1, 2, 3].map((d) => sum(disc(f, d)));
      return sums.indexOf(Math.max(...sums));
    };
    expect([0, 1, 2, 3].map((b) => brightest(b + 0.01))).toEqual([0, 1, 3, 2]);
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
