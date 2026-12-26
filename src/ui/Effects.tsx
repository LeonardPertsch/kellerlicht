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

/** Kleines Symbol: die 4 Teller in einer Reihe (links → rechts), je nach Modus beleuchtet. */
function DiscIcon({ mode }: { mode: DiscMode }) {
  const lit: Record<string, number[]> = {
    follow: [1, 0.6, 0.35, 0.15],
    glow: [1, 1, 1, 1],
    breathe: [0.55, 0.55, 0.55, 0.55],
    pulse: [1, 1, 1, 1],
    alternate: [0.2, 1, 0.2, 0.2],
    pingpong: [0.2, 0.2, 1, 0.2],
    sides: [1, 1, 0.2, 0.2],
    rows: [1, 0.2, 0.2, 1],
    cross: [1, 0.2, 1, 0.2],
    rotate: [0.3, 0.3, 0.3, 0.3],
    dot: [0.15, 0.15, 0.15, 0.15],
    strobe: [1, 1, 1, 1],
  };
  const xs = [4.5, 12, 20, 27.5];
  const y = 18;
  return (
    <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden>
      {xs.map((x, i) => (
        <circle key={i} cx={x} cy={y} r="3.4" fill="currentColor" opacity={lit[mode]?.[i] ?? 0.3} />
      ))}
      {(mode === 'rotate' || mode === 'dot') && xs.map((x, i) => <circle key={`r${i}`} cx={x} cy={y - 3.2} r="1.3" fill="currentColor" />)}
      {mode === 'alternate' && <path d="M6 10h18l-3-3M24 10l-3 3" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.7" />}
      {mode === 'pingpong' && <path d="M9 10h14M9 10l3-3M9 10l3 3M23 10l-3-3M23 10l-3 3" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.7" />}
      {mode === 'pulse' && <path d="M2 27h28" stroke="currentColor" strokeWidth="1.5" opacity="0.5" />}
      {mode === 'strobe' && <path d="M18 2 12 11h4l-2 6 7-9h-4z" fill="currentColor" />}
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
      <Label text="HALTEN" span={3} />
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
      <button className="pad clear" onClick={clearAll} disabled={layers.length === 0}>
        <span className="x">×</span>
        <span>Alles aus</span>
      </button>
      <Label text="BEWEGUNG" span={7} />
      <Label text="BEAUTY · Wellen mit Akzent" span={5} />
      {effectsIn('motion').map((d) => <Pad key={d.id} def={d} layers={layers} />)}
      {effectsIn('beauty').map((d) => <Pad key={d.id} def={d} layers={layers} />)}
      <Label text="TELLER · antippen = Modus, nochmal = aus" span={12} className="disc-label" />
      {DISC_MODES.filter((m) => m.id !== 'off').map((m) => (
        <DiscPad key={m.id} mode={m.id} name={m.name} />
      ))}
    </section>
  );
}
