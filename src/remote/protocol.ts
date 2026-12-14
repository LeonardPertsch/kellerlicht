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
  bpm: number;
  /** Beat-Position zur Uhrzeit `wall` (Date.now()) – zum Mitlaufen der Animationen auf dem Handy. */
  beat: number;
  wall: number;
  /** Nummer des zuletzt ausgeführten Befehls. */
  ack: number;
}

export type RemoteCmd =
  | { t: 'patch'; patch: Partial<LookFields>; fade?: boolean }
  | { t: 'bpm'; bpm: number }
  | { t: 'sync' };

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

export const newSession = () => {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
};

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
