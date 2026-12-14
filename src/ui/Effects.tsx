import type { CSSProperties } from 'react';
import { DISC_MODES, type DiscMode } from '../engine/discs';
import { effectsIn } from '../engine/effects';
import type { EffectDef, Layer } from '../engine/types';
import { clearAll, DISCS_ID, selectLayer, setDiscs, setHoldFlash, setHoldStrobe, togglePad } from '../state/actions';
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

/** Kleines Symbol: die 4 Teller (2 × 2), je nach Modus beleuchtet. */
function DiscIcon({ mode }: { mode: DiscMode }) {
  const lit: Record<string, number[]> = {
    follow: [1, 0.6, 0.35, 0.15],
    glow: [1, 1, 1, 1],
    breathe: [0.55, 0.55, 0.55, 0.55],
    pulse: [1, 1, 1, 1],
    alternate: [1, 0.2, 0.2, 0.2],
    sides: [1, 0.2, 1, 0.2],
    rows: [1, 1, 0.2, 0.2],
    cross: [1, 0.2, 0.2, 1],
    rotate: [0.35, 0.35, 0.35, 0.35],
    sparkle: [0.35, 0.35, 0.35, 0.35],
    strobe: [1, 1, 1, 1],
  };
  const pos = [
    [10, 10],
    [22, 10],
    [10, 22],
    [22, 22],
  ];
  return (
    <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden>
      {pos.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="5" fill="currentColor" opacity={lit[mode]?.[i] ?? 0.3} />
      ))}
      {mode === 'rotate' && pos.map(([x, y], i) => <circle key={`r${i}`} cx={x} cy={y - 4} r="1.8" fill="currentColor" />)}
      {mode === 'sparkle' && [[7, 8], [24, 13], [12, 24], [21, 20]].map(([x, y], i) => <circle key={`s${i}`} cx={x} cy={y} r="1.6" fill="currentColor" />)}
      {mode === 'pulse' && <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.5" />}
      {mode === 'strobe' && <path d="M17 3 9 17h6l-2 12 10-16h-6z" fill="currentColor" />}
    </svg>
  );
}

function DiscPad({ mode, name }: { mode: DiscMode; name: string }) {
  const discs = useStore((s) => s.discs);
  const firstColor = useStore((s) => s.layers[0]?.params.color ?? '#ff0000');
  const show = useShow();
  const on = discs.mode === mode;
  return (
    <button
      className={`pad disc-pad ${on ? 'on' : ''}`}
      style={{ '--c': tint(show(mode === 'follow' ? firstColor : discs.color)) } as CSSProperties}
      onClick={() => {
        setDiscs({ mode: on ? 'off' : mode });
        selectLayer(DISCS_ID);
      }}
    >
      <DiscIcon mode={mode} />
      <span>{name}</span>
    </button>
  );
}

const Label = ({ text, span, className = '' }: { text: string; span: number; className?: string }) => (
  <div className={`group-label ${className}`} style={{ gridColumn: `span ${span}` }}>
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
      <Label text="TELLER · antippen = Modus, nochmal = aus" span={11} className="disc-label" />
      {DISC_MODES.filter((m) => m.id !== 'off').map((m) => (
        <DiscPad key={m.id} mode={m.id} name={m.name} />
      ))}
    </section>
  );
}
