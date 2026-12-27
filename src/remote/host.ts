import { DISC_MODES, type DiscMode } from '../engine/discs';
import { EFFECTS, EFFECT_LIST } from '../engine/effects';
import { applyMasterHex, MASTER_COLORS } from '../engine/masterColor';
import { PRESETS, PRESETS_PER_PAGE } from '../engine/presets';
import type { EffectId } from '../engine/types';
import { clock } from '../runtime';
import { DIVISIONS } from '../engine/layers';
import { clearAll, flashDisc, loadOwn, loadPreset, removeLayer, setDiscs, setMasterColor, togglePad, updateParams } from '../state/actions';
import { SWATCHES } from '../ui/colors';
import { store } from '../state/store';
import { apiUrl, callApi, LOOK_KEYS, sleep, type Catalog, type HostState, type LookFields, type RemoteCmd } from './protocol';

const HEX = /^#[0-9a-f]{6}$/i;
const DIRS = ['fwd', 'rev', 'out', 'in'];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v || 0));

const CATALOG: Catalog = {
  presets: PRESETS.map((p) => p.name),
  perPage: PRESETS_PER_PAGE,
  effects: EFFECT_LIST.map((e) => ({ id: e.id, name: e.name, group: e.group, controls: e.controls, sizeLabel: e.sizeLabel, colorLabels: e.colorLabels })),
  divisions: DIVISIONS,
  swatches: SWATCHES,
  discModes: DISC_MODES.map((m) => ({ id: m.id, name: m.name })),
  colors: MASTER_COLORS.map((m) => ({ id: m.id, name: m.name, hex: applyMasterHex('#ff0000', m) })),
};

export interface HostStatus {
  /** verbunden mit dem NAS-Relais */
  online: boolean;
  error: string;
  /** Zeitpunkt des letzten Befehls von einem Handy (ms) */
  lastCmd: number;
}

/**
 * Desktop-App als Brücke: meldet sich beim Relais an, holt Befehle der Handys ab (Long-Polling)
 * und legt bei jeder Änderung den eigenen Stand dort ab.
 */
export class RemoteHost {
  private api = '';
  private running = false;
  private ack = 0;
  private pushTimer: ReturnType<typeof setTimeout> | undefined;
  private beat: ReturnType<typeof setInterval> | undefined;
  private unsub: (() => void)[] = [];
  private gen = 0;
  status: HostStatus = { online: false, error: '', lastCmd: 0 };
  private listeners = new Set<() => void>();

  start(pageUrl: string) {
    this.stop();
    if (!pageUrl) return;
    this.api = apiUrl(pageUrl);
    this.running = true;
    const gen = ++this.gen;
    let last: Partial<LookFields> = {};
    let lastFlash: unknown = null;
    this.unsub.push(
      store.subscribe(() => {
        const s = store.get();
        if (LOOK_KEYS.some((k) => s[k] !== last[k]) || s.discFlash !== lastFlash) {
          last = Object.fromEntries(LOOK_KEYS.map((k) => [k, s[k]]));
          lastFlash = s.discFlash;
          this.schedulePush();
        }
      }),
      clock.subscribe(() => this.schedulePush()),
    );
    this.beat = setInterval(() => this.schedulePush(0), 5000);
    void this.loop(gen);
  }

  stop() {
    this.running = false;
    this.gen++;
    this.unsub.forEach((u) => u());
    this.unsub = [];
    clearInterval(this.beat);
    clearTimeout(this.pushTimer);
    this.setStatus({ online: false, error: '' });
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private setStatus(p: Partial<HostStatus>) {
    this.status = { ...this.status, ...p };
    this.listeners.forEach((l) => l());
  }

  private schedulePush(delay = 120) {
    clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => void this.push(), delay);
  }

  private snapshot(): HostState {
    const s = store.get();
    const look = Object.fromEntries(LOOK_KEYS.map((k) => [k, s[k]])) as unknown as LookFields;
    const discFlash = s.discFlash && !Number.isNaN(s.discFlash.start) ? s.discFlash : null;
    return { ...look, bpm: clock.bpm, beat: clock.beatAt(), wall: Date.now(), ack: this.ack, catalog: CATALOG, discFlash };
  }

  private pushing = false;
  private pushAgain = false;
  /** Laufende Nummer der Meldungen; startet bei der Uhrzeit, damit sie auch nach einem Neustart weiter wächst. */
  private rev = Date.now();

  /**
   * Stand ans Relais schicken – immer nur eine Meldung gleichzeitig. Kommt währenddessen eine
   * Änderung, wird danach sofort der neueste Stand nachgeschickt. (Parallel gesendete Meldungen
   * könnten in falscher Reihenfolge ankommen; dann sähe das iPad kurz einen älteren Stand.)
   */
  private async push() {
    if (!this.running) return;
    if (this.pushing) {
      this.pushAgain = true;
      return;
    }
    this.pushing = true;
    try {
      do {
        this.pushAgain = false;
        try {
          await callApi(this.api, { op: 'push', rev: ++this.rev, state: this.snapshot() });
        } catch {
          // nächster Versuch beim nächsten Push oder Herzschlag
        }
      } while (this.pushAgain && this.running);
    } finally {
      this.pushing = false;
    }
  }

