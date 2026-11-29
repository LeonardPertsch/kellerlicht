import type { EffectDef } from '../types';
import { coord, frac, pos, putMix } from '../fx';

/** Verlauf Farbe 1 → Farbe 2 → Farbe 1, wandert einmal pro Zyklus um eine Wiederholung weiter. */
export const gradient: EffectDef = {
  id: 'gradient',
  name: 'Verlauf',
  group: 'base',
  controls: ['color', 'color2', 'division', 'size', 'direction'],
  sizeLabel: 'Wiederh.',
  colorLabels: ['FARBE 1', 'FARBE 2'],
  defaults: { color: '#4a0000', color2: '#ff1800', division: 16, size: 0.25 },
  render(ctx, p, out) {
    const reps = 1 + Math.round(p.size * 4);
    const phase = ctx.beat / p.division;
    for (let i = 0; i < ctx.count; i++) {
      const f = frac(coord(pos(i, ctx.count), p.direction) * reps - phase);
      const tri = 1 - Math.abs(2 * f - 1);
      putMix(out, i, p.color, p.color2, tri * tri * (3 - 2 * tri), 1);
    }
  },
};
