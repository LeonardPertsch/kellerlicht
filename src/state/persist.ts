/**
 * Speichert den App-Zustand. In Electron als JSON-Datei im Benutzerordner der App
 * (über preload.cjs), im reinen Browser als Fallback in localStorage.
 */
declare global {
  interface Window {
    klsStorage?: { load(): string | null; save(json: string): boolean };
  }
}

const KEY = 'keller-light-studio.v1';

export function loadRaw(): unknown {
  try {
    const json = window.klsStorage ? window.klsStorage.load() : localStorage.getItem(KEY);
    return json ? JSON.parse(json) : null;
  } catch {
    return null;
  }
}

export function saveRaw(data: unknown) {
  const json = JSON.stringify(data);
  try {
    if (window.klsStorage) window.klsStorage.save(json);
    else localStorage.setItem(KEY, json);
  } catch (err) {
    console.error('Speichern fehlgeschlagen', err);
  }
}
