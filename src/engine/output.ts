/**
 * Abnehmer für das fertige LED-Bild. Die 3D-Vorschau liest engine.frame direkt; weitere
 * Ausgänge (später der ESP32) melden sich über engine.addSink() an.
 *
 * frame: 3 Bytes pro LED (R, G, B), Werte 0..255, Master und Blackout sind bereits eingerechnet.
 * Reihenfolge: erst die 300 Strip-LEDs (LED 0 zuerst), danach die 4 Teller mit je 12 LEDs
 * (oben links, oben rechts, unten links, unten rechts; im Ring ab 12 Uhr im Uhrzeigersinn). Das Array wird jeden Frame wiederverwendet – wer es asynchron
 * verschickt, muss es vorher kopieren.
 *
 * Geplant sind zwei ESP32: einer für die Kette, einer für die Teller (siehe OUTPUTS in
 * src/config/basement.ts). Jeder bekommt nur seinen Abschnitt – `slice()` unten schneidet ihn aus,
 * ohne zu kopieren. Idee (noch nicht umgesetzt): `Esp32Sink implements LedSink` je Ausgang, sendet
 * per UDP (z. B. DDP- oder WLED-Protokoll) und drosselt sich selbst auf ~40–60 fps.
 */
export interface LedFrameInfo {
  beat: number;
  bpm: number;
  /** Zeitstempel in ms (performance.now) */
  time: number;
}

export interface LedSink {
  readonly name: string;
  push(frame: Uint8Array, info: LedFrameInfo): void;
}

/** Abschnitt eines Ausgangs aus dem Gesamtbild (Ansicht auf dieselben Bytes, keine Kopie). */
export function slice(frame: Uint8Array, output: { from: number; count: number }): Uint8Array {
  return frame.subarray(output.from * 3, (output.from + output.count) * 3);
}
