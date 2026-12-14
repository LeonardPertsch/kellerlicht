/**
 * Gemeinsame Beat-Clock. Die Beat-Position wird nie pro Frame aufsummiert, sondern immer aus
 * einem Ankerpunkt berechnet:  beat(t) = ankerBeat + (t − ankerZeit) · bpm / 60000.
 * Dadurch driftet nichts, egal wie lange die App läuft. Bei einer BPM-Änderung wird der Anker
 * auf den aktuellen Moment gesetzt, die Position springt also nicht.
 */
export const BPM_MIN = 40;
export const BPM_MAX = 220;
const TAP_RESET_MS = 2000;
const TAP_MAX = 8;

export type Now = () => number;

const clampBpm = (v: number) => Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(v * 10) / 10));

export class BeatClock {
  private anchorMs: number;
  private anchorBeat = 0;
  private _bpm: number;
  private taps: number[] = [];
  /** Zählt SYNC-Drücke (damit eine Fernbedienung sie weitergeben kann). */
  syncCount = 0;
  private listeners = new Set<() => void>();

  constructor(bpm = 120, private readonly now: Now = () => performance.now()) {
    this._bpm = clampBpm(bpm);
    this.anchorMs = now();
  }

  get bpm() {
    return this._bpm;
  }

  beatAt(ms = this.now()): number {
    return this.anchorBeat + ((ms - this.anchorMs) * this._bpm) / 60000;
  }

  setBpm(bpm: number, ms = this.now()) {
    const next = clampBpm(bpm);
    if (next === this._bpm) return;
    this.anchorBeat = this.beatAt(ms);
    this.anchorMs = ms;
    this._bpm = next;
    this.emit();
  }

  nudge(delta: number, ms = this.now()) {
    this.setBpm(this._bpm + delta, ms);
  }

  /** ×2 bzw. /2 – nur wenn das Ergebnis im erlaubten Bereich liegt. */
  scale(factor: number, ms = this.now()) {
    const v = this._bpm * factor;
    if (v >= BPM_MIN && v <= BPM_MAX) this.setBpm(v, ms);
  }

  /** Setzt den Taktanfang (Zählzeit 1) auf genau diesen Moment. */
  sync(ms = this.now()) {
    this.anchorBeat = Math.round(this.beatAt(ms) / 4) * 4;
    this.anchorMs = ms;
    this.taps = [];
    this.syncCount++;
    this.emit();
  }

  /** Tap-Tempo: mittelt die letzten Abstände; jeder Tap legt außerdem einen Schlag auf diesen Moment. */
  tap(ms = this.now()) {
    const last = this.taps[this.taps.length - 1];
    if (last !== undefined && ms - last > TAP_RESET_MS) this.taps = [];
    this.taps.push(ms);
    if (this.taps.length > TAP_MAX) this.taps.shift();
    if (this.taps.length >= 2) {
      const span = this.taps[this.taps.length - 1] - this.taps[0];
      this._bpm = clampBpm(60000 / (span / (this.taps.length - 1)));
    }
    this.anchorBeat = Math.round(this.beatAt(ms));
    this.anchorMs = ms;
    this.emit();
  }

  /** Tempo und Beat-Position übernehmen (z. B. vom Laptop, wenn dies eine Fernbedienung ist). */
  align(bpm: number, beat: number, ms = this.now()) {
    const next = clampBpm(bpm);
    const drift = Math.abs(this.beatAt(ms) - beat);
    if (next === this._bpm && drift < 0.04) return;
    this._bpm = next;
    this.anchorBeat = beat;
    this.anchorMs = ms;
    this.emit();
  }

  get tapCount() {
    return this.taps.length;
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }
}
