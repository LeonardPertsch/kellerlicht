import type { EffectDef } from '../types';
import { coord, frac, pos, putMix } from '../fx';

/** Brandung: Wellen rollen heran, vorne eine helle Schaumkrone in der Akzentfarbe. */
export const surf: EffectDef = {
  id: 'surf',
  name: 'Brandung',
  group: 'beauty',
  controls: ['color', 'color2', 'division', 'size', 'direction'],
  sizeLabel: 'Wellen',
  colorLabels: ['WASSER', 'KRONE'],
  defaults: { color: '#c00000', color2: '#ffc8b0', division: 4, size: 0.2, direction: 'in' },
  render(ctx, p, out) {
    const k = 1 + Math.round(p.size * 3);
    const t = ctx.beat / p.division;
    for (let i = 0; i < ctx.count; i++) {
      const d = frac(t - coord(pos(i, ctx.count), p.direction) * k);
      const body = Math.exp(-d * 4);
      const foam = Math.exp(-d * 45);
      putMix(out, i, p.color, p.color2, foam, 0.06 + 0.94 * body);
    }
  },
};
