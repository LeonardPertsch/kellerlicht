import type { CSSProperties } from 'react';
import { effectsIn } from '../engine/effects';
import type { EffectDef, Layer } from '../engine/types';
import { clearAll, setHoldFlash, setHoldStrobe, togglePad } from '../state/actions';
import { useStore } from '../state/store';
import { HoldButton } from './controls';
import { EffectIcon } from './Icons';
import { tint, useShow } from './colors';

function Pad({ def, layers }: { def: EffectDef; layers: Layer[] }) {
  const match = layers.filter((l) => l.effect === def.id);
  const on = match.some((l) => l.enabled);
  const show = useShow();
  return (
    <button
      className={`pad ${on ? 'on' : match.length ? 'off' : ''}`}
      style={{ '--c': tint(show(match[0]?.params.color ?? '#ff2a2a')) } as CSSProperties}
      onClick={() => togglePad(def.id)}
    >
      <EffectIcon id={def.id} />
      <span>{def.name}</span>
    </button>
  );
}

const Label = ({ text, span }: { text: string; span: number }) => (
  <div className="group-label" style={{ gridColumn: `span ${span}` }}>
    {text}
  </div>
);

export function Effects() {
  const layers = useStore((s) => s.layers);
  const holdFlash = useStore((s) => s.holdFlash);
  const holdStrobe = useStore((s) => s.holdStrobe);
  return (
    <section className="effects">
      <Label text="BASIS · eine" span={4} />
      <Label text="AKZENTE" span={5} />
      <Label text="HALTEN" span={2} />
      {effectsIn('base').map((d) => <Pad key={d.id} def={d} layers={layers} />)}
      {effectsIn('accent').map((d) => <Pad key={d.id} def={d} layers={layers} />)}
      <HoldButton className="pad hold" active={holdFlash} onChange={setHoldFlash}>
        <EffectIcon id="flash" />
        <span>Flash</span>
      </HoldButton>
      <HoldButton className="pad hold" active={holdStrobe} onChange={setHoldStrobe}>
        <EffectIcon id="holdstrobe" />
        <span>Strobe</span>
      </HoldButton>
      <Label text="BEWEGUNG" span={6} />
      <Label text="BEAUTY · Wellen mit Akzent" span={5} />
      {effectsIn('motion').map((d) => <Pad key={d.id} def={d} layers={layers} />)}
      {effectsIn('beauty').map((d) => <Pad key={d.id} def={d} layers={layers} />)}
      <button className="pad clear" onClick={clearAll} disabled={layers.length === 0}>
        <span className="x">×</span>
        <span>Alles aus</span>
      </button>
    </section>
  );
}
