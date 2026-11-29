import type { EffectDef } from '../types';
import { coord, pos, put } from '../fx';

/** Weiche Sinuswelle, die durch den Strip wandert. */
export const wave: EffectDef = {
  id: 'wave',
  name: 'Welle',
  group: 'motion',
  controls: ['color', 'division', 'size', 'direction'],
  sizeLabel: 'Wellen',
  defaults: { color: '#ff0000', division: 4, size: 0.2 },
  render(ctx, p, out) {
    const n = ctx.count;
    const k = 1 + Math.round(p.size * 9);
    const ph = ctx.beat / p.division;
    for (let i = 0; i < n; i++) {
      const v = 0.5 + 0.5 * Math.sin(2 * Math.PI * (coord(pos(i, n), p.direction) * k - ph));
      put(out, i, p.color, v * v);
    }
  },
};
