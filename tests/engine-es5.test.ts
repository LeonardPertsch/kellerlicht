import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import vm from 'node:vm';
import { beforeAll, describe, expect, it } from 'vitest';
import { LightEngine } from '../src/engine/engine';
import { masterById } from '../src/engine/masterColor';
import { PRESETS } from '../src/engine/presets';
import { DISCS, STRIP } from '../src/config/basement';

/** Die ES5-Engine für einfach.html (alte iPads) muss exakt dasselbe Bild rechnen wie die App. */
describe('ES5-Engine (einfach.html)', () => {
  let K: { LightEngine: typeof LightEngine; masterById: typeof masterById; LAYOUT: { strip: number; discs: number; perDisc: number } };

  beforeAll(() => {
    execFileSync('node', ['scripts/build-engine-es5.mjs'], { stdio: 'pipe' });
    const ctx: Record<string, unknown> = {};
    ctx.window = ctx;
    vm.runInNewContext(fs.readFileSync('public/engine-es5.js', 'utf8'), ctx);
    K = ctx.KLEngine as typeof K;
  }, 60000);

  it('rechnet für alle Presets dasselbe LED-Bild wie die App', () => {
    const app = new LightEngine(STRIP.ledCount, DISCS.centers.length, DISCS.ledsPerDisc);
    expect(K.LAYOUT).toEqual({ strip: STRIP.ledCount, discs: DISCS.centers.length, perDisc: DISCS.ledsPerDisc });
    const es5 = new K.LightEngine(K.LAYOUT.strip, K.LAYOUT.discs, K.LAYOUT.perDisc);
    for (const scene of PRESETS) {
      for (const beat of [0, 1.37, 7.9]) {
        for (const color of ['red', 'blue']) {
          const inp = {
            beat, bpm: 128, time: 0, layers: scene.layers, discs: scene.discs, master: 0.8,
            blackout: false, holdFlash: false, holdStrobe: false,
          };
          const a = Array.from(app.render({ ...inp, masterColor: masterById(color) }));
          const b = Array.from(es5.render({ ...inp, masterColor: K.masterById(color) }));
          expect(b).toEqual(a);
        }
      }
    }
  });
});
