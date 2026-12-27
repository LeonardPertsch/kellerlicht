import { describe, expect, it } from 'vitest';
import { EFFECT_LIST } from '../src/engine/effects';
import { LightEngine } from '../src/engine/engine';
import { makeLayer } from '../src/engine/layers';
import { builtinScenes } from '../src/engine/presets';

const base = { bpm: 120, time: 0, master: 1, blackout: false, holdFlash: false, holdStrobe: false };

describe('Engine', () => {
  it('jeder Effekt rendert ohne NaN und im Wertebereich', () => {
    const e = new LightEngine(300);
    for (const def of EFFECT_LIST) {
      for (const beat of [0, 0.37, 3.99, 1000.5]) {
        const f = e.render({ ...base, beat, layers: [makeLayer(def.id)] });
        expect(f.length).toBe(900);
        for (const v of f) expect(Number.isFinite(v) && v >= 0 && v <= 255).toBe(true);
      }
    }
  });

  it('Blackout hat Vorrang vor allem, auch vor Flash', () => {
    const e = new LightEngine(300);
    const f = e.render({ ...base, beat: 0, blackout: true, holdFlash: true, layers: [makeLayer('solid')] });
    expect(f.every((v) => v === 0)).toBe(true);
  });

  it('Flash halten macht alles weiß, Master skaliert', () => {
    const e = new LightEngine(300);
    const f = e.render({ ...base, beat: 0, master: 0.5, holdFlash: true, layers: [] });
    expect(f.every((v) => v === 128)).toBe(true);
  });

  it('Überdecken mit voller Deckkraft ersetzt, Addieren summiert', () => {
    const e = new LightEngine(10);
    const red = makeLayer('solid', { color: '#800000' });
    const over = makeLayer('solid', { color: '#000080', blend: 'over' });
    expect(Array.from(e.render({ ...base, beat: 0, layers: [red, over] }).slice(0, 3))).toEqual([0, 0, 128]);
    const add = makeLayer('solid', { color: '#000080', blend: 'add' });
    expect(Array.from(e.render({ ...base, beat: 0, layers: [red, add] }).slice(0, 3))).toEqual([128, 0, 128]);
  });

  it('alle Presets sind überwiegend rot (Rot ist der stärkste Kanal)', () => {
    const e = new LightEngine(300);
    for (const scene of builtinScenes()) {
      if (scene.layers.length === 0) continue; // „Nur Teller“: Kette bleibt dunkel
      let r = 0;
      let gb = 0;
      for (let b = 0; b < 8; b += 0.25) {
        const f = e.render({ ...base, beat: b, layers: scene.layers });
        for (let i = 0; i < f.length; i += 3) {
          r += f[i];
          gb += f[i + 1] + f[i + 2];
        }
      }
      expect(r).toBeGreaterThan(gb * 0.75);
    }
  });
});

describe('Masterfarbe und Übergang', () => {
  it('Masterfarbe Blau macht aus Rot Blau, Weiß entsättigt', async () => {
    const { masterById } = await import('../src/engine/masterColor');
    const e = new LightEngine(4);
    const layers = [makeLayer('solid', { color: '#ff0000' })];
    const blue = e.render({ ...base, beat: 0, layers, masterColor: masterById('blue') });
    expect(blue[2]).toBe(255);
    expect(blue[0]).toBeLessThan(80);
    const white = e.render({ ...base, beat: 0, layers, masterColor: masterById('white') });
    expect(Math.min(white[0], white[1], white[2])).toBeGreaterThan(200);
    const red = e.render({ ...base, beat: 0, layers, masterColor: masterById('red') });
    expect(Array.from(red.slice(0, 3))).toEqual([255, 0, 0]);
  });

  it('Übergang blendet alten und neuen Look und endet exakt beim neuen', () => {
    const e = new LightEngine(4);
    const from = [makeLayer('solid', { color: '#000000' })];
    const to = [makeLayer('solid', { color: '#ff0000' })];
    const mid = e.render({ ...base, beat: 0, layers: to, fade: { layers: from, t: 0.5 } });
    expect(mid[0]).toBe(128);
    const done = e.render({ ...base, beat: 0, layers: to, fade: { layers: from, t: 1.2 } });
    expect(done[0]).toBe(255);
  });

  it('es gibt 64 Presets mit eindeutigen Namen', () => {
    const names = builtinScenes().map((s) => s.name);
    expect(names.length).toBe(64);
    expect(new Set(names).size).toBe(64);
  });
});
