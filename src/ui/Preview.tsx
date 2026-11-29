import { useEffect, useRef } from 'react';
import { attachView } from '../runtime';
import { BasementView } from '../scene/BasementView';
import { togglePreview3d } from '../state/actions';
import { useStore } from '../state/store';

/** 3D-Keller mit Lichterkette. */
function Basement() {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<BasementView | null>(null);
  const blackout = useStore((s) => s.blackout);

  useEffect(() => {
    const v = new BasementView(host.current!);
    view.current = v;
    attachView(v);
    return () => {
      attachView(null);
      v.dispose();
    };
  }, []);

  return (
    <section className="preview">
      <div className="preview-canvas" ref={host} />
      <div className="preview-label">KELLER · Blick von links unten</div>
      {blackout && <div className="preview-blackout">BLACKOUT</div>}
      <div className="preview-actions">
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

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext('2d')!;
    const g = glow.current!.getContext('2d')!;
    let img: ImageData | null = null;
    attachView({
      update(frame) {
        const n = frame.length / 3;
        if (!img || img.width !== n) {
          c.width = glow.current!.width = n;
          img = ctx.createImageData(n, 1);
        }
        for (let i = 0; i < n; i++) {
          img.data[i * 4] = frame[i * 3];
          img.data[i * 4 + 1] = frame[i * 3 + 1];
          img.data[i * 4 + 2] = frame[i * 3 + 2];
          img.data[i * 4 + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        g.drawImage(c, 0, 0);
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
      <button className="btn" onClick={togglePreview3d}>
        3D AN
      </button>
    </section>
  );
}

export function Preview() {
  const on = useStore((s) => s.preview3d);
  return on ? <Basement /> : <StripMonitor />;
}
