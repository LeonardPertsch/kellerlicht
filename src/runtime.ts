import { snapStart } from './engine/cues';
import { DISCS, STRIP } from './config/basement';
import { BeatClock } from './engine/clock';
import { LightEngine } from './engine/engine';
import { masterById } from './engine/masterColor';

/** Dauer der Überblendung beim Wechsel eines Looks. */
export const FADE_MS = 150;
import { store } from './state/store';
import { bridge, WledOutput } from './output/wled';

/** Gemeinsame Beat-Clock und Engine für die ganze App. */
export const clock = new BeatClock(store.get().bpm);
export const engine = new LightEngine(STRIP.ledCount, DISCS.centers.length, DISCS.ledsPerDisc);

clock.subscribe(() => store.set({ bpm: clock.bpm }));

/** Live-Ausgabe an die WLED-Geräte (nur in der Desktop-App, nicht im Browser). */
const wledBridge = bridge();
export const wledOutput = wledBridge
  ? new WledOutput(
      (host, rgb) => wledBridge.send(host, rgb),
      () => (store.get().outputOn ? store.get().devices : {}),
    )
  : null;
if (wledOutput) engine.addSink(wledOutput);

export interface FrameConsumer {
  update(frame: Uint8Array): void;
  render(): void;
}

let view: FrameConsumer | null = null;
export function attachView(v: FrameConsumer | null) {
  view = v;
}

/**
 * Master-Helligkeit weich nachführen: Kommt ein neuer Wert (z. B. stufenweise vom iPad-Regler),
 * blendet die Ausgabe in ~0,1 s dorthin über statt zu springen. Blackout bleibt sofort.
 */
let shownMaster = store.get().master;
let masterAt = 0;
function smoothMaster(target: number, ms: number) {
  const dt = masterAt ? Math.min(100, ms - masterAt) : 100;
  masterAt = ms;
  shownMaster += (target - shownMaster) * (1 - Math.exp(-dt / 70));
  if (Math.abs(target - shownMaster) < 0.002) shownMaster = target;
  return shownMaster;
}

/** Auf der Webseite (iPad) reichen 30 Bilder pro Sekunde – schont alte Geräte. */
const MIN_FRAME_MS = import.meta.env.VITE_LITE === '1' ? 1000 / 30 - 2 : 0;
let lastFrame = 0;

/** Ein einziger Render-Loop: Beat-Position → Engine → Vorschau (und später weitere Sinks). */
function loop() {
  const ms = performance.now();
  if (ms - lastFrame < MIN_FRAME_MS) {
    next();
    return;
  }
  lastFrame = ms;
  let s = store.get();
  if (s.cueRun && Number.isNaN(s.cueRun.start)) {
    store.set({ cueRun: { ...s.cueRun, start: snapStart(clock.beatAt(ms)) } });
    s = store.get();
  }
  const frame = engine.render({
    beat: clock.beatAt(ms),
    bpm: clock.bpm,
    time: ms,
    layers: s.layers,
    master: smoothMaster(s.master, ms),
    blackout: s.blackout,
    holdFlash: s.holdFlash,
    holdStrobe: s.holdStrobe,
    masterColor: masterById(s.masterColor),
    discs: s.discs,
    fade: s.fadeFrom ? { layers: s.fadeFrom, discs: s.fadeDiscs ?? undefined, t: (ms - s.fadeAt) / FADE_MS } : undefined,
    cues: s.cueRun,
  });
  if (view) {
    view.update(frame);
    view.render();
  }
  next();
}

/**
 * Nächstes Bild: im Vordergrund im Bildschirmtakt, im Hintergrund (Fenster verdeckt/minimiert, dann
 * pausiert der Browser requestAnimationFrame) per Zeitgeber weiter – die LEDs dürfen nie einfrieren.
 */
let frameToken = 0;
function next() {
  // Jede Anforderung bekommt eine Nummer; eine ältere, die doch noch feuert, wird ignoriert.
  const token = ++frameToken;
  const run = () => {
    if (token === frameToken) loop();
  };
  if (typeof document !== 'undefined' && document.hidden) setTimeout(run, 16);
  else requestAnimationFrame(run);
}
// Beim Verdecken/Aufdecken neu anstoßen: ein angefordertes requestAnimationFrame käme sonst nie.
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => next());
next();
