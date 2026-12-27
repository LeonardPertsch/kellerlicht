export type Group = 'base' | 'motion' | 'accent' | 'beauty';
/** fwd = von LED 0 zum Ende, rev = umgekehrt, out = von der Mitte nach außen, in = von außen zur Mitte. */
export type Direction = 'fwd' | 'rev' | 'out' | 'in';
/** Wie eine Ebene auf das darunterliegende Bild gemischt wird (siehe engine.ts). */
export type Blend = 'over' | 'add' | 'max';
export type Control = 'color' | 'color2' | 'division' | 'size' | 'direction';

export type EffectId =
  | 'solid'
  | 'gradient'
  | 'fire'
  | 'breathe'
  | 'runner'
  | 'chase'
  | 'comet'
  | 'wave'
  | 'scanner'
  | 'fill'
  | 'strobe'
  | 'beatflash'
  | 'sparkle'
  | 'segments'
  | 'heartbeat'
  | 'aurora'
  | 'colorwave'
  | 'surf'
  | 'shimmer'
  | 'blocks';

export interface LayerParams {
  color: string; // '#rrggbb'
  color2: string;
  /** Länge eines Effekt-Zyklus in Beats (Viertelnoten). 16 = 4 Takte … 0.25 = 1/16. */
  division: number;
  intensity: number; // 0..1
  size: number; // 0..1, Bedeutung je Effekt (Länge, Breite, Dichte …)
  direction: Direction;
  blend: Blend;
}

export interface Layer {
  id: string;
  effect: EffectId;
  enabled: boolean;
  params: LayerParams;
}

/** Farbe als LED-Werte 0..1 (so, wie sie später an den Strip gehen). */
export type RGB = [number, number, number];

export interface RenderCtx {
  /** Absolute Beat-Position der gemeinsamen Beat-Clock. */
  beat: number;
  bpm: number;
  count: number;
}

export interface Resolved {
  color: RGB;
  color2: RGB;
  division: number;
  size: number;
  direction: Direction;
}

/** Zwischenpuffer einer Ebene: Farbe + Deckkraft pro LED. Vor jedem render() auf 0 gesetzt. */
export interface LayerBuffer {
  rgb: Float32Array;
  a: Float32Array;
}

export interface EffectDef {
  id: EffectId;
  name: string;
  group: Group;
  /** Welche Regler im Inspector sinnvoll sind (Intensität und Mischung gibt es immer). */
  controls: Control[];
  sizeLabel?: string;
  /** Beschriftung der zwei Farbfelder, falls der Effekt color2 nutzt. */
  colorLabels?: [string, string];
  defaults: Partial<LayerParams>;
  render(ctx: RenderCtx, p: Resolved, out: LayerBuffer): void;
}

export interface Scene {
  name: string;
  layers: Layer[];
  /** Einstellungen der 4 Teller (fehlt = Teller bleiben, wie sie sind). */
  discs?: import('./discs').DiscSettings;
  /** Ablauf für einen bestimmten Track: die Teller folgen ihm ab dem Drücken (siehe cues.ts). */
  track?: import('./cues').TrackCues;
}
