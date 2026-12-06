import { DISCS, STRIP } from './config/basement';
import { BeatClock } from './engine/clock';
import { LightEngine } from './engine/engine';
import { masterById } from './engine/masterColor';

/** Dauer der Überblendung beim Wechsel eines Looks. */
export const FADE_MS = 150;
import { store } from './state/store';

/** Gemeinsame Beat-Clock und Engine für die ganze App. */
export const clock = new BeatClock(store.get().bpm);
export const engine = new LightEngine(STRIP.ledCount, DISCS.centers.length, DISCS.ledsPerDisc);

clock.subscribe(() => store.set({ bpm: clock.bpm }));

export interface FrameConsumer {
  update(frame: Uint8Array): void;
  render(): void;
}

let view: FrameConsumer | null = null;
export function attachView(v: FrameConsumer | null) {
  view = v;
}

/** Ein einziger Render-Loop: Beat-Position → Engine → Vorschau (und später weitere Sinks). */
function loop() {
  const ms = performance.now();
  const s = store.get();
  const frame = engine.render({
    beat: clock.beatAt(ms),
    bpm: clock.bpm,
    time: ms,
    layers: s.layers,
    master: s.master,
    blackout: s.blackout,
    holdFlash: s.holdFlash,
    holdStrobe: s.holdStrobe,
    masterColor: masterById(s.masterColor),
    discs: s.discs,
    fade: s.fadeFrom ? { layers: s.fadeFrom, discs: s.fadeDiscs ?? undefined, t: (ms - s.fadeAt) / FADE_MS } : undefined,
  });
  if (view) {
    view.update(frame);
    view.render();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
