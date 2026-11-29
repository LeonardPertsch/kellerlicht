import { EFFECTS } from './effects';
import type { EffectId, Layer, LayerParams } from './types';

export const DIVISIONS = [
  { beats: 16, label: '4 Takte' },
  { beats: 8, label: '2 Takte' },
  { beats: 4, label: '1 Takt' },
  { beats: 2, label: '1/2' },
  { beats: 1, label: '1/4' },
  { beats: 0.5, label: '1/8' },
  { beats: 0.25, label: '1/16' },
];

export const divisionLabel = (beats: number) =>
  DIVISIONS.find((d) => d.beats === beats)?.label ?? `${beats} Beats`;

const BASE_PARAMS: LayerParams = {
  color: '#ff0000',
  color2: '#ff6a00',
  division: 4,
  intensity: 1,
  size: 0.3,
  direction: 'fwd',
  blend: 'over',
};

let counter = 0;
export const newId = () => `l${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function makeLayer(effect: EffectId, overrides: Partial<LayerParams> = {}): Layer {
  const def = EFFECTS[effect];
  const groupBlend = def.group === 'accent' ? 'add' : 'over';
  return {
    id: newId(),
    effect,
    enabled: true,
    params: { ...BASE_PARAMS, blend: groupBlend, ...def.defaults, ...overrides },
  };
}

export const cloneLayers = (layers: readonly Layer[]): Layer[] =>
  layers.map((l) => ({ ...l, id: newId(), params: { ...l.params } }));

/** Aus gespeicherten Daten nur gültige Ebenen übernehmen (alte/kaputte Einträge ignorieren). */
export function sanitizeLayers(input: unknown): Layer[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((l) => l && typeof l === 'object' && (l as Layer).effect in EFFECTS)
    .map((l) => {
      const fresh = makeLayer((l as Layer).effect);
      return { ...fresh, enabled: (l as Layer).enabled !== false, params: { ...fresh.params, ...(l as Layer).params } };
    });
}
