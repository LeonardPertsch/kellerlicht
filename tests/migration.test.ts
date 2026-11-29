import { describe, expect, it, vi } from 'vitest';

describe('Speicherstand aus Version 1', () => {
  it('übernimmt selbst gespeicherte Szenen (ab A6) in „Eigene“', async () => {
    const v1 = {
      version: 1,
      layers: [],
      scenes: [
        { name: 'Glut', layers: [] },
        null, null, null, null,
        { name: 'Mein Komet-Rave', layers: [{ effect: 'comet', enabled: true, params: { color: '#ff0000' } }] },
        null,
        { name: 'Zweiter', layers: [{ effect: 'rainbow', enabled: true, params: {} }] },
      ],
      bpm: 128,
    };
    vi.stubGlobal('window', {
      klsStorage: { load: () => JSON.stringify(v1), save: () => true },
      addEventListener: () => {},
    });
    const { store } = await import('../src/state/store');
    const s = store.get();
    expect(s.own[0]?.name).toBe('Mein Komet-Rave');
    expect(s.own[0]?.layers[0].effect).toBe('comet');
    expect(s.own[1]?.name).toBe('Zweiter');
    expect(s.own[1]?.layers).toEqual([]); // Regenbogen gibt es nicht mehr
    expect(s.bpm).toBe(128);
    vi.unstubAllGlobals();
  });
});
