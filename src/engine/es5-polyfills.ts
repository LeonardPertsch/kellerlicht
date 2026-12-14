/**
 * Nachrüstungen für sehr alte Browser (iOS 9), nur für engine-es5.js (einfach.html).
 * Muss als ERSTES importiert werden, weil die Effekt-Registry Object.fromEntries beim Laden nutzt.
 */
/* eslint-disable no-extend-native */
const O = Object as unknown as { fromEntries?: (e: [string, unknown][]) => Record<string, unknown> };
if (!O.fromEntries) {
  O.fromEntries = (entries) => {
    const out: Record<string, unknown> = {};
    for (let i = 0; i < entries.length; i++) out[entries[i][0]] = entries[i][1];
    return out;
  };
}

const S = String.prototype as unknown as { padStart?: (n: number, f?: string) => string };
if (!S.padStart) {
  S.padStart = function (this: string, n: number, fill = ' ') {
    let s = String(this);
    while (s.length < n) s = fill + s;
    return s.slice(s.length - Math.max(n, String(this).length));
  };
}

type Fillable = { fill?: (v: number, start?: number, end?: number) => unknown; length: number; [i: number]: number };
for (const T of [Float32Array, Float64Array, Uint8Array, Int32Array]) {
  const p = T.prototype as unknown as Fillable;
  if (!p.fill) {
    p.fill = function (this: Fillable, v: number, start = 0, end = this.length) {
      for (let i = start < 0 ? this.length + start : start; i < (end < 0 ? this.length + end : end); i++) this[i] = v;
      return this;
    };
  }
}
