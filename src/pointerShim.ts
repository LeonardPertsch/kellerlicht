/**
 * Alte iPads (Safari vor iOS 13) kennen keine Pointer-Events – die Tasten (TAP, SYNC, +/−, Halten,
 * Regler) hören aber darauf. Dieser kleine Ersatz übersetzt Touch- und Maus-Ereignisse in
 * „pointerdown/move/up/cancel“. Auf allen neueren Geräten passiert hier nichts.
 */
export function installPointerShim() {
  if (typeof window === 'undefined' || 'PointerEvent' in window) return;

  const fire = (type: string, target: EventTarget | null, x: number, y: number, id: number) => {
    if (!target) return;
    const ev = document.createEvent('Event');
    ev.initEvent(type, true, true);
    Object.assign(ev, { clientX: x, clientY: y, pointerId: id, pointerType: id === 1 ? 'mouse' : 'touch', isPrimary: true, button: 0, buttons: 1 });
    target.dispatchEvent(ev);
  };

  // Safari schickt nach jedem Tippen noch Maus-Ereignisse hinterher – die ignorieren wir kurz.
  let lastTouch = 0;
  const touch = (type: string) => (e: TouchEvent) => {
    lastTouch = Date.now();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      // Touch-Ereignisse gehen immer an das Element, auf dem der Finger aufgesetzt hat – wie ein „Capture“.
      fire(type, t.target, t.clientX, t.clientY, t.identifier + 2);
    }
  };
  document.addEventListener('touchstart', touch('pointerdown'), { passive: true });
  document.addEventListener('touchmove', touch('pointermove'), { passive: true });
  document.addEventListener('touchend', touch('pointerup'), { passive: true });
  document.addEventListener('touchcancel', touch('pointercancel'), { passive: true });

  let mouseDown: EventTarget | null = null;
  document.addEventListener('mousedown', (e) => {
    if (Date.now() - lastTouch < 1000) return;
    mouseDown = e.target;
    fire('pointerdown', e.target, e.clientX, e.clientY, 1);
  });
  document.addEventListener('mousemove', (e) => mouseDown && fire('pointermove', mouseDown, e.clientX, e.clientY, 1));
  document.addEventListener('mouseup', (e) => {
    if (mouseDown) fire('pointerup', mouseDown, e.clientX, e.clientY, 1);
    mouseDown = null;
  });

  // Capture-Funktionen gibt es dort auch nicht; Touch fängt ohnehin am Startelement.
  const proto = Element.prototype as Element & {
    setPointerCapture?: (id: number) => void;
    releasePointerCapture?: (id: number) => void;
    hasPointerCapture?: (id: number) => boolean;
  };
  const captured = new WeakMap<Element, Set<number>>();
  proto.setPointerCapture = function (this: Element, id: number) {
    const set = captured.get(this) ?? new Set<number>();
    set.add(id);
    captured.set(this, set);
  };
  proto.releasePointerCapture = function (this: Element, id: number) {
    captured.get(this)?.delete(id);
  };
  proto.hasPointerCapture = function (this: Element, id: number) {
    return captured.get(this)?.has(id) ?? false;
  };
  const clear = (e: Event) => {
    const id = (e as Event & { pointerId?: number }).pointerId;
    if (id !== undefined && e.target instanceof Element) captured.get(e.target)?.delete(id);
  };
  document.addEventListener('pointerup', clear);
  document.addEventListener('pointercancel', clear);
}
