import type { EffectDef } from '../types';
import { coord, frac, pos, put } from '../fx';

/** Heller Kopf mit abklingendem Schweif. */
export const comet: EffectDef = {
  id: 'comet',
  name: 'Komet',
  group: 'motion',
  controls: ['color', 'division', 'size', 'direction'],
  sizeLabel: 'Schweif',
  defaults: { color: '#ff0000', division: 4, size: 0.4 },
  render(ctx, p, out) {
    const n = ctx.count;
    const w = 0.04 + p.size * 0.6;
    const head = frac(ctx.beat / p.division);
    for (let i = 0; i < n; i++) {
      const d = frac(head - coord(pos(i, n), p.direction));
      if (d < w) {
        const t = 1 - d / w;
        put(out, i, p.color, t * t * t);
      }
    }
  },
};
