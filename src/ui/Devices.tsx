import { useEffect, useState, useSyncExternalStore } from 'react';
import { OUTPUTS } from '../config/basement';
import { bridge, type Device, type Role, type WledInfo } from '../output/wled';
import { wledOutput } from '../runtime';
import { store, useStore } from '../state/store';
import { RepeatButton } from './controls';
import { MAX_DISC_LEDS, totalLeds } from '../output/discmap';

const ROLE_TEXT: Record<Role, { title: string; leds: string; wledName: string }> = {
  strip: { title: 'LICHTERKETTE', leds: '300 LEDs', wledName: 'Kellerlicht Kette' },
  discs: { title: 'TELLER', leds: '4 Ringe', wledName: 'Kellerlicht Teller' },
};

const setDevice = (role: Role, dev: Device | null) => store.set((s) => ({ devices: { ...s.devices, [role]: dev } }));

function useStats(role: Role) {
  useSyncExternalStore(
    (fn) => wledOutput?.subscribe(fn) ?? (() => {}),
    () => {
      const st = wledOutput?.getStats(role);
      return st ? `${st.sentMa}|${st.fps}|${st.limited}` : '';
    },
  );
  return wledOutput?.getStats(role);
}

/** Statuspunkt für die Top-Leiste: grün = mindestens ein Gerät bekommt Daten. */
export function DeviceStatus() {
  const devices = useStore((s) => s.devices);
  const outputOn = useStore((s) => s.outputOn);
  const strip = useStats('strip');
  const discs = useStats('discs');
  const any = !!(devices.strip || devices.discs);
  const live = outputOn && ((strip?.fps ?? 0) > 0 || (discs?.fps ?? 0) > 0);
  return <i className={`dev-dot ${live ? 'live' : any ? 'idle' : ''}`} />;
}

