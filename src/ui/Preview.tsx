import { useEffect, useRef, useState } from 'react';
import { DISCS, STRIP } from '../config/basement';
import { LED_SCREEN as L } from '../engine/ledLight';
import { attachView } from '../runtime';
import type { BasementView, ViewName } from '../scene/BasementView';
import { LITE } from '../lite';
import { FlatView } from './FlatView';
import { togglePreview3d } from '../state/actions';
import { useStore } from '../state/store';

/** 3D-Code nur in der Desktop-App – in der Website-Variante wird er gar nicht erst mitgebaut. */
// Bewusst direkt auf die Build-Variable geprüft, damit der Bundler den Zweig entfernt.
const loadBasementView = import.meta.env.VITE_LITE === '1' ? null : () => import('../scene/BasementView');

/** 3D-Keller mit Lichterkette. */
function Basement() {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<BasementView | null>(null);
  const blackout = useStore((s) => s.blackout);
  const [viewName, setViewName] = useState<ViewName>('room');

  useEffect(() => {
    // Three.js erst laden, wenn die 3D-Ansicht wirklich gebraucht wird.
    let v: BasementView | null = null;
    let cancelled = false;
    void loadBasementView?.().then(({ BasementView: View }) => {
      if (cancelled) return;
      v = new View(host.current!);
      view.current = v;
      attachView(v);
    });
    return () => {
      cancelled = true;
      attachView(null);
      v?.dispose();
    };
  }, []);

  return (
    <section className="preview">
      <div className="preview-canvas" ref={host} />
      <div className="preview-label">{viewName === 'room' ? 'KELLER · Blick von links unten' : 'DJ-WAND · Pult und Teller'}</div>
      {blackout && <div className="preview-blackout">BLACKOUT</div>}
      <div className="preview-actions">
        <button
          className="btn"
          onClick={() => {
            const next = viewName === 'room' ? 'wall' : 'room';
            view.current?.setView(next);
            setViewName(next);
          }}
        >
          {viewName === 'room' ? 'DJ-WAND' : 'RAUM'}
        </button>
        <button className="btn" onClick={() => view.current?.resetView()}>
          Ansicht zurücksetzen
        </button>
        <button className="btn" onClick={togglePreview3d}>
          3D AUS
        </button>
      </div>
    </section>
  );
}

/** Schlanker LED-Monitor ohne 3D: alle 300 LEDs als eine Leiste. Kaum Grafiklast. */
function StripMonitor() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const glow = useRef<HTMLCanvasElement>(null);
  const rings = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    const g = glow.current!.getContext('2d')!;
    const rc = rings.current!.getContext('2d')!;
    let img: ImageData | null = null;
    attachView({
      update(frame) {
        const n = STRIP.ledCount;
        if (!img || img.width !== n) {
          c.width = glow.current!.width = n;
          img = ctx.createImageData(n, 1);
        }
        for (let i = 0; i < n; i++) {
          img.data[i * 4] = L[frame[i * 3]];
          img.data[i * 4 + 1] = L[frame[i * 3 + 1]];
          img.data[i * 4 + 2] = L[frame[i * 3 + 2]];
          img.data[i * 4 + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        g.drawImage(c, 0, 0);
        drawRings(rc, frame, n);
      },
      render() {},
    });
    return () => attachView(null);
  }, []);

  return (
    <section className="monitor">
      <span className="monitor-label">LED-MONITOR · 3D AUS</span>
      <div className="monitor-bar">
        <canvas ref={canvas} width={300} height={1} />
        <canvas className="monitor-glow" ref={glow} width={300} height={1} />
      </div>
      <canvas className="monitor-rings" ref={rings} width={RING_W} height={RING_H} />
      <button className="btn" onClick={togglePreview3d}>
        3D AN
      </button>
    </section>
  );
}

const RING_W = 120;
const RING_H = 56;

/** Die 4 Teller als kleine LED-Kreise, in einer Reihe wie an der Wand (links → rechts). */
function drawRings(ctx: CanvasRenderingContext2D, frame: Uint8Array, offset: number) {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, RING_W, RING_H);
  const per = DISCS.ledsPerDisc;
  const r = 10;
  DISCS.centers.forEach((_, d) => {
    const cx = 15 + d * 30;
    const cy = RING_H / 2;
    for (let k = 0; k < per; k++) {
      const o = (offset + d * per + k) * 3;
      const a = Math.PI / 2 - (k / per) * Math.PI * 2;
      ctx.fillStyle = `rgb(${L[frame[o]]},${L[frame[o + 1]]},${L[frame[o + 2]]})`;
      ctx.fillRect(cx + Math.cos(a) * r - 1.5, cy - Math.sin(a) * r - 1.5, 3, 3);
    }
  });
}

export function Preview() {
  const on = useStore((s) => s.preview3d);
  if (LITE) return <FlatView />;
  return on ? <Basement /> : <StripMonitor />;
}
