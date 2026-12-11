/**
 * Strombegrenzung wie bei WLED: geschätzter Strom = ESP-Grundlast + Summe der LED-Ströme.
 * Eine LED zieht bei vollem Weiß `ledMa` (WS2812B ≈ 55 mA), anteilig zur Summe R+G+B.
 * Liegt die Schätzung über `maxMa`, wird das ganze Bild gleichmäßig gedimmt.
 */
export const ESP_MA = 100;

export function estimateMa(rgb: Uint8Array, ledMa: number): number {
  let sum = 0;
  for (let i = 0; i < rgb.length; i++) sum += rgb[i];
  return ESP_MA + (sum / 765) * ledMa;
}

/** Schreibt das (falls nötig) gedimmte Bild nach `out` und liefert Strom vorher/nachher. */
export function limitCurrent(rgb: Uint8Array, maxMa: number, ledMa: number, out: Uint8Array) {
  const before = estimateMa(rgb, ledMa);
  const scale = before <= maxMa ? 1 : Math.max(0, (maxMa - ESP_MA) / (before - ESP_MA));
  if (scale >= 1) out.set(rgb);
  else for (let i = 0; i < rgb.length; i++) out[i] = Math.floor(rgb[i] * scale);
  return { before, after: scale >= 1 ? before : ESP_MA + (before - ESP_MA) * scale, scale };
}
