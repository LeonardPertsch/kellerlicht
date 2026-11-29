import type { EffectDef } from '../types';
import { coord, frac, pos, put } from '../fx';

/** Ein Lichtpunkt pendelt hin und her – pro Zyklus eine Richtung, Umkehr genau auf dem Schlag. */
export const scanner: EffectDef = {
  id: 'scanner',
  name: 'Scanner',
  group: 'motion',
  controls: ['color', 'division', 'size', 'direction'],
  sizeLabel: 'Breite',
  defaults: { color: '#ff0000', division: 2, size: 0.15 },
  render(ctx, p, out) {
    const n = ctx.count;
    const cyc = ctx.beat / p.division;
    const ph = frac(cyc);
    const eased = 0.5 - 0.5 * Math.cos(Math.PI * ph);
    const center = Math.floor(cyc) % 2 === 0 ? eased : 1 - eased;
    const half = (0.02 + p.size * 0.3) / 2;
    for (let i = 0; i < n; i++) {
      const d = Math.abs(coord(pos(i, n), p.direction) - center) / half;
      if (d < 1) put(out, i, p.color, 1 - d * d);
    }
  },
};
