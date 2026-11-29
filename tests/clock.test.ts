import { describe, expect, it } from 'vitest';
import { BeatClock, BPM_MAX, BPM_MIN } from '../src/engine/clock';
import { MAX_STROBE_HZ, safeDivision } from '../src/engine/safety';

function fakeTime(start = 1000) {
  let t = start;
  return { now: () => t, set: (v: number) => (t = v), add: (d: number) => (t += d) };
}

describe('BeatClock', () => {
  it('zählt bei 120 BPM zwei Beats pro Sekunde', () => {
    const time = fakeTime();
    const c = new BeatClock(120, time.now);
    time.add(1000);
    expect(c.beatAt()).toBeCloseTo(2, 9);
  });

  it('driftet auch nach 10 Stunden nicht', () => {
    const time = fakeTime(123.456);
    const c = new BeatClock(128, time.now);
    const hours = 10;
    time.add(hours * 3600 * 1000);
    expect(c.beatAt()).toBeCloseTo((hours * 3600 * 128) / 60, 6);
  });

  it('springt bei einer BPM-Änderung nicht', () => {
    const time = fakeTime();
    const c = new BeatClock(120, time.now);
    time.add(1234);
    const before = c.beatAt();
    c.setBpm(174);
    expect(c.beatAt()).toBeCloseTo(before, 9);
    time.add(1000);
    expect(c.beatAt()).toBeCloseTo(before + 174 / 60, 9);
  });

  it('viele Nudges hintereinander bleiben stetig', () => {
    const time = fakeTime();
    const c = new BeatClock(120, time.now);
    let prev = c.beatAt();
    for (let i = 0; i < 500; i++) {
      time.add(16.7);
      c.nudge(i % 2 ? 1 : -1);
      const b = c.beatAt();
      expect(b).toBeGreaterThan(prev);
      expect(b - prev).toBeLessThan(0.1);
      prev = b;
    }
  });

  it('begrenzt BPM auf 40–220 und ignoriert ×2 außerhalb', () => {
    const time = fakeTime();
    const c = new BeatClock(120, time.now);
    c.setBpm(999);
    expect(c.bpm).toBe(BPM_MAX);
    c.setBpm(1);
    expect(c.bpm).toBe(BPM_MIN);
    c.setBpm(150);
    c.scale(2);
    expect(c.bpm).toBe(150);
    c.scale(0.5);
    expect(c.bpm).toBe(75);
  });

  it('Sync legt Zählzeit 1 auf den Moment des Tippens', () => {
    const time = fakeTime();
    const c = new BeatClock(120, time.now);
    time.add(3170);
    c.sync();
    expect(c.beatAt() % 4).toBeCloseTo(0, 9);
    time.add(2000); // 4 Beats später wieder Taktanfang
    expect(c.beatAt() % 4).toBeCloseTo(0, 9);
  });

  it('Tap-Tempo mittelt die Abstände und legt den Schlag auf den Tap', () => {
    const time = fakeTime();
    const c = new BeatClock(120, time.now);
    for (const ms of [0, 500, 1000, 1500].map((x) => 5000 + x)) {
      time.set(ms);
      c.tap();
    }
    // 4 Taps im Abstand 476 ms ≈ 126 BPM
    const t0 = 20000;
    for (let i = 0; i < 4; i++) {
      time.set(t0 + i * 476);
      c.tap();
    }
    expect(c.bpm).toBeCloseTo(126.1, 1);
    expect(c.beatAt() - Math.round(c.beatAt())).toBeCloseTo(0, 9);
  });

  it('Tap-Pause über 2 s startet neu', () => {
    const time = fakeTime();
    const c = new BeatClock(120, time.now);
    time.set(0);
    c.tap();
    time.set(600);
    c.tap();
    expect(c.bpm).toBe(100);
    time.set(5000);
    c.tap();
    expect(c.tapCount).toBe(1);
    expect(c.bpm).toBe(100);
  });
});

describe('Strobe-Begrenzung', () => {
  it('bleibt bei jeder BPM unter der Maximalfrequenz', () => {
    for (let bpm = 40; bpm <= 220; bpm += 1) {
      for (const div of [0.25, 0.5, 1]) {
        const hz = bpm / 60 / safeDivision(div, bpm);
        expect(hz).toBeLessThanOrEqual(MAX_STROBE_HZ);
      }
    }
  });
});
