import { useEffect, useRef } from 'react';
import { DISCS, STRIP } from '../config/basement';
import { LED_SCREEN as L } from '../engine/ledLight';
import { attachView } from '../runtime';
import { useStore } from '../state/store';

/**
 * 2D-Ansicht ohne 3D: oben die Lichterkette als Band (300 LEDs), darunter die 4 Teller wie an der
 * DJ-Wand – Schale mit Spiegelschein und LED-Ring. Eine zweite, per CSS weichgezeichnete Kopie
 * der Zeichnung liefert den Glow.
 */
export function FlatView() {
  const host = useRef<HTMLDivElement>(null);
  const sharp = useRef<HTMLCanvasElement>(null);
  const glow = useRef<HTMLCanvasElement>(null);
  const blackout = useStore((s) => s.blackout);

  useEffect(() => {
    const el = host.current!;
    const a = sharp.current!;
    const b = glow.current!;
    const ctx = a.getContext('2d')!;
    const gctx = b.getContext('2d')!;
    let w = 0;
    let h = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = el.clientWidth;
      h = el.clientHeight;
      for (const c of [a, b]) {
        c.width = Math.max(1, Math.round(w * dpr));
        c.height = Math.max(1, Math.round(h * dpr));
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    // Alte Safaris (vor iOS 13.4) haben keinen ResizeObserver – dann auf Fenster-Ereignisse hören.
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(el);
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);
    resize();
    // Weichzeichner kostet auf alten iPads viel – dort ohne Glow (Safari ohne aspect-ratio = vor iOS 15).
    const glowOn = typeof CSS !== 'undefined' && CSS.supports?.('aspect-ratio', '1');
    if (!glowOn) b.style.display = 'none';

    attachView({
      update(frame) {
        draw(ctx, frame, w, h);
        if (!glowOn) return;
        gctx.clearRect(0, 0, b.width, b.height);
        gctx.drawImage(a, 0, 0);
      },
      render() {},
    });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      attachView(null);
    };
  }, []);

  return (
    <section className="preview flat" ref={host}>
      <canvas ref={glow} className="flat-glow" />
      <canvas ref={sharp} className="flat-sharp" />
      <div className="preview-label">LICHTERKETTE · 300 LEDs</div>
      <div className="flat-label-discs">TELLER · DJ-WAND</div>
      {blackout && <div className="preview-blackout">BLACKOUT</div>}
    </section>
  );
}

function draw(ctx: CanvasRenderingContext2D, frame: Uint8Array, w: number, h: number) {
  ctx.fillStyle = '#050506';
  ctx.fillRect(0, 0, w, h);
  const n = STRIP.ledCount;

  // Kette: ein Band über die volle Breite.
  const x0 = w * 0.04;
  const x1 = w * 0.96;
  const y = h * 0.2;
  const th = Math.max(6, Math.min(16, h * 0.045));
  const step = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = `rgb(${L[frame[i * 3]]},${L[frame[i * 3 + 1]]},${L[frame[i * 3 + 2]]})`;
    ctx.fillRect(x0 + i * step, y - th / 2, step + 0.6, th);
  }

  // Teller: 2 × 2 wie an der Wand, in LED-Reihenfolge oben links, oben rechts, unten links, unten rechts.
  const per = DISCS.ledsPerDisc;
  // Größe so, dass beide Teller-Reihen immer unter die Kette passen (0,34 h … 0,94 h).
  const R = Math.max(14, Math.min(h * 0.14, w * 0.11));
  const cy0 = h * 0.34 + R;
  const gapY = R * 2.3;
  const gapX = Math.max(R * 2.6, Math.min(w * 0.34, R * 4.2));
  const ringR = R * (DISCS.ringDiameter / DISCS.diameter) * 1.25;
  const dot = Math.max(2, R * 0.075);
  for (let d = 0; d < DISCS.centers.length; d++) {
    const cx = w / 2 + (d % 2 === 0 ? -gapX / 2 : gapX / 2);
    const cy = cy0 + (d < 2 ? 0 : gapY);
    let r = 0;
    let g = 0;
    let b = 0;
    const o0 = (n + d * per) * 3;
    for (let k = 0; k < per; k++) {
      r += L[frame[o0 + k * 3]];
      g += L[frame[o0 + k * 3 + 1]];
      b += L[frame[o0 + k * 3 + 2]];
    }
    r /= per;
    g /= per;
    b /= per;
    // Schale mit Spiegelschein des Rings.
    const grad = ctx.createRadialGradient(cx, cy, ringR * 0.5, cx, cy, R);
    grad.addColorStop(0, `rgba(${r},${g},${b},0.55)`);
    grad.addColorStop(0.35, `rgba(${r},${g},${b},0.28)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0.04)`);
    ctx.fillStyle = '#121216';
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#3a3a44';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // LED-Ring: LED 0 oben, im Uhrzeigersinn.
    for (let k = 0; k < per; k++) {
      const ang = -Math.PI / 2 + (k / per) * Math.PI * 2;
      const o = o0 + k * 3;
      ctx.fillStyle = `rgb(${L[frame[o]]},${L[frame[o + 1]]},${L[frame[o + 2]]})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * ringR, cy + Math.sin(ang) * ringR, dot, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
