import { clock } from '../runtime';
import { store } from '../state/store';
import { apiUrl, callApi, LOOK_KEYS, sleep, type HostState, type LookFields, type RemoteCmd } from './protocol';

export interface ClientStatus {
  /** Relais erreichbar */
  online: boolean;
  /** Laptop-App hat sich kürzlich gemeldet */
  appOnline: boolean;
  error: string;
}

/**
 * Handy als Fernbedienung: spiegelt den Stand der Laptop-App und schickt jede eigene Änderung
 * als Befehl. Damit eigene Eingaben nicht vom etwas älteren Stand des Laptops überschrieben werden,
 * wird ein Stand erst übernommen, wenn der Laptop alle gesendeten Befehle bestätigt hat.
 */
export class RemoteClient {
  private api: string;
  private applying = false;
  private lastSent = 0;
  private lastLook: Partial<LookFields> = {};
  private lastBpm = clock.bpm;
  private lastSync = clock.syncCount;
  private since = 0;
  private sending: Promise<unknown> = Promise.resolve();
  status: ClientStatus = { online: false, appOnline: false, error: '' };
  private listeners = new Set<() => void>();

  constructor(
    pageUrl: string,
    private readonly session: string,
  ) {
    this.api = apiUrl(pageUrl);
  }

  start() {
    this.remember();
    store.subscribe(() => {
      if (this.applying) return;
      const s = store.get();
      const changed = LOOK_KEYS.filter((k) => s[k] !== this.lastLook[k]);
      if (!changed.length) return;
      const patch = Object.fromEntries(changed.map((k) => [k, s[k]])) as Partial<LookFields>;
      this.remember();
      // Ein neu geladener Look (andere Auswahl) wird beim Laptop kurz überblendet.
      this.send({ t: 'patch', patch, fade: changed.includes('active') && !s.dirty });
    });
    clock.subscribe(() => {
      if (this.applying) return;
      if (clock.syncCount !== this.lastSync) {
        this.lastSync = clock.syncCount;
        this.send({ t: 'sync' });
      }
      if (clock.bpm !== this.lastBpm) {
        this.lastBpm = clock.bpm;
        this.send({ t: 'bpm', bpm: clock.bpm });
      }
    });
    void this.loop();
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private setStatus(p: Partial<ClientStatus>) {
    this.status = { ...this.status, ...p };
    this.listeners.forEach((l) => l());
  }

  private remember() {
    const s = store.get();
    this.lastLook = Object.fromEntries(LOOK_KEYS.map((k) => [k, s[k]]));
  }

  private send(cmd: RemoteCmd) {
    // Befehle der Reihe nach, damit die Reihenfolge am Laptop stimmt.
    this.sending = this.sending.then(async () => {
      try {
        const r = await callApi<{ seq: number }>(this.api, { op: 'cmd', s: this.session, cmd });
        this.lastSent = Math.max(this.lastSent, r.seq);
      } catch (err) {
        this.setStatus({ error: err instanceof Error ? err.message : String(err) });
      }
    });
  }

  private apply(st: HostState) {
    if (st.ack < this.lastSent) return; // Laptop hat unsere letzten Befehle noch nicht verarbeitet
    this.applying = true;
    try {
      const patch = Object.fromEntries(LOOK_KEYS.map((k) => [k, st[k]])) as Partial<LookFields>;
      store.set((s) => {
        const layers = patch.layers ?? s.layers;
        const keepSel = s.selectedId === 'discs' || layers.some((l) => l.id === s.selectedId);
        return { ...patch, selectedId: keepSel ? s.selectedId : (layers[layers.length - 1]?.id ?? null) };
      });
      const beatNow = st.beat + ((Date.now() - st.wall) * st.bpm) / 60000;
      clock.align(st.bpm, beatNow);
      this.lastBpm = clock.bpm;
      this.lastSync = clock.syncCount;
      this.remember();
    } finally {
      this.applying = false;
    }
  }

  private async loop() {
    for (;;) {
      try {
        const r = await callApi<{ at: number; state: HostState | null; appOnline: boolean }>(this.api, {
          op: 'state',
          s: this.session,
          since: this.since,
        });
        this.setStatus({ online: true, appOnline: r.appOnline, error: '' });
        if (r.state && r.at > this.since) {
          this.since = r.at;
          this.apply(r.state);
        }
      } catch (err) {
        this.setStatus({ online: false, error: err instanceof Error ? err.message : String(err) });
        await sleep(3000);
      }
    }
  }
}

/** Sitzungscode aus der Adresse (…/kellerlicht/?s=…), falls die Seite als Fernbedienung geöffnet wurde. */
export function sessionFromUrl(): string | null {
  if (typeof location === 'undefined') return null;
  const s = new URLSearchParams(location.search).get('s');
  return s && /^[a-f0-9]{32,64}$/.test(s) ? s : null;
}
