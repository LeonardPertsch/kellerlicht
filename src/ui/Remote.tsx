import QRCode from 'qrcode';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { LITE } from '../lite';
import { forgetSession, type ClientStatus, type RemoteClient } from '../remote/client';
import { newSession } from '../remote/protocol';
import { remoteHost } from '../remote/host';
import { store, useStore } from '../state/store';

const pageWithSlash = (u: string) => (u.endsWith('/') ? u : `${u}/`);

/** Startet/stoppt die Brücke der Desktop-App passend zu den Einstellungen. */
export function useRemoteHost() {
  const remote = useStore((s) => s.remote);
  useEffect(() => {
    if (LITE) return;
    if (remote.on && remote.url && remote.session) remoteHost.start(pageWithSlash(remote.url), remote.session);
    else remoteHost.stop();
  }, [remote.on, remote.url, remote.session]);
}

function useHostStatus() {
  return useSyncExternalStore(
    (fn) => remoteHost.subscribe(fn),
    () => remoteHost.status,
  );
}

/** Punkt in der Top-Leiste: grün = mit dem NAS verbunden, Handys können steuern. */
export function RemoteDot() {
  const on = useStore((s) => s.remote.on);
  const st = useHostStatus();
  return <i className={`dev-dot ${on && st.online ? 'live' : on ? 'idle' : ''}`} />;
}

export function RemoteDialog({ onClose }: { onClose(): void }) {
  const remote = useStore((s) => s.remote);
  const st = useHostStatus();
  const [qr, setQr] = useState('');
  const [url, setUrl] = useState(remote.url);
  const link = remote.url && remote.session ? `${pageWithSlash(remote.url)}?s=${remote.session}` : '';

  const set = (p: Partial<typeof remote>) => store.set((s) => ({ remote: { ...s.remote, ...p } }));

  useEffect(() => {
    if (!remote.session) set({ session: newSession() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!link) return setQr('');
    void QRCode.toDataURL(link, { margin: 1, width: 360, color: { dark: '#000000', light: '#ffffff' } }).then(setQr);
  }, [link]);

  const ago = st.lastCmd ? Math.round((Date.now() - st.lastCmd) / 1000) : null;

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="devices remote-dialog">
        <div className="devices-head">
          <h2>FERNBEDIENUNG · HANDY</h2>
          <button className={`btn ${remote.on ? 'on' : ''}`} onClick={() => set({ on: !remote.on })}>
            {remote.on ? 'AN' : 'AUS'}
          </button>
          <button className="btn" onClick={onClose}>
            FERTIG
          </button>
        </div>
        <div className="remote-body">
          <div className="remote-qr">{qr && remote.on ? <img src={qr} alt="QR-Code zur Fernbedienung" /> : <span>Fernbedienung ist aus</span>}</div>
          <div className="remote-info">
            <p className="remote-status">
              <i className={`dev-dot ${remote.on && st.online ? 'live' : remote.on ? 'idle' : ''}`} />
              {!remote.on
                ? 'Aus – Handys können nicht steuern.'
                : st.online
                  ? 'Mit der Webseite verbunden. QR-Code mit dem Handy scannen.'
                  : st.error
                    ? `Keine Verbindung: ${st.error}`
                    : 'Verbinde …'}
            </p>
            {ago !== null && <p className="role-msg">Letzter Befehl vom Handy vor {ago} s</p>}
            {link && <p className="remote-link">{link}</p>}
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
            <button
              className="btn"
              onClick={() => set({ session: newSession() })}
              title="Alter QR-Code funktioniert danach nicht mehr"
            >
              NEUER CODE (alte Handys sperren)
            </button>
            <p className="role-msg">
              Wer den QR-Code hat, kann die Lichter steuern, solange diese App läuft und die Fernbedienung an ist.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Statuszeile auf dem Handy, wenn die Webseite als Fernbedienung geöffnet ist. */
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
          : 'Laptop nicht verbunden – läuft Kellerlicht und ist die Fernbedienung an?'}
      <button className="remote-bar-off" onClick={() => confirm('Fernbedienung auf diesem Gerät beenden?') && forgetSession()}>
        TRENNEN
      </button>
    </div>
  );
}
