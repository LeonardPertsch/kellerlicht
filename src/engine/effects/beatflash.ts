import type { EffectDef } from '../types';
import { frac, put } from '../fx';
import { safeDivision } from '../safety';

/** Blitzt auf jedem Schlag (bzw. Teiler) auf und klingt dann ab. */
export const beatflash: EffectDef = {
  id: 'beatflash',
  name: 'Beat-Flash',
  group: 'accent',
  controls: ['color', 'division', 'size'],
  sizeLabel: 'Abklingen',
  defaults: { color: '#ff0000', division: 1, size: 0.35 },
  render(ctx, p, out) {
    const ph = frac(ctx.beat / safeDivision(p.division, ctx.bpm));
    const a = Math.pow(1 - ph, 1 + (1 - p.size) * 10);
    for (let i = 0; i < ctx.count; i++) put(out, i, p.color, a);
  },
};
