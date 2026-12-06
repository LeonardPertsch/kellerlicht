/**
 * Abnehmer für das fertige LED-Bild. Die 3D-Vorschau liest engine.frame direkt; weitere
 * Ausgänge (später der ESP32) melden sich über engine.addSink() an.
 *
 * frame: 3 Bytes pro LED (R, G, B), Werte 0..255, Master und Blackout sind bereits eingerechnet.
 * Reihenfolge: erst die 300 Strip-LEDs (LED 0 zuerst), danach die 4 Teller mit je 12 LEDs
 * (oben links, oben rechts, unten links, unten rechts; im Ring ab 12 Uhr im Uhrzeigersinn). Das Array wird jeden Frame wiederverwendet – wer es asynchron
 * verschickt, muss es vorher kopieren.
 *
 * Idee für den ESP32 (noch nicht umgesetzt): eine Klasse `Esp32Sink implements LedSink`, die per
 * UDP (z. B. DDP- oder WLED-Protokoll) oder seriell sendet und sich selbst auf ~40–60 fps drosselt.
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
