import type { EffectDef } from '../types';
import { coord, pos, putMix } from '../fx';

/** Schimmer: zwei gegenläufige Wellen überlagern sich, wo sie sich treffen, glänzt der Akzent. */
export const shimmer: EffectDef = {
  id: 'shimmer',
  name: 'Schimmer',
  group: 'beauty',
  controls: ['color', 'color2', 'division', 'size', 'direction'],
  sizeLabel: 'Dichte',
  colorLabels: ['FARBE', 'GLANZ'],
  defaults: { color: '#ff1a1a', color2: '#ffd8c8', division: 8, size: 0.3 },
  render(ctx, p, out) {
    const k1 = 2 + p.size * 6;
    const k2 = k1 * 1.37;
    const t = ctx.beat / p.division;
    for (let i = 0; i < ctx.count; i++) {
      const u = coord(pos(i, ctx.count), p.direction);
      const s1 = Math.sin(2 * Math.PI * (u * k1 - t));
      const s2 = Math.sin(2 * Math.PI * (u * k2 + t * 0.7));
      const m = (s1 + s2) / 2;
      const level = (m + 1) / 2;
      // Grundton satt, Glanz nur auf den Spitzen – dort, wo es auch am hellsten ist.
      putMix(out, i, p.color, p.color2, Math.pow(level, 6), 0.3 + 0.7 * Math.pow(level, 1.5));
    }
  },
};
