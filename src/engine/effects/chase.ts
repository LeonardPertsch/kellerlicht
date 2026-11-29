import type { EffectDef } from '../types';
import { coord, pos, put } from '../fx';

/** Theater-Chase: jedes dritte Segment leuchtet, springt pro Takt-Schritt eins weiter. */
export const chase: EffectDef = {
  id: 'chase',
  name: 'Chase',
  group: 'motion',
  controls: ['color', 'division', 'size', 'direction'],
  sizeLabel: 'Breite',
  defaults: { color: '#ff0000', division: 1, size: 0.2 },
  render(ctx, p, out) {
    const n = ctx.count;
    const seg = 2 + Math.round(p.size * 28);
    const step = Math.floor(ctx.beat / p.division);
    for (let i = 0; i < n; i++) {
      const k = Math.floor(coord(pos(i, n), p.direction) * n);
      const s = Math.floor(k / seg) - step;
      if (((s % 3) + 3) % 3 === 0) put(out, i, p.color, 1);
    }
  },
};
