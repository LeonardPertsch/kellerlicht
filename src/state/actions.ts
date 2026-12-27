import { EFFECTS } from '../engine/effects';
import { cloneLayers, makeLayer } from '../engine/layers';
import { PRESETS } from '../engine/presets';
import type { DiscSettings } from '../engine/discs';
import type { EffectId, Layer, LayerParams, Scene } from '../engine/types';
import { store, type Page } from './store';

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(msg: string) {
  clearTimeout(toastTimer);
  store.set({ toast: msg });
  toastTimer = setTimeout(() => store.set({ toast: null }), 2600);
}

/** Ebenen ändern; markiert einen geladenen Look als „geändert“. */
function setLayers(layers: Layer[], selectedId?: string | null) {
  store.set((s) => ({
    layers,
    selectedId:
      selectedId === undefined
        ? s.selectedId === DISCS_ID || layers.some((l) => l.id === s.selectedId)
          ? s.selectedId
          : (layers[layers.length - 1]?.id ?? null)
        : selectedId,
    dirty: s.active !== null,
  }));
}

/** Pad antippen: Effekt dazu – oder, wenn schon da, wieder raus. Basis-Effekte ersetzen sich gegenseitig. */
export function togglePad(effect: EffectId) {
  const { layers } = store.get();
  if (layers.some((l) => l.effect === effect)) {
    setLayers(layers.filter((l) => l.effect !== effect));
    return;
  }
  if (EFFECTS[effect].group === 'base') {
    const idx = layers.findIndex((l) => EFFECTS[l.effect].group === 'base');
    if (idx >= 0) {
      const old = layers[idx];
      const fresh = makeLayer(effect, { color: old.params.color, intensity: old.params.intensity });
      const next = layers.slice();
      next[idx] = fresh;
      setLayers(next, fresh.id);
      return;
    }
    const fresh = makeLayer(effect);
    setLayers([fresh, ...layers], fresh.id);
    return;
  }
  const fresh = makeLayer(effect);
  setLayers([...layers, fresh], fresh.id);
}

export const selectLayer = (id: string) => store.set({ selectedId: id });

export function updateParams(id: string, patch: Partial<LayerParams>) {
  setLayers(store.get().layers.map((l) => (l.id === id ? { ...l, params: { ...l.params, ...patch } } : l)));
}

export function toggleEnabled(id: string) {
  setLayers(store.get().layers.map((l) => (l.id === id ? { ...l, enabled: !l.enabled } : l)));
}

export function removeLayer(id: string) {
  const layers = store.get().layers;
  const i = layers.findIndex((l) => l.id === id);
  const next = layers.filter((l) => l.id !== id);
  setLayers(next, next[Math.min(i, next.length - 1)]?.id ?? null);
}

export function clearAll() {
  setLayers([], null);
  store.set({ cueRun: null });
}

export const setMaster = (master: number) => store.set({ master });
export const toggleBlackout = () => store.set((s) => ({ blackout: !s.blackout }));
export const setHoldFlash = (holdFlash: boolean) => store.set({ holdFlash });
export const setHoldStrobe = (holdStrobe: boolean) => store.set({ holdStrobe });

// ---------- Presets & eigene Looks ----------

export const setPage = (page: Page) => store.set({ page, saveMode: false });

export function activeName(): string {
  const { active, own } = store.get();
  if (!active) return '';
  return active.kind === 'presets' ? PRESETS[active.idx]?.name ?? '' : own[active.idx]?.name ?? '';
}

export function toggleSaveMode() {
  const s = store.get();
  if (s.saveMode) {
    store.set({ saveMode: false });
    return;
  }
  store.set({ saveMode: true, page: 'own', saveName: activeName() });
}

export const setSaveName = (saveName: string) => store.set({ saveName });

export const setMasterColor = (masterColor: string) => store.set({ masterColor });
export const togglePreview3d = () => store.set((s) => ({ preview3d: !s.preview3d }));

/** Teller-Einstellungen ändern; markiert einen geladenen Look als „geändert“. */
export function setDiscs(patch: Partial<DiscSettings>) {
  store.set((s) => ({ discs: { ...s.discs, ...patch }, dirty: s.active !== null }));
}

/** ID, unter der die Teller in der Liste „Aktiv“ auswählbar sind. */
export const DISCS_ID = 'discs';

/** Neuen Look übernehmen – mit ganz kurzer Überblendung vom bisherigen. */
function applyLook(scene: Scene, active: { kind: 'presets' | 'own'; idx: number }) {
  const layers = cloneLayers(scene.layers);
  store.set((s) => ({
    layers,
    selectedId: s.selectedId === DISCS_ID ? DISCS_ID : (layers[layers.length - 1]?.id ?? null),
    discs: scene.discs ? { ...scene.discs } : s.discs,
    active,
    dirty: false,
    fadeFrom: s.layers,
    // Track-Looks: alte Teller nicht überblenden, damit nie zwei auf einmal leuchten.
    fadeDiscs: scene.track ? { ...s.discs, mode: 'off' } : s.discs,
    fadeAt: performance.now(),
    // Ablauf startet beim nächsten Bild (dort ist die Beat-Clock bekannt), jeder andere Look beendet ihn.
    cueRun: scene.track ? { start: Number.NaN, track: scene.track } : null,
  }));
}

/** Eigenen Look laden (ohne Speichern-Modus – für die Fernbedienung). */
export function loadOwn(idx: number) {
  const scene = store.get().own[idx];
  if (scene) applyLook(scene, { kind: 'own', idx });
}

export function loadPreset(idx: number) {
  applyLook(PRESETS[idx], { kind: 'presets', idx });
}

/** Eigener Platz: im Speichern-Modus speichern, sonst laden. */
export function tapOwn(idx: number) {
  const s = store.get();
  const existing = s.own[idx];
  if (s.saveMode) {
    const own = s.own.slice();
    // Leeren nur, wenn wirklich nichts leuchtet (ein Look kann auch nur aus Tellern bestehen).
    if (s.layers.length === 0 && s.discs.mode === 'off') {
      own[idx] = null;
      const wasActive = s.active?.kind === 'own' && s.active.idx === idx;
      store.set({ own, saveMode: false, active: wasActive ? null : s.active });
      toast(`Platz ${idx + 1} geleert`);
      return;
    }
    const name = s.saveName.trim() || existing?.name || `Look ${idx + 1}`;
    own[idx] = { name, layers: cloneLayers(s.layers), discs: { ...s.discs } };
    store.set({ own, saveMode: false, active: { kind: 'own', idx }, dirty: false });
    toast(`„${name}“ gespeichert`);
    return;
  }
  if (!existing) {
    toast('Leerer Platz – erst SPEICHERN tippen, dann hier');
    return;
  }
  applyLook(existing, { kind: 'own', idx });
}
