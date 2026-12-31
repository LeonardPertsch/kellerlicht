import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { estimateMa, limitCurrent } from '../src/output/current';
import { WledOutput, type Device } from '../src/output/wled';
import { startFakeWled } from './helpers/fakeWled';

const require = createRequire(import.meta.url);
const wled = require('../electron/wled.cjs');
const TEST_DDP_PORT = 4148;

describe('Strombegrenzung', () => {
  it('schätzt wie WLED: 100 mA ESP + 55 mA je weißer LED', () => {
    const white = new Uint8Array(10 * 3).fill(255);
    expect(estimateMa(white, 55)).toBeCloseTo(100 + 10 * 55, 5);
    expect(estimateMa(new Uint8Array(30), 55)).toBe(100);
  });

  it('dimmt gleichmäßig auf das Budget, lässt kleine Bilder unverändert', () => {
    const white = new Uint8Array(300 * 3).fill(255); // 16 600 mA
    const out = new Uint8Array(white.length);
    const r = limitCurrent(white, 2000, 55, out);
    expect(r.scale).toBeLessThan(1);
    expect(estimateMa(out, 55)).toBeLessThanOrEqual(2000);
    const dim = new Uint8Array(300 * 3).fill(10);
    const r2 = limitCurrent(dim, 2000, 55, out);
    expect(r2.scale).toBe(1);
    expect(out[0]).toBe(10);
  });
});

describe('Ausgabe an zwei Geräte', () => {
  it('Kette und Teller bekommen je ihren Abschnitt, auf ihr Budget begrenzt', () => {
    const sent: { host: string; rgb: Uint8Array }[] = [];
    const devices: Record<string, Device> = {
      strip: { host: '10.0.0.1', name: 'Kette', maxMa: 1000, ledMa: 55 },
      discs: { host: '10.0.0.2', name: 'Teller', maxMa: 5000, ledMa: 55 },
    };
    const out = new WledOutput((host, rgb) => sent.push({ host, rgb }), () => devices);
    const frame = new Uint8Array(364 * 3).fill(255);
    out.push(frame, { time: 1000 });
    expect(sent.map((s) => [s.host, s.rgb.length])).toEqual([
      ['10.0.0.1', 900],
      ['10.0.0.2', 192],
    ]);
    expect(estimateMa(sent[0].rgb, 55)).toBeLessThanOrEqual(1000);
    expect(sent[1].rgb[0]).toBe(255); // 64 LEDs weiß = 3620 mA < 5000
  });

  it('sendet höchstens 40 Bilder pro Sekunde', () => {
    let n = 0;
    const out = new WledOutput(() => n++, () => ({ strip: { host: 'x', name: 'x', maxMa: 9999, ledMa: 55 } }));
    const frame = new Uint8Array(364 * 3);
    for (let t = 0; t < 1000; t += 1000 / 120) out.push(frame, { time: t });
    expect(n).toBeGreaterThan(35);
    expect(n).toBeLessThanOrEqual(41);
  });
});

describe('DDP-Pakete', () => {
  it('300 LEDs passen in ein Paket mit Push-Flag', () => {
    const rgb = new Uint8Array(900).map((_, i) => i % 256);
    const [p, ...rest] = wled.ddpPackets(rgb, 3);
    expect(rest.length).toBe(0);
    expect(p[0]).toBe(0x41);
    expect(p[1]).toBe(3);
    expect(p.readUInt32BE(4)).toBe(0);
    expect(p.readUInt16BE(8)).toBe(900);
    expect(p[10 + 899]).toBe(899 % 256);
  });

  it('größere Bilder werden mit Versatz aufgeteilt, Push nur am Ende', () => {
    const ps = wled.ddpPackets(new Uint8Array(2000 * 3), 1);
    expect(ps.length).toBe(5);
    expect(ps.map((p: Buffer) => p[0] & 1)).toEqual([0, 0, 0, 0, 1]);
    expect(ps[1].readUInt32BE(4)).toBe(1440);
  });
});

