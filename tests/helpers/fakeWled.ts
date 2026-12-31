import { createServer, type Server } from 'node:http';
import dgram from 'node:dgram';
import { createRequire } from 'node:module';

/**
 * Ein simuliertes WLED-Gerät: JSON-API über HTTP, DDP-Empfang über UDP, optional per mDNS sichtbar.
 * deferBusMs: wie WLED ≥ 0.15 – ein neuer LED-Ausgang gilt erst nach dieser Zeit; ein Neustart vorher
 * („rb“) verwirft ihn.
 */
export async function startFakeWled(opts: { name: string; ddpPort: number; mdns?: boolean; deferBusMs?: number }) {
  const cfg = {
    id: { name: opts.name, mdns: 'fake' },
    hw: { led: { total: 30, maxpwr: 850, ledma: 55, ins: [{ start: 0, len: 30, pin: [16], order: 0, type: 22 }] } },
  };
  const state: Record<string, unknown> = { on: false, bri: 128 };
  const posts: { path: string; body: unknown }[] = [];
  const packets: Buffer[] = [];
  let pending: ReturnType<typeof setTimeout> | null = null;

  const http: Server = createServer((req, res) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      const body = data ? JSON.parse(data) : undefined;
      if (body) posts.push({ path: req.url ?? '', body });
      res.setHeader('Content-Type', 'application/json');
      if (req.url === '/json/info') {
        res.end(JSON.stringify({ ver: '0.15.0', name: cfg.id.name, arch: 'esp32', mac: 'aabbccddeeff', leds: { count: cfg.hw.led.total, maxpwr: cfg.hw.led.maxpwr }, live: packets.length > 0 }));
      } else if (req.url === '/json/cfg') {
        if (body) {
          const { hw, ...rest } = body as { hw?: typeof cfg.hw };
          Object.assign(cfg, rest);
          if (hw) {
            if (opts.deferBusMs) {
              if (pending) clearTimeout(pending);
              pending = setTimeout(() => {
                cfg.hw = hw;
                pending = null;
              }, opts.deferBusMs);
            } else cfg.hw = hw;
          }
        }
        res.end(JSON.stringify(body ? { success: true } : cfg));
      } else if (req.url === '/json/state') {
        if (body) Object.assign(state, body);
        if (body && (body as { rb?: boolean }).rb && pending) {
          clearTimeout(pending); // Neustart vor dem Übernehmen: Änderung verloren
          pending = null;
        }
        res.end(JSON.stringify(body ? { success: true } : state));
      } else {
        res.statusCode = 404;
        res.end('{}');
      }
    });
  });
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
  const httpPort = (http.address() as { port: number }).port;

  const udp = dgram.createSocket('udp4');
  udp.on('message', (m) => packets.push(m));
  await new Promise<void>((r) => udp.bind(opts.ddpPort, '127.0.0.1', r));

  let bonjour: { destroy(): void; publish(o: object): unknown } | null = null;
  if (opts.mdns) {
    const require = createRequire(import.meta.url);
    const { Bonjour } = require('bonjour-service');
    bonjour = new Bonjour();
    bonjour!.publish({ name: opts.name, type: 'wled', port: httpPort, host: 'localhost' });
  }

  return {
    host: `127.0.0.1:${httpPort}`,
    cfg,
    state,
    posts,
    packets,
    async stop() {
      if (pending) clearTimeout(pending);
      bonjour?.destroy();
      udp.close();
      await new Promise((r) => http.close(r));
    },
  };
}
