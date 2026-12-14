import { useEffect, useState, useSyncExternalStore } from 'react';
import { LITE } from '../lite';
import type { ClientStatus, RemoteClient } from '../remote/client';
import { remoteHost } from '../remote/host';
import { store, useStore } from '../state/store';

const pageWithSlash = (u: string) => (u.endsWith('/') ? u : `${u}/`);

/** Startet/stoppt die Brücke der Desktop-App passend zu den Einstellungen. */
export function useRemoteHost() {
  const remote = useStore((s) => s.remote);
  useEffect(() => {
    if (LITE) return;
    if (remote.on && remote.url) remoteHost.start(pageWithSlash(remote.url));
    else remoteHost.stop();
  }, [remote.on, remote.url]);
}

function useHostStatus() {
  return useSyncExternalStore(
    (fn) => remoteHost.subscribe(fn),
    () => remoteHost.status,
  );
}

/** Punkt in der Top-Leiste: grün = mit der Webseite verbunden, iPad/Handy können steuern. */
export function RemoteDot() {
  const on = useStore((s) => s.remote.on);
  const st = useHostStatus();
  return <i className={`dev-dot ${on && st.online ? 'live' : on ? 'idle' : ''}`} />;
}

export function RemoteDialog({ onClose }: { onClose(): void }) {
  const remote = useStore((s) => s.remote);
  const st = useHostStatus();
  const [url, setUrl] = useState(remote.url);
  const set = (p: Partial<typeof remote>) => store.set((s) => ({ remote: { ...s.remote, ...p } }));
  const ago = st.lastCmd ? Math.round((Date.now() - st.lastCmd) / 1000) : null;

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="devices remote-dialog">
        <div className="devices-head">
          <h2>FERNBEDIENUNG · IPAD / HANDY</h2>
          <button className={`btn ${remote.on ? 'on' : ''}`} onClick={() => set({ on: !remote.on })}>
            {remote.on ? 'AN' : 'AUS'}
          </button>
          <button className="btn" onClick={onClose}>
            FERTIG
          </button>
        </div>
        <div className="remote-info">
          <p className="remote-status">
            <i className={`dev-dot ${remote.on && st.online ? 'live' : remote.on ? 'idle' : ''}`} />
            {!remote.on
              ? 'Aus – die Webseite kann nicht steuern.'
              : st.online
                ? 'Verbunden. Auf dem iPad einfach die Kellerlicht-Webseite öffnen.'
                : st.error
                  ? `Keine Verbindung: ${st.error}`
                  : 'Verbinde …'}
          </p>
          {remote.url && <p className="remote-url">{pageWithSlash(remote.url)}</p>}
          {ago !== null && <p className="role-msg">Letzter Befehl von der Webseite vor {ago} s</p>}
          <label className="remote-field">
            <span>ADRESSE DER KELLERLICHT-WEBSEITE</span>
            <input
              value={url}
              placeholder="https://…/kellerlicht/"
              onChange={(e) => setUrl(e.target.value)}
              onBlur={() => set({ url: url.trim() })}
              onKeyDown={(e) => e.key === 'Enter' && set({ url: url.trim() })}
            />
          </label>
          <p className="role-msg">
            Wer die Seite öffnet, kann die Lichter steuern, solange diese App läuft und die Fernbedienung an ist.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Statuszeile auf iPad/Handy. */
export function RemoteBar({ client }: { client: RemoteClient }) {
  const st = useSyncExternalStore<ClientStatus>(
    (fn) => client.subscribe(fn),
    () => client.status,
  );
  const ok = st.online && st.appOnline;
  return (
    <div className={`remote-bar ${ok ? 'ok' : 'off'}`}>
      <i className={`dev-dot ${ok ? 'live' : 'idle'}`} />
      {ok
        ? 'FERNBEDIENUNG · Laptop verbunden'
        : !st.online
          ? `Keine Verbindung zum Server${st.error ? `: ${st.error}` : ''}`
          : 'Laptop nicht verbunden – Vorschau. Läuft Kellerlicht und ist die Fernbedienung an?'}
    </div>
  );
}
