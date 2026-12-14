/**
 * Wie hell ein LED-Wert wirklich aussieht. Der Strip bekommt Werte 0..255 als Anteil am vollen
 * Strom (PWM) – das ist lineares Licht. Unser Auge empfindet schwaches Licht aber viel heller:
 * 5 % Strom wirken wie gut 25 % Helligkeit. Ein Bildschirm zeigt den Wert 13 dagegen fast schwarz.
 * Die Vorschauen rechnen deshalb über diese Tabellen, damit sie aussehen wie die echte Kette.
 */

/** LED-Wert → lineare Lichtmenge 0..1 (für Three.js, das selbst ins Bildschirm-Format umrechnet). */
export const LED_LINEAR = new Float32Array(256);
/** LED-Wert → Bildschirmwert 0..255 (sRGB), für 2D-Vorschauen (Canvas). */
export const LED_SCREEN = new Uint8Array(256);

for (let i = 0; i < 256; i++) {
  const lin = i / 255;
  LED_LINEAR[i] = lin;
  const s = lin <= 0.0031308 ? lin * 12.92 : 1.055 * Math.pow(lin, 1 / 2.4) - 0.055;
  LED_SCREEN[i] = Math.round(Math.min(1, s) * 255);
}