describe('mit einem simulierten WLED-Gerät', () => {
  let dev: Awaited<ReturnType<typeof startFakeWled>>;
  beforeAll(async () => {
    dev = await startFakeWled({ name: 'WLED-Test', ddpPort: TEST_DDP_PORT, mdns: true });
  });
  afterAll(() => dev.stop());

  it('liest Name, Version und LED-Anzahl', async () => {
    const info = await wled.getInfo(dev.host);
    expect(info).toMatchObject({ name: 'WLED-Test', version: '0.15.0', ledCount: 30, maxMa: 850 });
  });

  it('richtet das Gerät ein: Name, LED-Anzahl, Strom, Helligkeit – ohne Neustart', async () => {
    await wled.configure(dev.host, { name: 'Kellerlicht Teller', ledCount: 48, maxMa: 1200, ledMa: 55 }, { pollMs: 20 });
    expect(dev.cfg.id.name).toBe('Kellerlicht Teller');
    expect(dev.cfg.hw.led.total).toBe(48);
    expect(dev.cfg.hw.led.maxpwr).toBe(1200);
    expect(dev.cfg.hw.led.ins[0]).toMatchObject({ len: 48, pin: [16], maxpwr: 1200 });
    expect(dev.state).toMatchObject({ on: true, bri: 255 });
    expect(dev.state.rb).toBeUndefined();
  });

  it('WLED 16: wartet, bis der ESP die neue LED-Zahl übernommen hat (und startet ihn nicht vorher neu)', async () => {
    const slow = await startFakeWled({ name: 'WLED', ddpPort: TEST_DDP_PORT + 2, deferBusMs: 400 });
    try {
      await wled.configure(slow.host, { name: 'Kellerlicht Kette', ledCount: 300, maxMa: 3000, ledMa: 55 }, { pollMs: 50 });
      expect(slow.cfg.hw.led.total).toBe(300);
      expect(slow.cfg.hw.led.ins[0].len).toBe(300);
      expect(slow.state).toMatchObject({ seg: [{ id: 0, start: 0, stop: 300 }] });
    } finally {
      await slow.stop();
    }
  });

  it('meldet einen Fehler, wenn der ESP die LED-Zahl nicht übernimmt', async () => {
    const stuck = await startFakeWled({ name: 'WLED', ddpPort: TEST_DDP_PORT + 3, deferBusMs: 60000 });
    try {
      await expect(
        wled.configure(stuck.host, { name: 'Kellerlicht Kette', ledCount: 300, maxMa: 3000, ledMa: 55 }, { waitMs: 300, pollMs: 50 }),
      ).rejects.toThrow(/nicht übernommen/);
    } finally {
      await stuck.stop();
    }
  });

  it('sendet ein LED-Bild per DDP', async () => {
    const sender = wled.createSender(TEST_DDP_PORT);
    sender.send(dev.host, new Uint8Array([255, 0, 0, 0, 255, 0]));
    await new Promise((r) => setTimeout(r, 150));
    sender.close();
    const p = dev.packets.at(-1)!;
    expect(p.readUInt16BE(8)).toBe(6);
    expect([...p.subarray(10)]).toEqual([255, 0, 0, 0, 255, 0]);
  });

  it('findet das Gerät per mDNS', async () => {
    const list = await wled.discover(2500);
    expect(list.some((d: { name: string }) => d.name === 'WLED-Test')).toBe(true);
  }, 8000);
});

describe('Fernbedienung', () => {
  it('findet das Relais-Skript neben der Kellerlicht-Seite', async () => {
    const { apiUrl } = await import('../src/remote/protocol');
    expect(apiUrl('https://example.org/kellerlicht/')).toBe('https://example.org/api/kellerlicht.php');
    expect(apiUrl('https://example.org/kellerlicht')).toBe('https://example.org/api/kellerlicht.php');
  });
});

describe('WledOutput: ein ESP, eine Rolle', () => {
  it('sendet nicht zwei Bilder an dieselbe Adresse (Kette hat Vorrang)', async () => {
    const { WledOutput } = await import('../src/output/wled');
    const sent: { host: string; n: number }[] = [];
    const dev = { host: '10.0.0.9', name: 'WLED', maxMa: 50000, ledMa: 55 };
    const out = new WledOutput((host, rgb) => sent.push({ host, n: rgb.length / 3 }), () => ({ strip: dev, discs: { ...dev } }));
    out.push(new Uint8Array(364 * 3).fill(10), { time: 1000 });
    expect(sent).toEqual([{ host: '10.0.0.9', n: 300 }]);
  });
});

describe('Teller: echte Ringe und Test', () => {
  it('rechnet auf andere LED-Zahlen je Ring um und zeigt Testbilder', async () => {
    const { toPhysical, testFrame } = await import('../src/output/discmap');
    // 2 Teller à 4 LEDs in der App → echte Ringe mit 4 und 8 LEDs
    const part = new Uint8Array([1, 0, 0, 2, 0, 0, 3, 0, 0, 4, 0, 0, 5, 0, 0, 6, 0, 0, 7, 0, 0, 8, 0, 0]);
    const out = toPhysical(part, [4, 8], 4, new Uint8Array(12 * 3));
    expect(Array.from(out).filter((_, i) => i % 3 === 0)).toEqual([1, 2, 3, 4, 5, 5, 6, 6, 7, 7, 8, 8]);
    const ring = testFrame([16, 16, 16, 16], { kind: 'ring', disc: 3 }, new Uint8Array(64 * 3));
    const lit = Array.from({ length: 64 }, (_, i) => ring[i * 3] > 0);
    expect(lit.indexOf(true)).toBe(48);
    expect(lit.filter(Boolean).length).toBe(16);
    const led = testFrame([16, 16, 16, 16], { kind: 'led', index: 20 }, new Uint8Array(64 * 3));
    expect(Array.from({ length: 64 }, (_, i) => led[i * 3] > 0).indexOf(true)).toBe(20);
  });
});
