import type { EffectDef } from '../types';
import { clamp01, coord, frac, pos, put } from '../fx';

/** Strip füllt sich über 3/4 des Zyklus und blendet im letzten Viertel aus. */
export const fill: EffectDef = {
  id: 'fill',
  name: 'Aufbauen',
  group: 'motion',
  controls: ['color', 'division', 'direction'],
  defaults: { color: '#ff0000', division: 4 },
  render(ctx, p, out) {
    const n = ctx.count;
    const ph = frac(ctx.beat / p.division);
    const grow = ph < 0.75 ? ph / 0.75 : 1;
    const level = 1 - Math.pow(1 - grow, 2);
    const fade = ph < 0.75 ? 1 : 1 - (ph - 0.75) / 0.25;
    for (let i = 0; i < n; i++) {
      const a = clamp01((level - coord(pos(i, n), p.direction)) * n * 0.5) * fade;
      if (a > 0) put(out, i, p.color, a);
    }
  },
};
