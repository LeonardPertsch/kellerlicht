import { CatmullRomCurve3, Vector3 } from 'three';

export interface StripLayout {
  /** Spline durch die Stützpunkte. arcLengthDivisions ist hoch gesetzt, damit getPointAt genau ist. */
  curve: CatmullRomCurve3;
  /** Faktor, mit dem die Form skaliert wurde (1 = wie gezeichnet). */
  scale: number;
  /** Länge der Kurve (Meter). */
  length: number;
  /** LED-Positionen, x/y/z hintereinander (3 * count). */
  positions: Float32Array;
  /** Bogenlänge jeder LED ab Strip-Anfang (Meter). */
  arc: Float32Array;
}

const SAMPLES = 8000;

function makeCurve(points: Vector3[]) {
  const curve = new CatmullRomCurve3(points, false, 'centripetal');
  curve.arcLengthDivisions = SAMPLES;
  return curve;
}

/** Tabelle: Parameter t → kumulierte Bogenlänge, fein abgetastet. */
function arcTable(curve: CatmullRomCurve3, samples = SAMPLES) {
  const ts = new Float64Array(samples + 1);
  const lens = new Float64Array(samples + 1);
  const prev = curve.getPoint(0);
  const cur = new Vector3();
  for (let i = 1; i <= samples; i++) {
    const t = i / samples;
    curve.getPoint(t, cur);
    ts[i] = t;
    lens[i] = lens[i - 1] + cur.distanceTo(prev);
    prev.copy(cur);
  }
  return { ts, lens, total: lens[samples] };
}

/** Kurvenparameter t für eine gegebene Bogenlänge s (binäre Suche + lineare Interpolation). */
function tAtArc(table: ReturnType<typeof arcTable>, s: number) {
  const { ts, lens } = table;
  let lo = 0;
  let hi = lens.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (lens[mid] < s) lo = mid;
    else hi = mid;
  }
  const span = lens[hi] - lens[lo];
  const f = span > 0 ? (s - lens[lo]) / span : 0;
  return ts[lo] + (ts[hi] - ts[lo]) * f;
}

/**
 * Baut die Kette aus Stützpunkten in Weltkoordinaten und verteilt `count` LEDs in gleichen
 * Abständen nach Bogenlänge. LED i sitzt in der Mitte ihres Rasters: s = (i + 0.5) · L / count.
 * Mit `targetLength` wird die ganze Form um ihre Mitte unter der Decke gleichmäßig verkleinert
 * (Grundriss und Durchhang), bis die Kurve genau so lang ist.
 */
export function buildStrip(points: [number, number, number][], count: number, targetLength?: number): StripLayout {
  const raw = points.map(([x, y, z]) => new Vector3(x, y, z));
  const cx = raw.reduce((a, p) => a + p.x, 0) / raw.length;
  const cz = raw.reduce((a, p) => a + p.z, 0) / raw.length;
  const top = Math.max(...raw.map((p) => p.y));
  const scaled = (s: number) =>
    raw.map((p) => new Vector3(cx + (p.x - cx) * s, top - (top - p.y) * s, cz + (p.z - cz) * s));

  let scale = 1;
  if (targetLength) {
    let lo = 0.02;
    let hi = 4;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (arcTable(makeCurve(scaled(mid)), 2000).total < targetLength) lo = mid;
      else hi = mid;
    }
    scale = (lo + hi) / 2;
  }
  const curve = makeCurve(scaled(scale));
  const table = arcTable(curve);
  const positions = new Float32Array(count * 3);
  const arc = new Float32Array(count);
  const p = new Vector3();
  for (let i = 0; i < count; i++) {
    const s = ((i + 0.5) * table.total) / count;
    curve.getPoint(tAtArc(table, s), p);
    positions[i * 3] = p.x;
    positions[i * 3 + 1] = p.y;
    positions[i * 3 + 2] = p.z;
    arc[i] = s;
  }
  return { curve, scale, length: table.total, positions, arc };
}
