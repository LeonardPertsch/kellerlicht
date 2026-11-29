import type { EffectDef } from '../types';
import { coord, pos, putMix } from '../fx';

/** Farbwelle: weiche Welle, deren Kämme in die Akzentfarbe übergehen. */
export const colorwave: EffectDef = {
  id: 'colorwave',
  name: 'Farbwelle',
  group: 'beauty',
  controls: ['color', 'color2', 'division', 'size', 'direction'],
  sizeLabel: 'Wellen',
  colorLabels: ['FARBE', 'AKZENT'],
  defaults: { color: '#ff0000', color2: '#ff5a80', division: 8, size: 0.3 },
  render(ctx, p, out) {
    const k = 1 + Math.round(p.size * 5);
    const t = ctx.beat / p.division;
    for (let i = 0; i < ctx.count; i++) {
      const w = 0.5 + 0.5 * Math.sin(2 * Math.PI * (coord(pos(i, ctx.count), p.direction) * k - t));
      putMix(out, i, p.color, p.color2, w * w, 0.5 + 0.5 * w);
    }
  },
};
