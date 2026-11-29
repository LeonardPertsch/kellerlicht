import type { EffectDef } from '../types';
import { frac } from '../fx';

/** Ganzer Strip atmet: hell auf der 1, dunkel dazwischen. Größe = wie tief es abdunkelt. */
export const breathe: EffectDef = {
  id: 'breathe',
  name: 'Atmen',
  group: 'base',
  controls: ['color', 'division', 'size'],
  sizeLabel: 'Tiefe',
  defaults: { color: '#ff0000', division: 4, size: 0.85 },
  render(ctx, p, out) {
    const ph = frac(ctx.beat / p.division);
    const wave = 0.5 + 0.5 * Math.cos(2 * Math.PI * ph);
    const level = 1 - p.size * (1 - wave * wave);
    for (let i = 0; i < ctx.count; i++) {
      const o = i * 3;
      out.rgb[o] = p.color[0];
      out.rgb[o + 1] = p.color[1];
      out.rgb[o + 2] = p.color[2];
      out.a[i] = level;
    }
  },
};
