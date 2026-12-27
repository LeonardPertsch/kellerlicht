import { useEffect, useRef, useState } from 'react';
import { BPM_MAX, BPM_MIN } from '../engine/clock';
import { clock } from '../runtime';
import { flashDisc, setMaster, toggleBlackout } from '../state/actions';
import { useStore } from '../state/store';
import { RepeatButton, Slider } from './controls';
import { DevicesDialog, DeviceStatus } from './Devices';
import { RemoteDialog, RemoteDot } from './Remote';
import { LITE } from '../lite';

function BeatDots() {
  const dots = useRef<(HTMLSpanElement | null)[]>([]);
  useEffect(() => {
    let raf = 0;
    let last = -1;
    const tick = () => {
      const beat = clock.beatAt();
      const idx = ((Math.floor(beat) % 4) + 4) % 4;
      const fresh = beat - Math.floor(beat) < 0.18;
      const key = idx * 2 + (fresh ? 1 : 0);
      if (key !== last) {
        last = key;
        dots.current.forEach((d, i) => {
          if (!d) return;
          d.classList.toggle('on', i === idx);
          d.classList.toggle('hit', i === idx && fresh);
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="beat-dots" aria-label="Beat">
      {[0, 1, 2, 3].map((i) => (
        <span key={i} ref={(el) => void (dots.current[i] = el)} className={i === 0 ? 'one' : ''}>
          {i + 1}
        </span>
      ))}
    </div>
  );
}

function NumPad({ onClose }: { onClose(): void }) {
  const [text, setText] = useState('');
  const value = parseFloat(text.replace(',', '.'));
  const valid = !Number.isNaN(value) && value >= BPM_MIN && value <= BPM_MAX;
  const press = (k: string) => {
    if (k === '⌫') setText((t) => t.slice(0, -1));
    else if (k === '.') setText((t) => (t.includes('.') ? t : `${t || '0'}.`));
    else setText((t) => (t.length >= 5 ? t : t + k));
  };
  const ok = () => {
    if (!valid) return;
    clock.setBpm(value);
    onClose();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === '.' || e.key === ',') press('.');
      else if (e.key === 'Backspace') press('⌫');
      else if (e.key === 'Enter') ok();
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="numpad">
        <div className={`numpad-display ${text && !valid ? 'invalid' : ''}`}>
          <span>{text || <em>{clock.bpm.toFixed(1)}</em>}</span>
          <small>BPM ({BPM_MIN}–{BPM_MAX})</small>
        </div>
        <div className="numpad-keys">
          {['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', '⌫'].map((k) => (
            <button key={k} onClick={() => press(k)}>
              {k === "." ? "," : k}
            </button>
          ))}
        </div>
        <div className="numpad-actions">
          <button onClick={onClose}>Abbrechen</button>
          <button className="accent" disabled={!valid} onClick={ok}>
            Übernehmen
          </button>
        </div>
      </div>
    </div>
  );
}

export function TopBar() {
  const bpm = useStore((s) => s.bpm);
  const master = useStore((s) => s.master);
  const blackout = useStore((s) => s.blackout);
  const [pad, setPad] = useState(false);
  const [devices, setDevices] = useState(false);
  const [remote, setRemote] = useState(false);
  const [tapFlash, setTapFlash] = useState(false);

  // Taste T = Teller-Flash (nicht beim Tippen in ein Feld oder bei offenem Ziffernblock).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (pad || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      if (e.key === 't' || e.key === 'T') flashDisc();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pad]);

  return (
    <header className="topbar">
      <RepeatButton className="btn square" onStep={() => clock.nudge(-1)} title="BPM −1">
        −
      </RepeatButton>
      <button className="bpm-readout" onClick={() => setPad(true)}>
        <span>{bpm.toFixed(1)}</span>
        <small>BPM</small>
      </button>
      <RepeatButton className="btn square" onStep={() => clock.nudge(1)} title="BPM +1">
        +
      </RepeatButton>
      <button
        className={`btn wide ${tapFlash ? 'flash' : ''}`}
        onPointerDown={() => {
          clock.tap();
          setTapFlash(true);
          setTimeout(() => setTapFlash(false), 90);
        }}
      >
        TAP
      </button>
      <button className="btn wide" onPointerDown={() => clock.sync()}>
        SYNC
      </button>
      <BeatDots />

      <div className="master">
        <small>MASTER</small>
        <Slider value={master} onChange={setMaster} format={(v) => `${Math.round(v * 100)}%`} />
      </div>

      {LITE ? (
        <div className="lite-note" title="Die echten LEDs steuert die Desktop-App">
          ONLINE-VORSCHAU
          <small>Lichter steuert die App</small>
        </div>
      ) : (
        <>
          <button className="btn devices-btn" onClick={() => setRemote(true)}>
            <RemoteDot />
            HANDY
          </button>
          <button className="btn devices-btn" onClick={() => setDevices(true)}>
            <DeviceStatus />
            GERÄTE
          </button>
        </>
      )}

      <button className="btn disc-flash" onPointerDown={flashDisc} title="Nächster Teller blitzt auf und blendet über einen Takt aus (Taste T)">
        TELLER-FLASH
      </button>

      <button className={`blackout ${blackout ? 'on' : ''}`} onClick={toggleBlackout}>
        BLACKOUT
      </button>

      {pad && <NumPad onClose={() => setPad(false)} />}
      {devices && <DevicesDialog onClose={() => setDevices(false)} />}
      {remote && <RemoteDialog onClose={() => setRemote(false)} />}
    </header>
  );
}
