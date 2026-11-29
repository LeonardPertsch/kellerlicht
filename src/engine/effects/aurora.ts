import type { EffectDef } from '../types';
import { coord, noise, pos, putMix } from '../fx';

/** Polarlicht: fließende, weiche Lichtschleier, die zwischen Farbe und Akzent wechseln. */
export const aurora: EffectDef = {
  id: 'aurora',
  name: 'Polarlicht',
  group: 'beauty',
  controls: ['color', 'color2', 'division', 'size', 'direction'],
  sizeLabel: 'Schleier',
  colorLabels: ['FARBE', 'AKZENT'],
  defaults: { color: '#ff0000', color2: '#ff0090', division: 16, size: 0.4 },
  render(ctx, p, out) {
    const t = ctx.beat / p.division;
    const scale = 0.5 + p.size * 1.5;
    for (let i = 0; i < ctx.count; i++) {
      const u = coord(pos(i, ctx.count), p.direction) * scale;
      const band = 0.7 * noise(u * 6 - t * 2.2, 3) + 0.3 * noise(u * 13 + t * 1.3, 5);
      const g = Math.min(1, Math.max(0, (band - 0.3) / 0.5));
      const glow = g * g * (3 - 2 * g);
      const hue = noise(u * 2.5 - t * 0.8, 9);
      putMix(out, i, p.color, p.color2, hue * hue * (3 - 2 * hue), 0.1 + 0.9 * glow);
    }
  },
};