  private apply(cmd: RemoteCmd) {
    if (cmd.t === 'bpm') clock.setBpm(cmd.bpm);
    else if (cmd.t === 'sync') clock.sync();
    else if (cmd.t === 'nudge') clock.nudge(cmd.delta);
    else if (cmd.t === 'preset') {
      if (PRESETS[cmd.idx]) loadPreset(cmd.idx);
    } else if (cmd.t === 'own') loadOwn(cmd.idx);
    else if (cmd.t === 'pad') {
      if (cmd.effect in EFFECTS) togglePad(cmd.effect as EffectId);
    } else if (cmd.t === 'clear') clearAll();
    else if (cmd.t === 'discflash') flashDisc();
    else if (cmd.t === 'disc') {
      if (DISC_MODES.some((m) => m.id === cmd.mode)) setDiscs({ mode: cmd.mode as DiscMode });
    } else if (cmd.t === 'color') {
      if (MASTER_COLORS.some((m) => m.id === cmd.id)) setMasterColor(cmd.id);
    } else if (cmd.t === 'set') {
      if (cmd.key === 'master') store.set({ master: Math.min(1, Math.max(0, Number(cmd.value) || 0)) });
      else store.set({ [cmd.key]: !!cmd.value });
    } else if (cmd.t === 'layer') {
      const layer = store.get().layers.find((l) => l.id === cmd.id);
      if (!layer) return;
      const p = cmd.patch;
      const params: Record<string, unknown> = {};
      if (typeof p.division === 'number' && DIVISIONS.some((d) => d.beats === p.division)) params.division = p.division;
      if (typeof p.intensity === 'number') params.intensity = clamp01(p.intensity);
      if (typeof p.size === 'number') params.size = clamp01(p.size);
      if (typeof p.color === 'string' && HEX.test(p.color)) params.color = p.color;
      if (typeof p.color2 === 'string' && HEX.test(p.color2)) params.color2 = p.color2;
      if (typeof p.direction === 'string' && DIRS.includes(p.direction)) params.direction = p.direction;
      if (Object.keys(params).length) updateParams(cmd.id, params);
      if (typeof p.enabled === 'boolean' && p.enabled !== layer.enabled) {
        store.set((s) => ({ layers: s.layers.map((l) => (l.id === cmd.id ? { ...l, enabled: !!p.enabled } : l)), dirty: s.active !== null }));
      }
    } else if (cmd.t === 'remove') {
      if (store.get().layers.some((l) => l.id === cmd.id)) removeLayer(cmd.id);
    } else if (cmd.t === 'discs') {
      const p = cmd.patch;
      const patch: Record<string, unknown> = {};
      if (typeof p.color === 'string' && HEX.test(p.color)) patch.color = p.color;
      if (typeof p.division === 'number' && DIVISIONS.some((d) => d.beats === p.division)) patch.division = p.division;
      if (typeof p.intensity === 'number') patch.intensity = clamp01(p.intensity);
      if (Object.keys(patch).length) setDiscs(patch);
    } else if (cmd.t === 'patch') {
      const patch = cmd.patch;
      store.set((s) => {
        const layers = patch.layers ?? s.layers;
        const keepSel = s.selectedId === 'discs' || layers.some((l) => l.id === s.selectedId);
        return {
          ...patch,
          selectedId: keepSel ? s.selectedId : (layers[layers.length - 1]?.id ?? null),
          ...(cmd.fade ? { fadeFrom: s.layers, fadeDiscs: s.discs, fadeAt: performance.now() } : {}),
        };
      });
    }
  }

  private async loop(gen: number) {
    while (this.running && gen === this.gen) {
      try {
        const hello = await callApi<{ seq?: number }>(this.api, { op: 'hello' });
        // Was geschickt wurde, während die App aus war, nicht nachträglich ausführen.
        this.ack = Math.max(this.ack, hello.seq ?? 0);
        this.setStatus({ online: true, error: '' });
        await this.push();
        while (this.running && gen === this.gen) {
          const r = await callApi<{ seq: number; cmds: { seq: number; cmd: RemoteCmd }[] }>(this.api, {
            op: 'pull',
            after: this.ack,
          });
          if (gen !== this.gen) return;
          if (r.seq < this.ack) this.ack = 0; // Relais neu aufgesetzt
          for (const c of r.cmds) {
            if (c.seq <= this.ack) continue;
            this.apply(c.cmd);
            this.ack = c.seq;
          }
          if (r.cmds.length) {
            this.setStatus({ lastCmd: Date.now() });
            this.schedulePush(0);
          }
          if (!this.status.online) this.setStatus({ online: true, error: '' });
        }
      } catch (err) {
        if (gen !== this.gen) return;
        this.setStatus({ online: false, error: err instanceof Error ? err.message : String(err) });
        await sleep(3000);
      }
    }
  }
}

export const remoteHost = new RemoteHost();
