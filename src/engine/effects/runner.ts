import type { EffectDef } from '../types';
import { clamp01, coord, frac, pos, put } from '../fx';

/** Ein Lichtblock läuft einmal pro Zyklus über den Strip. */
export const runner: EffectDef = {
  id: 'runner',
  name: 'Lauflicht',
  group: 'motion',
  controls: ['color', 'division', 'size', 'direction'],
  sizeLabel: 'Länge',
  defaults: { color: '#ff0000', division: 4, size: 0.2 },
  render(ctx, p, out) {
    const n = ctx.count;
    const w = 0.02 + p.size * 0.35;
    const head = frac(ctx.beat / p.division);
    for (let i = 0; i < n; i++) {
      const d = frac(head - coord(pos(i, n), p.direction));
      const a = clamp01((w - d) * n * 0.5) * clamp01(d * n + 1);
      if (a > 0) put(out, i, p.color, a);
    }
  },
};
