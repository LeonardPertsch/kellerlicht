import type { EffectDef } from '../types';
import { noise, putMix } from '../fx';

/** Flackernde Glut: Farbe 2 (dunkel) → Farbe 1 (hell). Flackert im Tempo der BPM. */
export const fire: EffectDef = {
  id: 'fire',
  name: 'Feuer',
  group: 'base',
  controls: ['color', 'color2', 'division', 'size'],
  sizeLabel: 'Flackern',
  colorLabels: ['HELL', 'DUNKEL'],
  defaults: { color: '#ff2a00', color2: '#300000', division: 2, size: 0.5 },
  render(ctx, p, out) {
    const t = (ctx.beat / p.division) * 3;
    const amount = 0.3 + p.size * 0.7;
    for (let i = 0; i < ctx.count; i++) {
      const v =
        0.55 * noise(i * 0.07 + t * 0.6, 11) +
        0.3 * noise(i * 0.21 - t * 1.3, 23) +
        0.15 * noise(i * 0.6 + t * 2.7, 37);
      const heat = Math.min(1, Math.max(0, 1 - amount + amount * (v * 1.4 - 0.2)));
      putMix(out, i, p.color2, p.color, heat, 0.25 + 0.75 * heat);
    }
  },
};
