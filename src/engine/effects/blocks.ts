import type { EffectDef } from '../types';
import { coord, frac, pos, put } from '../fx';
import { safeDivision } from '../safety';

/**
 * Minimalistisch wie im Club: die Kette ist in wenige Blöcke geteilt (mit kleinen Lücken), pro Schritt
 * leuchtet genau einer auf und klingt ab – der Reihe nach in der gewählten Richtung.
 */
export const blocks: EffectDef = {
  id: 'blocks',
  name: 'Blöcke',
  group: 'motion',
  controls: ['color', 'division', 'size', 'direction'],
  sizeLabel: 'Anzahl',
  defaults: { color: '#ff0000', division: 1, size: 0.2 },
  render(ctx, p, out) {
    const n = ctx.count;
    const k = 2 + Math.round(p.size * 10);
    const sd = safeDivision(p.division, ctx.bpm);
    const step = Math.floor(ctx.beat / sd);
    const a = 0.25 + 0.75 * Math.pow(1 - frac(ctx.beat / sd), 1.5);
    const lit = ((step % k) + k) % k;
    for (let i = 0; i < n; i++) {
      const x = coord(pos(i, n), p.direction) * k;
      const b = Math.min(k - 1, Math.floor(x));
      // 12 % Lücke am Ende jedes Blocks.
      if (b === lit && x - b < 0.88) put(out, i, p.color, a);
    }
  },
};
