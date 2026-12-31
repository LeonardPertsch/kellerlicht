import { DEFAULT_DISC_LEDS, sanitizeDiscLeds, type DiscTest } from '../output/discmap';
import type { DiscFlash } from '../engine/discflash';
import { useSyncExternalStore } from 'react';
import { cloneLayers, sanitizeLayers } from '../engine/layers';
import { PRESETS } from '../engine/presets';
import { DEFAULT_DISCS, sanitizeDiscs, type DiscSettings } from '../engine/discs';
import type { Layer, Scene } from '../engine/types';
import type { Device } from '../output/wled';
import { loadRaw, saveRaw } from './persist';

export const OWN_SLOTS = 16;

export type Page = 'club' | 'calm' | 'party' | 'beauty' | 'own';
export interface ActiveLook {
  kind: 'presets' | 'own';
  idx: number;
}

export interface AppState {
  layers: Layer[];
  selectedId: string | null;
  master: number;
  blackout: boolean;
  holdFlash: boolean;
  holdStrobe: boolean;
  /** Eigene Looks (Speicherplätze). */
  own: (Scene | null)[];
  page: Page;
  saveMode: boolean;
  saveName: string;
  /** Zuletzt geladener Look – und ob er seitdem verändert wurde. */
  active: ActiveLook | null;
  dirty: boolean;
  toast: string | null;
  bpm: number;
  /** Masterfarbe (id aus MASTER_COLORS). */
  masterColor: string;
  /** Kurzer Übergang beim Laden eines Looks: vorheriger Look + Startzeit (performance.now). */
  fadeFrom: Layer[] | null;
  fadeDiscs: DiscSettings | null;
  fadeAt: number;
  /** Die 4 Teller an der DJ-Wand. */
  discs: DiscSettings;
  /** Teller-Flash per Knopf (wird nicht gespeichert). */
  discFlash: DiscFlash | null;
  /** Zugeordnete WLED-Geräte (ESP32) je Ausgang. */
  devices: { strip: Device | null; discs: Device | null };
  /** Echte LED-Zahl je Teller (Ringe können mehr/weniger als 12 haben). */
  discLeds: number[];
  /** Teller-Test im Geräte-Fenster (nicht gespeichert). */
  discTest: DiscTest | null;
  /** An die Geräte senden (an/aus). */
  outputOn: boolean;
  /** Fernbedienung über die Webseite: Adresse der Kellerlicht-Seite, an/aus. */
  remote: { url: string; on: boolean; v?: 2 };
  /** 3D-Kellervorschau an (sonst nur ein schlanker LED-Monitor – spart Grafikleistung). */
  preview3d: boolean;
}

function readScene(s: unknown): Scene | null {
  if (!s || typeof s !== 'object' || typeof (s as Scene).name !== 'string') return null;
  const scene = s as Scene;
  return { name: scene.name, layers: sanitizeLayers(scene.layers), discs: scene.discs ? sanitizeDiscs(scene.discs) : undefined };
}

function readDevice(d: unknown): Device | null {
  if (!d || typeof d !== 'object' || typeof (d as Device).host !== 'string') return null;
  const dev = d as Device;
  return {
    host: dev.host,
    name: typeof dev.name === 'string' ? dev.name : dev.host,
    maxMa: typeof dev.maxMa === 'number' ? dev.maxMa : 2000,
    ledMa: typeof dev.ledMa === 'number' ? dev.ledMa : 55,
  };
}

function readDevices(raw: unknown): AppState['devices'] {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return { strip: readDevice(r.strip), discs: readDevice(r.discs) };
}

function readRemote(raw: unknown): AppState['remote'] {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<AppState['remote']> & { v?: number };
  return {
    url: typeof r.url === 'string' && r.url ? r.url : (import.meta.env.VITE_REMOTE_URL ?? ''),
    // Standard: an. Einstellungen aus der alten QR-Version (ohne v: 2) gelten nicht mehr.
    on: r.v === 2 ? r.on !== false : true,
  };
}

function load(): AppState {
  const raw = (loadRaw() ?? {}) as Record<string, unknown>;
  const own: (Scene | null)[] = Array(OWN_SLOTS).fill(null);
  if (raw.version === 2 && Array.isArray(raw.own)) {
    raw.own.slice(0, OWN_SLOTS).forEach((s, i) => (own[i] = readScene(s)));
  } else if (Array.isArray(raw.scenes)) {
    // Version 1: A1–A5 waren Standard-Looks, alles danach war selbst gespeichert.
    raw.scenes
      .slice(5)
      .map(readScene)
      .filter(Boolean)
      .slice(0, OWN_SLOTS)
      .forEach((s, i) => (own[i] = s));
  }
  const hasLayers = Array.isArray(raw.layers);
  const layers = hasLayers ? sanitizeLayers(raw.layers) : cloneLayers(PRESETS[0].layers);
  // presetSet 2: Indizes 0–47 wie bisher, Club-Looks wurden hinten angehängt (48–63) – bleibt gültig.
  const active =
    raw.version === 2 && raw.presetSet === 2
      ? ((raw.active as ActiveLook | null) ?? null)
      : hasLayers
        ? null
        : { kind: 'presets' as const, idx: 0 };
  return {
    layers,
    selectedId: layers[layers.length - 1]?.id ?? null,
    master: typeof raw.master === 'number' ? raw.master : 1,
    blackout: false,
    holdFlash: false,
    holdStrobe: false,
    own,
    page: 'club',
    saveMode: false,
    saveName: '',
    active,
    dirty: raw.version === 2 && raw.dirty === true,
    toast: null,
    bpm: typeof raw.bpm === 'number' ? raw.bpm : 120,
    masterColor: typeof raw.masterColor === 'string' ? raw.masterColor : 'red',
    fadeFrom: null,
    fadeDiscs: null,
    discFlash: null,
    fadeAt: 0,
    discs: raw.discs ? sanitizeDiscs(raw.discs) : { ...DEFAULT_DISCS },
    devices: readDevices(raw.devices),
    discLeds: raw.discLeds ? sanitizeDiscLeds(raw.discLeds) : [...DEFAULT_DISC_LEDS],
    discTest: null,
    outputOn: raw.outputOn !== false,
    remote: readRemote(raw.remote),
    preview3d: raw.preview3d !== false,
  };
}

let state: AppState = load();
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

export function flush() {
  clearTimeout(saveTimer);
  const { layers, own, master, bpm, active, dirty, masterColor, preview3d, discs, devices, discLeds, outputOn, remote } = state;
  saveRaw({ version: 2, presetSet: 2, layers, own, master, bpm, active, dirty, masterColor, preview3d, discs, devices, discLeds, outputOn, remote: { ...remote, v: 2 } });
}

const PERSISTED: (keyof AppState)[] = ['layers', 'own', 'master', 'bpm', 'active', 'dirty', 'masterColor', 'preview3d', 'discs', 'devices', 'discLeds', 'outputOn', 'remote'];

export const store = {
  get: () => state,
  set(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
    const p = typeof patch === 'function' ? patch(state) : patch;
    state = { ...state, ...p };
    listeners.forEach((l) => l());
    if (PERSISTED.some((k) => k in p)) {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(flush, 250);
    }
  },
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};

export function useStore<T>(select: (s: AppState) => T): T {
  return useSyncExternalStore(store.subscribe, () => select(state));
}

if (typeof window !== 'undefined') window.addEventListener('beforeunload', flush);
