import type { DiscSettings } from '../engine/discs';
import type { Layer, Scene } from '../engine/types';
import type { ActiveLook } from '../state/store';

/**
 * Fernbedienung: Die Desktop-App (Host) holt Befehle vom NAS-Relais ab und legt dort ihren Stand ab.
 * Handys (Clients) senden Befehle und spiegeln den Stand. Synchronisiert wird nur, was den Look
 * ausmacht – Ansicht, Auswahl, Geräte usw. bleiben auf jedem Gerät für sich.
 */
export interface LookFields {
  layers: Layer[];
  discs: DiscSettings;
  active: ActiveLook | null;
  dirty: boolean;
  masterColor: string;
  master: number;
  blackout: boolean;
  holdFlash: boolean;
  holdStrobe: boolean;
  own: (Scene | null)[];
}

export const LOOK_KEYS: (keyof LookFields)[] = [
  'layers',
  'discs',
  'active',
  'dirty',
  'masterColor',
  'master',
  'blackout',
  'holdFlash',
  'holdStrobe',
  'own',
];

export interface HostState extends LookFields {
  catalog?: Catalog;
  bpm: number;
  /** Beat-Position zur Uhrzeit `wall` (Date.now()) – zum Mitlaufen der Animationen auf dem Handy. */
  beat: number;
  wall: number;
  /** Nummer des zuletzt ausgeführten Befehls. */
  ack: number;
  /** Laufender Teller-Flash, damit die Vorschau auf dem iPad mitblitzt. */
  discFlash?: import('../engine/discflash').DiscFlash | null;
}

export type RemoteCmd =
  | { t: 'patch'; patch: Partial<LookFields>; fade?: boolean }
  | { t: 'bpm'; bpm: number }
  | { t: 'sync' }
  // Einfache Befehle für die schlichte Fernbedienung (einfach.html, alte iPads):
  | { t: 'preset'; idx: number }
  | { t: 'own'; idx: number }
  | { t: 'pad'; effect: string }
  | { t: 'clear' }
  | { t: 'discflash' }
  | { t: 'disc'; mode: string }
  | { t: 'color'; id: string }
  | { t: 'set'; key: 'blackout' | 'master' | 'holdFlash' | 'holdStrobe'; value: boolean | number }
  | { t: 'nudge'; delta: number }
  // Einzelnen Effekt bearbeiten (einfach.html): Takt, Stärke, Größe, Farben, Richtung, an/aus
  | { t: 'layer'; id: string; patch: { division?: number; intensity?: number; size?: number; color?: string; color2?: string; direction?: string; enabled?: boolean } }
  | { t: 'remove'; id: string }
  // Teller-Einstellungen (Farbe, Takt, Stärke)
  | { t: 'discs'; patch: { color?: string; division?: number; intensity?: number } };

/** Was die schlichte Fernbedienung zum Anzeigen braucht (kommt mit jedem Stand mit). */
export interface Catalog {
  presets: string[];
  perPage: number;
  effects: { id: string; name: string; group: string; controls: string[]; sizeLabel?: string; colorLabels?: [string, string] }[];
  divisions: { beats: number; label: string }[];
  swatches: { hex: string; name: string }[];
  discModes: { id: string; name: string }[];
  colors: { id: string; name: string; hex: string }[];
}

/** Adresse des Relais-Skripts zu einer Kellerlicht-Seite, z. B. https://…/kellerlicht/ → https://…/api/kellerlicht.php */
export function apiUrl(pageUrl: string): string {
  const base = pageUrl.endsWith('/') ? pageUrl : `${pageUrl}/`;
  return new URL('../api/kellerlicht.php', base).toString();
}

export async function callApi<T>(api: string, body: object, signal?: AbortSignal): Promise<T> {
  // text/plain: „einfache“ Anfrage ohne CORS-Vorabprüfung.
  const res = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body), signal });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
