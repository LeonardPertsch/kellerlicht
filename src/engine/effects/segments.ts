import type { EffectDef } from '../types';
import { frac, hash2, put } from '../fx';

/** Strip in Abschnitte geteilt; pro Schritt leuchten zufällige Abschnitte auf. */
export const segments: EffectDef = {
  id: 'segments',
  name: 'Segmente',
  group: 'accent',
  controls: ['color', 'division', 'size'],
  sizeLabel: 'Anzahl',
  defaults: { color: '#ff0000', division: 1, size: 0.3 },
  render(ctx, p, out) {
    const n = ctx.count;
    const k = 3 + Math.round(p.size * 17);
    const t = ctx.beat / p.division;
    const step = Math.floor(t);
    const a = 1 - 0.7 * frac(t);
    const always = Math.floor(hash2(step, 99) * k);
    for (let i = 0; i < n; i++) {
      const s = Math.floor((i / n) * k);
      if (s === always || hash2(s, step) < 0.3) put(out, i, p.color, a);
    }
  },
};
