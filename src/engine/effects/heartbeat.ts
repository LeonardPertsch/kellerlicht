import type { EffectDef } from '../types';
import { frac, put } from '../fx';
import { safeDivision } from '../safety';

/** Doppelpuls „bumm-bumm“ einmal pro Zyklus, ganzer Strip. */
export const heartbeat: EffectDef = {
  id: 'heartbeat',
  name: 'Herzschlag',
  group: 'accent',
  controls: ['color', 'division', 'size'],
  sizeLabel: 'Abklingen',
  defaults: { color: '#ff0000', division: 2, size: 0.4 },
  render(ctx, p, out) {
    const d = safeDivision(p.division, ctx.bpm);
    const ph = frac(ctx.beat / d);
    const k = 6 + (1 - p.size) * 24;
    const pulse = (start: number) => (ph >= start ? Math.exp(-(ph - start) * k) : 0);
    const a = Math.max(pulse(0), 0.7 * pulse(0.22));
    for (let i = 0; i < ctx.count; i++) put(out, i, p.color, a);
  },
};
