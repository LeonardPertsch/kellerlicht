// WLED-Anbindung (läuft im Electron-Hauptprozess, reines Node):
// - Geräte im Netz finden (mDNS, Dienst _wled._tcp)
// - Infos lesen und LED-Anzahl / Strombegrenzung setzen (WLED JSON-API)
// - LED-Bilder live senden (DDP über UDP, Port 4048 – WLED schaltet dabei automatisch auf „Live“)
const dgram = require('node:dgram');

const DDP_PORT = 4048;
const DDP_MAX_DATA = 1440; // Bytes pro Paket (480 RGB-LEDs)

/** host darf „192.168.1.20“ oder „host:port“ sein (Port nur für HTTP, z. B. in Tests). */
const httpBase = (host) => `http://${host}`;
const udpHost = (host) => String(host).split(':')[0];

async function httpJson(host, path, body, timeoutMs = 2500) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(httpBase(host) + path, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

/** Kurzinfo eines WLED-Geräts: Name, Version, LED-Anzahl, eingestellte Strombegrenzung. */
async function getInfo(host) {
  const info = await httpJson(host, '/json/info');
  let led = {};
  try {
    led = (await httpJson(host, '/json/cfg')).hw?.led ?? {};
  } catch {
    // ältere Versionen ohne /json/cfg – dann nur /json/info
  }
  return {
    host,
    name: info.name ?? 'WLED',
    version: info.ver ?? '?',
    arch: info.arch ?? '',
    mac: info.mac ?? '',
    ledCount: info.leds?.count ?? led.total ?? 0,
    maxMa: led.maxpwr ?? info.leds?.maxpwr ?? 0,
    ledMa: led.ledma ?? 55,
    live: !!info.live,
  };
}

/** WLED-Geräte im Netz suchen. Liefert Hostnamen/IPs; danach je getInfo(). */
function discover(timeoutMs = 2500) {
  return new Promise((resolve) => {
    let Bonjour;
    try {
      ({ Bonjour } = require('bonjour-service'));
    } catch {
      resolve([]);
      return;
    }
    const bonjour = new Bonjour();
    const found = new Map();
    const browser = bonjour.find({ type: 'wled' }, (svc) => {
      const ip = (svc.addresses || []).find((a) => /^\d+\.\d+\.\d+\.\d+$/.test(a)) || svc.host;
      if (!ip) return;
      const host = svc.port && svc.port !== 80 ? `${ip}:${svc.port}` : ip;
      found.set(host, { host, name: svc.name });
    });
    setTimeout(() => {
      browser.stop();
      bonjour.destroy();
      resolve([...found.values()]);
    }, timeoutMs);
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Gerät für Kellerlicht einrichten: Name, LED-Anzahl (erster Ausgang), Strombegrenzung,
 * Helligkeit auf 100 % (sonst dimmt WLED die Live-Daten).
 *
 * Ab WLED 0.15 wird ein geänderter LED-Ausgang erst in der nächsten Runde der Hauptschleife aufgebaut
 * und danach gespeichert. Ein sofortiger Neustart (wie früher) verwirft die Änderung – deshalb hier
 * kein Neustart, sondern warten, bis der ESP die neue LED-Zahl meldet.
 */
async function configure(host, { name, ledCount, maxMa, ledMa = 55 }, { waitMs = 15000, pollMs = 750 } = {}) {
  const cfg = await httpJson(host, '/json/cfg', undefined, 4000);
  const led = cfg.hw?.led ?? {};
  const ins = Array.isArray(led.ins) && led.ins.length ? led.ins.map((b) => ({ ...b })) : [{ start: 0, len: ledCount, pin: [2], order: 0, type: 22 }];
  ins[0] = { ...ins[0], start: 0, len: ledCount, maxpwr: maxMa, ledma: ledMa };
  const patch = {
    id: { ...(cfg.id ?? {}), name },
    hw: { led: { ...led, total: ledCount, maxpwr: maxMa, ledma: ledMa, ins } },
  };
  await httpJson(host, '/json/cfg', patch, 6000);
  // Warten, bis der ESP die neue LED-Zahl übernommen hat (er ist dabei kurz beschäftigt).
  const until = Date.now() + waitMs;
  let applied = false;
  while (Date.now() < until) {
    await sleep(pollMs);
    try {
      const led = (await httpJson(host, '/json/cfg', undefined, 2000)).hw?.led ?? {};
      if (led.total === ledCount && led.ins?.[0]?.len === ledCount) {
        applied = true;
        break;
      }
    } catch {
      // gerade nicht erreichbar (baut den Ausgang neu auf) – weiter warten
    }
  }
  if (!applied) throw new Error(`Der ESP hat die LED-Zahl nicht übernommen (soll ${ledCount}).`);
  // Zeit zum Speichern lassen, dann Segment auf die volle Länge und volle Helligkeit.
  await sleep(1500);
  await httpJson(host, '/json/state', { on: true, bri: 255, seg: [{ id: 0, start: 0, stop: ledCount }] }).catch(() => {});
  return { ok: true };
}

/** DDP-Pakete für ein RGB-Bild bauen (mehrere Pakete bei mehr als 480 LEDs, „push“ beim letzten). */
function ddpPackets(rgb, seq) {
  const packets = [];
  for (let offset = 0; offset < rgb.length || offset === 0; offset += DDP_MAX_DATA) {
    const chunk = rgb.subarray(offset, Math.min(rgb.length, offset + DDP_MAX_DATA));
    const last = offset + DDP_MAX_DATA >= rgb.length;
    const p = Buffer.alloc(10 + chunk.length);
    p[0] = 0x40 | (last ? 0x01 : 0); // Version 1, Push-Flag beim letzten Paket
    p[1] = seq & 0x0f;
    p[2] = 0x0b; // RGB, 8 Bit je Kanal
    p[3] = 0x01; // Ziel: Standard-Ausgabe
    p.writeUInt32BE(offset, 4);
    p.writeUInt16BE(chunk.length, 8);
    Buffer.from(chunk.buffer, chunk.byteOffset, chunk.length).copy(p, 10);
    packets.push(p);
    if (rgb.length === 0) break;
  }
  return packets;
}

/** UDP-Sender: hält einen Socket offen und schickt Bilder an beliebige Geräte. */
function createSender(port = DDP_PORT) {
  const socket = dgram.createSocket('udp4');
  socket.on('error', () => {});
  const seqs = new Map();
  const paused = new Map();
  return {
    /** Senden an ein Gerät kurz aussetzen (z. B. während es umkonfiguriert wird). */
    pause(host, ms) {
      paused.set(host, Date.now() + ms);
    },
    resume(host) {
      paused.delete(host);
    },
    send(host, rgb) {
      if ((paused.get(host) ?? 0) > Date.now()) return;
      const seq = ((seqs.get(host) ?? 0) % 15) + 1;
      seqs.set(host, seq);
      for (const p of ddpPackets(rgb, seq)) socket.send(p, port, udpHost(host));
    },
    close() {
      socket.close();
    },
  };
}

module.exports = { discover, getInfo, configure, ddpPackets, createSender, httpJson, DDP_PORT };
