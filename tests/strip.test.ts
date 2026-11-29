import { describe, expect, it } from 'vitest';
import { DJ_TABLE, planToWorld, ROOM, STRIP, STRIP_POINTS } from '../src/config/basement';
import { buildStrip } from '../src/scene/strip';
import { stripLayout } from '../src/scene/layout';

const layout = stripLayout();
const N = STRIP.ledCount;

describe('LED-Verteilung auf dem Spline', () => {
  it('hat genau 300 LEDs', () => {
    expect(layout.positions.length).toBe(N * 3);
    expect(layout.arc.length).toBe(N);
  });

  it('LEDs liegen nach Bogenlänge in exakt gleichen Abständen', () => {
    const pitch = layout.length / N;
    expect(layout.arc[0]).toBeCloseTo(pitch / 2, 6);
    for (let i = 1; i < N; i++) expect(layout.arc[i] - layout.arc[i - 1]).toBeCloseTo(pitch, 5);
  });

  it('räumliche Abstände benachbarter LEDs sind gleichmäßig (±10 %, Luftlinie in engen Kringeln kürzer)', () => {
    const p = layout.positions;
    const pitch = layout.length / N;
    for (let i = 1; i < N; i++) {
      const d = Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 1] - p[i * 3 - 2], p[i * 3 + 2] - p[i * 3 - 1]);
      expect(d).toBeGreaterThan(pitch * 0.9);
      expect(d).toBeLessThan(pitch * 1.0001);
    }
  });

  it('LED 0 sitzt am Anfang, LED 299 am Ende der Kette', () => {
    const p = layout.positions;
    const start = layout.curve.getPointAt(0);
    const end = layout.curve.getPointAt(1);
    const pitch = layout.length / N;
    expect(Math.hypot(p[0] - start.x, p[1] - start.y, p[2] - start.z)).toBeLessThan(pitch);
    const n = (N - 1) * 3;
    expect(Math.hypot(p[n] - end.x, p[n + 1] - end.y, p[n + 2] - end.z)).toBeLessThan(pitch);
  });

  it('alle LEDs hängen im Raum, unter der Decke und über dem Tisch', () => {
    const p = layout.positions;
    for (let i = 0; i < N; i++) {
      expect(p[i * 3]).toBeGreaterThan(0);
      expect(p[i * 3]).toBeLessThan(ROOM.width);
      expect(p[i * 3 + 1]).toBeLessThan(ROOM.height);
      expect(p[i * 3 + 1]).toBeGreaterThan(DJ_TABLE.height + 0.3);
      expect(p[i * 3 + 2]).toBeGreaterThan(0);
      expect(p[i * 3 + 2]).toBeLessThan(ROOM.depth);
    }
  });

  it('mit fitToLength wird die Form auf genau 5 m gebracht', () => {
    const fitted = buildStrip(STRIP_POINTS.map(planToWorld), N, STRIP.length);
    expect(fitted.length).toBeCloseTo(STRIP.length, 2);
    expect(fitted.scale).toBeLessThan(1);
  });
});
