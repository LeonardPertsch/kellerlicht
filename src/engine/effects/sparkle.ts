import type { EffectDef } from '../types';
import { frac, hash2, put } from '../fx';

/** Zufällige LEDs funkeln auf – immer auf Viertel des Teilers, also im Takt. */
export const sparkle: EffectDef = {
  id: 'sparkle',
  name: 'Funkeln',
  group: 'accent',
  controls: ['color', 'division', 'size'],
  sizeLabel: 'Dichte',
  defaults: { color: '#ff5a30', division: 1, size: 0.25 },
  render(ctx, p, out) {
    const density = 0.02 + p.size * 0.4;
    for (let i = 0; i < ctx.count; i++) {
      const offset = Math.floor(hash2(i, 7) * 4) / 4;
      const t = ctx.beat / p.division + offset;
      const step = Math.floor(t);
      if (hash2(i, step) < density) {
        const f = 1 - frac(t);
        put(out, i, p.color, f * f * f);
      }
    }
  },
};
