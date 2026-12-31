import { OUTPUTS } from '../config/basement';
import type { LedSink } from '../engine/output';
import { slice } from '../engine/output';
import { limitCurrent } from './current';
import { testFrame, toPhysical, totalLeds, type DiscTest } from './discmap';

/** Was die App über ein WLED-Gerät weiß (vom Hauptprozess geliefert). */
export interface WledInfo {
  host: string;
  name: string;
  version?: string;
  arch?: string;
  mac?: string;
  ledCount?: number;
  maxMa?: number;
  ledMa?: number;
  live?: boolean;
  error?: boolean;
}

/** Ein zugeordnetes Gerät: wohin senden und wie viel Strom es bekommen darf. */
export interface Device {
  host: string;
  name: string;
  maxMa: number;
  /** mA pro LED bei vollem Weiß (WS2812B ≈ 55). */
  ledMa: number;
}

export type Role = (typeof OUTPUTS)[number]['id'];

export interface WledBridge {
  discover(): Promise<WledInfo[]>;
  info(host: string): Promise<WledInfo>;
  configure(host: string, opts: { name: string; ledCount: number; maxMa: number; ledMa: number }): Promise<{ ok: boolean }>;
  send(host: string, rgb: Uint8Array): void;
}

declare global {
  interface Window {
    klsWled?: WledBridge;
  }
}

export const bridge = (): WledBridge | null => (typeof window !== 'undefined' ? (window.klsWled ?? null) : null);

export interface RoleStats {
  /** geschätzter Strom ohne Begrenzung bzw. tatsächlich gesendet (mA) */
  wantMa: number;
  sentMa: number;
  limited: boolean;
  fps: number;
}

/**
 * Sendet das LED-Bild an die zugeordneten Geräte: jedes bekommt nur seinen Abschnitt (OUTPUTS),
 * auf sein mA-Budget begrenzt, höchstens `maxFps` mal pro Sekunde.
 */
export class WledOutput implements LedSink {
  readonly name = 'WLED';
  private last = 0;
  private bufs = new Map<string, Uint8Array>();
  private counts = new Map<Role, number>();
  private stats = new Map<Role, RoleStats>();
  private statsAt = 0;
  private listeners = new Set<() => void>();

  private phys: Uint8Array | null = null;

  constructor(
    private readonly send: (host: string, rgb: Uint8Array) => void,
    private readonly getDevices: () => Partial<Record<Role, Device | null>>,
    private readonly maxFps = 40,
    /** Echte LED-Zahl je Teller und ein laufender Teller-Test (nur für den Teller-Ausgang). */
    private readonly discs: { leds?: () => readonly number[]; test?: () => DiscTest | null } = {},
  ) {}

  /** Teller-Abschnitt in die echte Ring-Belegung umrechnen (oder Testbild). */
  private discPart(part: Uint8Array, perDisc: number): Uint8Array {
    const counts = this.discs.leds?.() ?? [];
    const test = this.discs.test?.() ?? null;
    const plain = counts.length * perDisc * 3 === part.length && counts.every((n) => n === perDisc);
    if (!counts.length || (plain && !test)) return part;
    const len = totalLeds(counts) * 3;
    if (!this.phys || this.phys.length !== len) this.phys = new Uint8Array(len);
    return test ? testFrame(counts, test, this.phys) : toPhysical(part, counts, perDisc, this.phys);
  }

  push(frame: Uint8Array, info: { time: number }) {
    if (info.time - this.last < 1000 / this.maxFps - 1) return;
    this.last = info.time;
    const devices = this.getDevices();
    const used = new Set<string>();
    for (const out of OUTPUTS) {
      const dev = devices[out.id];
      if (!dev) continue;
      // Ein ESP kann nur eine Rolle haben: zwei Bilder an dieselbe Adresse überschreiben sich gegenseitig
      // (die Teller lägen über den ersten 48 LEDs der Kette). Die Kette hat Vorrang.
      if (used.has(dev.host)) continue;
      used.add(dev.host);
      let part = slice(frame, out);
      if (out.id === 'discs') {
        const n = this.discs.leds?.().length ?? 0;
        if (n) part = this.discPart(part, out.count / n);
      }
      let buf = this.bufs.get(out.id);
      if (!buf || buf.length !== part.length) this.bufs.set(out.id, (buf = new Uint8Array(part.length)));
      const r = limitCurrent(part, dev.maxMa, dev.ledMa, buf);
      // Kopie senden: der Puffer wird im nächsten Frame wiederverwendet.
      this.send(dev.host, buf.slice());
      this.counts.set(out.id, (this.counts.get(out.id) ?? 0) + 1);
      const prev = this.stats.get(out.id);
      this.stats.set(out.id, { wantMa: r.before, sentMa: r.after, limited: r.scale < 1, fps: prev?.fps ?? 0 });
    }
    if (info.time - this.statsAt >= 500) {
      const dt = (info.time - this.statsAt) / 1000;
      for (const out of OUTPUTS) {
        const st = this.stats.get(out.id);
        if (st) st.fps = Math.round((this.counts.get(out.id) ?? 0) / dt);
        this.counts.set(out.id, 0);
        if (!devices[out.id]) this.stats.delete(out.id);
      }
      this.statsAt = info.time;
      this.listeners.forEach((l) => l());
    }
  }

  getStats(role: Role): RoleStats | undefined {
    return this.stats.get(role);
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
}
