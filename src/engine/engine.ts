import { EFFECTS } from './effects';
import { clamp01, hexToRgb } from './fx';
import { applyMaster, MASTER_COLORS, type MasterColor } from './masterColor';
import type { LedFrameInfo, LedSink } from './output';
import { strobeOn } from './safety';
import type { Layer, LayerBuffer, RenderCtx, Resolved, RGB } from './types';

export interface EngineInput {
  beat: number;
  bpm: number;
  time: number;
  layers: readonly Layer[];
  master: number;
  blackout: boolean;
  holdFlash: boolean;
  holdStrobe: boolean;
  /** Masterfarbe, nach der alle Farben gedreht werden (Standard: Rot = unverändert). */
  masterColor?: MasterColor;
  /** Kurzer Übergang: vorheriger Look und Fortschritt 0..1 (1 = fertig). */
  fade?: { layers: readonly Layer[]; t: number };
}

/**
 * Effekt-Engine – reines TypeScript, kennt weder React noch Three.js.
 *
 * Mischen der Ebenen (Liste von unten nach oben, d. h. Index 0 zuerst):
 *   Jede Ebene liefert pro LED eine Farbe c und eine Deckkraft a (0..1).
 *   k = a · Intensität,  beitrag = c · k
 *   over (Überdecken): bild = bild · (1 − k) + beitrag   – wie Folien übereinander
 *   add  (Addieren):   bild = bild + beitrag             – Licht addiert sich, wird heller
 *   max  (Maximum):    bild = max(bild, beitrag)         – das hellere gewinnt
 * Beim Wechsel eines Looks werden alter und neuer Look kurz überblendet (fade).
 * Danach, in dieser Reihenfolge: Halten-Strobe (weiß), Halten-Flash (weiß), auf 0..1 begrenzen,
 * Master-Helligkeit, Blackout (setzt alles auf 0 und hat immer Vorrang).
 */
export class LightEngine {
  readonly frame: Uint8Array;
  private acc: Float32Array;
  private buf: LayerBuffer;
  private sinks = new Set<LedSink>();
  private colors = new Map<string, RGB>();
  private prev: Float32Array;
  private master: MasterColor = MASTER_COLORS[0];

  constructor(readonly count: number) {
    this.frame = new Uint8Array(count * 3);
    this.acc = new Float32Array(count * 3);
    this.buf = { rgb: new Float32Array(count * 3), a: new Float32Array(count) };
    this.prev = new Float32Array(count * 3);
  }

  addSink(sink: LedSink) {
    this.sinks.add(sink);
    return () => {
      this.sinks.delete(sink);
    };
  }

  private color(hex: string): RGB {
    let c = this.colors.get(hex);
    if (!c) {
      c = applyMaster(hexToRgb(hex), this.master);
      if (this.colors.size > 256) this.colors.clear();
      this.colors.set(hex, c);
    }
    return c;
  }

  /** Ein einzelnes Ebenen-Set ohne Holds/Master rendern (z. B. für Vorschaubilder von Szenen). */
  renderLayers(beat: number, bpm: number, layers: readonly Layer[]): Float32Array {
    const n = this.count;
    const acc = this.acc;
    const { rgb, a } = this.buf;
    acc.fill(0);
    const ctx: RenderCtx = { beat, bpm, count: n };
    for (const layer of layers) {
      if (!layer.enabled) continue;
      const def = EFFECTS[layer.effect];
      const p = layer.params;
      const intensity = clamp01(p.intensity);
      if (!def || intensity <= 0) continue;
      rgb.fill(0);
      a.fill(0);
      const resolved: Resolved = {
        color: this.color(p.color),
        color2: this.color(p.color2),
        division: Math.max(0.0625, p.division),
        size: clamp01(p.size),
        direction: p.direction,
      };
      def.render(ctx, resolved, this.buf);
      for (let i = 0; i < n; i++) {
        const k = a[i] * intensity;
        if (k <= 0) continue;
        const o = i * 3;
        for (let c = 0; c < 3; c++) {
          const v = rgb[o + c] * k;
          if (p.blend === 'add') acc[o + c] += v;
          else if (p.blend === 'max') acc[o + c] = Math.max(acc[o + c], v);
          else acc[o + c] = acc[o + c] * (1 - k) + v;
        }
      }
    }
    return acc;
  }

  render(inp: EngineInput): Uint8Array {
    const mc = inp.masterColor ?? MASTER_COLORS[0];
    if (mc !== this.master) {
      this.master = mc;
      this.colors.clear();
    }
    const fade = inp.fade && inp.fade.t < 1 ? inp.fade : null;
    if (fade) this.prev.set(this.renderLayers(inp.beat, inp.bpm, fade.layers));
    const acc = this.renderLayers(inp.beat, inp.bpm, inp.layers);
    if (fade) {
      const t = fade.t * fade.t * (3 - 2 * fade.t);
      for (let i = 0; i < acc.length; i++) acc[i] = this.prev[i] + (acc[i] - this.prev[i]) * t;
    }
    if (inp.holdStrobe && strobeOn(inp.beat, inp.bpm, 0.25)) acc.fill(1);
    if (inp.holdFlash) acc.fill(1);
    const m = inp.blackout ? 0 : clamp01(inp.master) * 255;
    const out = this.frame;
    for (let i = 0; i < out.length; i++) out[i] = Math.round(clamp01(acc[i]) * m);
    if (this.sinks.size) {
      const info: LedFrameInfo = { beat: inp.beat, bpm: inp.bpm, time: inp.time };
      this.sinks.forEach((s) => s.push(out, info));
    }
    return out;
  }
}
