import type { EffectDef } from '../types';
import { put } from '../fx';
import { strobeOn } from '../safety';

export const strobe: EffectDef = {
  id: 'strobe',
  name: 'Strobe',
  group: 'accent',
  controls: ['color', 'division'],
  defaults: { color: '#ffffff', division: 0.5, blend: 'over' },
  render(ctx, p, out) {
    if (!strobeOn(ctx.beat, ctx.bpm, p.division)) return;
    for (let i = 0; i < ctx.count; i++) put(out, i, p.color, 1);
  },
};
