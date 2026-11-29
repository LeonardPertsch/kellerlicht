import type { EffectDef } from '../types';
import { put } from '../fx';

export const solid: EffectDef = {
  id: 'solid',
  name: 'Einfarbig',
  group: 'base',
  controls: ['color'],
  defaults: { color: '#ff0000' },
  render(ctx, p, out) {
    for (let i = 0; i < ctx.count; i++) put(out, i, p.color, 1);
  },
};