function RoleCard({ role }: { role: Role }) {
  const dev = useStore((s) => s.devices[role]);
  const otherDev = useStore((s) => s.devices[role === 'strip' ? 'discs' : 'strip']);
  const stats = useStats(role);
  const [msg, setMsg] = useState('');
  /** LED-Zahl, die auf dem ESP eingestellt ist (null = unbekannt/nicht erreichbar). */
  const [espLeds, setEspLeds] = useState<number | null>(null);
  const host = dev?.host;
  useEffect(() => {
    const b = bridge();
    setEspLeds(null);
    if (!b || !host) return;
    let alive = true;
    b.info(host)
      .then((i) => alive && !i.error && setEspLeds(i.ledCount ?? null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [host, msg]);
  const sameHost = !!dev && otherDev?.host === dev.host;
  const out = OUTPUTS.find((o) => o.id === role)!;
  const text = ROLE_TEXT[role];
  const discLeds = useStore((s) => s.discLeds);
  const expected = role === 'discs' ? totalLeds(discLeds) : out.count;
  const step = (d: number) => dev && setDevice(role, { ...dev, maxMa: Math.min(20000, Math.max(250, dev.maxMa + d)) });

  const save = async () => {
    const b = bridge();
    if (!b || !dev) return;
    setMsg('Schreibe auf den ESP …');
    try {
      await b.configure(dev.host, { name: text.wledName, ledCount: expected, maxMa: dev.maxMa, ledMa: dev.ledMa });
      setDevice(role, { ...dev, name: text.wledName });
      setMsg(`Gespeichert – ${expected} LEDs auf dem ESP.`);
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      setMsg(/übernommen/.test(m) ? m.replace(/^.*?: /, '') : 'Nicht erreichbar. IP und WLAN prüfen.');
    }
  };

  return (
    <div className={`role-card ${dev ? 'set' : ''}`}>
      <div className="role-head">
        <b>{text.title}</b>
        <small>{role === 'discs' ? `${expected} LEDs · ${discLeds.join(' + ')}` : text.leds}</small>
      </div>
      {dev ? (
        <>
          <div className="role-dev">
            <span>{dev.name}</span>
            <small>{dev.host}</small>
          </div>
          <div className="role-live">
            {stats && stats.fps > 0 ? (
              <>
                <span className={stats.limited ? 'warn' : ''}>
                  {Math.round(stats.sentMa)} mA{stats.limited ? ' · gedrosselt' : ''}
                </span>
                <small>{stats.fps} Bilder/s</small>
              </>
            ) : (
              <small>sendet nicht</small>
            )}
          </div>
          {sameHost && (
            <p className="role-warn">
              Derselbe ESP ist auch als {role === 'strip' ? 'Teller' : 'Kette'} eingetragen – ein ESP kann nur eins.
              {role === 'discs' ? ' Die Kette hat Vorrang, die Teller werden nicht gesendet.' : ''} Bei einer Rolle TRENNEN.
            </p>
          )}
          {!sameHost && espLeds !== null && espLeds !== expected && (
            <p className="role-warn">
              Auf dem ESP sind {espLeds} LEDs eingestellt, hier {expected} – nur {Math.min(espLeds, expected)} leuchten.
              AUF ESP SPEICHERN stellt {expected} ein.
            </p>
          )}
          {stats?.limited && (
            <p className="role-warn">Stromlimit bremst: an dein Netzteil anpassen (5 V · 4 A → 4000 mA).</p>
          )}
          <div className="ma">
            <span className="ma-label">STROM MAX.</span>
            <RepeatButton className="btn square" onStep={() => step(-250)}>
              −
            </RepeatButton>
            <span className="ma-value">{dev.maxMa} mA</span>
            <RepeatButton className="btn square" onStep={() => step(250)}>
              +
            </RepeatButton>
          </div>
          {role === 'discs' && <DiscSetup />}
          <div className="role-actions">
            <button className="btn" onClick={save}>
              AUF ESP SPEICHERN
            </button>
            <button className="btn" onClick={() => setDevice(role, null)}>
              TRENNEN
            </button>
          </div>
          {msg && <p className="role-msg">{msg}</p>}
        </>
      ) : (
        <p className="role-empty">Nicht zugeordnet – unten ein gefundenes Gerät wählen.</p>
      )}
    </div>
  );
}

/**
 * Teller einrichten: echte LED-Zahl je Ring und ein Test zum Nachzählen (ein Ring ganz an oder eine
 * einzelne LED). Leuchtet beim Test „Ring 4“ noch etwas von Ring 3, hat Ring 3 mehr LEDs als eingestellt.
 */
function DiscSetup() {
  const discLeds = useStore((s) => s.discLeds);
  const test = useStore((s) => s.discTest);
  const total = totalLeds(discLeds);
  const setTest = (discTest: typeof test) => store.set({ discTest });
  const setCount = (d: number, delta: number) =>
    store.set((s) => ({ discLeds: s.discLeds.map((n, i) => (i === d ? Math.min(MAX_DISC_LEDS, Math.max(1, n + delta)) : n)) }));
  const ledIdx = test?.kind === 'led' ? test.index : 0;
  // Test beenden, wenn das Fenster zugeht.
  useEffect(() => () => store.set({ discTest: null }), []);
  return (
    <div className="disc-setup">
      <span className="ma-label">LEDS JE TELLER (LINKS → RECHTS)</span>
      <div className="disc-counts">
        {discLeds.map((n, d) => (
          <div key={d} className="disc-count">
            <button className="btn" onClick={() => setCount(d, -1)}>
              −
            </button>
            <span>
              <small>{d + 1}</small>
              {n}
            </span>
            <button className="btn" onClick={() => setCount(d, 1)}>
              +
            </button>
          </div>
        ))}
      </div>
      <span className="ma-label">TEST · RING EINZELN</span>
      <div className="disc-tests">
        {discLeds.map((_, d) => (
          <button
            key={d}
            className={`btn ${test?.kind === 'ring' && test.disc === d ? 'on' : ''}`}
            onClick={() => setTest(test?.kind === 'ring' && test.disc === d ? null : { kind: 'ring', disc: d })}
          >
            RING {d + 1}
          </button>
        ))}
      </div>
      <span className="ma-label">TEST · LED ZÄHLEN (ÜBER ALLE RINGE)</span>
      <div className="disc-tests">
        <RepeatButton className="btn" onStep={() => setTest({ kind: 'led', index: Math.max(0, ledIdx - 1) })}>
          ◀
        </RepeatButton>
        <button className={`btn ${test?.kind === 'led' ? 'on' : ''}`} onClick={() => setTest(test?.kind === 'led' ? null : { kind: 'led', index: ledIdx })}>
          LED {ledIdx + 1} / {total}
        </button>
        <RepeatButton className="btn" onStep={() => setTest({ kind: 'led', index: Math.min(total - 1, ledIdx + 1) })}>
          ▶
        </RepeatButton>
        <button className="btn" onClick={() => setTest(null)} disabled={!test}>
          TEST AUS
        </button>
      </div>
      {test && <p className="role-msg">Test läuft – die Show ist für die Teller angehalten. Nach dem Ändern der Zahlen AUF ESP SPEICHERN.</p>}
    </div>
  );
}

export function DevicesDialog({ onClose }: { onClose(): void }) {
  const b = bridge();
  const outputOn = useStore((s) => s.outputOn);
  const [found, setFound] = useState<WledInfo[]>([]);
  const [busy, setBusy] = useState(false);
  const [ip, setIp] = useState('');
  const [msg, setMsg] = useState('');

  const search = async () => {
    if (!b) return;
    setBusy(true);
    setMsg('');
    const list = await b.discover().catch(() => []);
    setFound(list);
    setBusy(false);
    if (list.length === 0) setMsg('Kein WLED-Gerät gefunden. Gleiches WLAN? Sonst IP unten eintragen.');
  };

  const addIp = async () => {
    if (!b || !ip.trim()) return;
    setMsg('Verbinde …');
    try {
      const info = await b.info(ip.trim());
      setFound((f) => [info, ...f.filter((x) => x.host !== info.host)]);
      setMsg('');
      setIp('');
    } catch {
      setMsg(`Unter ${ip.trim()} antwortet kein WLED.`);
    }
  };

  useEffect(() => {
    if (b) void search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const assign = (role: Role, info: WledInfo) => {
    const prev = store.get().devices[role];
    // Ein ESP = eine Rolle: war er schon die andere, wird er dort entfernt.
    const other: Role = role === 'strip' ? 'discs' : 'strip';
    if (store.get().devices[other]?.host === info.host) setDevice(other, null);
    setDevice(role, {
      host: info.host,
      name: info.name,
      maxMa: prev?.maxMa ?? (info.maxMa && info.maxMa > 0 ? info.maxMa : role === 'strip' ? 3000 : 1000),
      ledMa: info.ledMa ?? 55,
    });
  };

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="devices">
        <div className="devices-head">
          <h2>GERÄTE · WLED</h2>
          <button className={`btn ${outputOn ? 'on' : ''}`} onClick={() => store.set((s) => ({ outputOn: !s.outputOn }))}>
            {outputOn ? 'SENDEN AN' : 'SENDEN AUS'}
          </button>
          <button className="btn" onClick={onClose}>
            FERTIG
          </button>
        </div>

        {!b ? (
          <p className="role-empty">Geräte lassen sich nur in der Desktop-App verbinden, nicht im Browser.</p>
        ) : (
          <>
            <div className="roles">
              <RoleCard role="strip" />
              <RoleCard role="discs" />
            </div>

            <div className="found-head">
              <b>GEFUNDEN IM WLAN</b>
              <button className="btn" onClick={search} disabled={busy}>
                {busy ? 'SUCHE …' : 'SUCHEN'}
              </button>
              <input
                className="ip-input"
                value={ip}
                placeholder="IP-Adresse, z. B. 192.168.1.40"
                onChange={(e) => setIp(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addIp()}
              />
              <button className="btn" onClick={addIp}>
                HINZUFÜGEN
              </button>
            </div>
            {msg && <p className="role-msg">{msg}</p>}
            <div className="found-list">
              {found.map((f) => (
                <div key={f.host} className="found">
                  <span className="found-name">
                    <b>{f.name}</b>
                    <small>
                      {f.host}
                      {f.version ? ` · WLED ${f.version}` : ''}
                      {f.ledCount ? ` · ${f.ledCount} LEDs` : ''}
                      {f.error ? ' · antwortet nicht' : ''}
                    </small>
                  </span>
                  <button className="btn" onClick={() => assign('strip', f)}>
                    ALS KETTE
                  </button>
                  <button className="btn" onClick={() => assign('discs', f)}>
                    ALS TELLER
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
