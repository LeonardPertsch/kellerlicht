import {
  AdditiveBlending,
  AmbientLight,
  CanvasTexture,
  CircleGeometry,
  DoubleSide,
  InstancedMesh,
  LatheGeometry,
  Object3D,
  TorusGeometry,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  EdgesGeometry,
  Group,
  GridHelper,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { DISCS, DJ_TABLE, ROOM, STRIP } from '../config/basement';
import { stripLayout } from './layout';

/** Wie viele LEDs zu einer Raumlicht-Quelle zusammengefasst werden. */
const LIGHT_GROUPS = 10;
/** Helligkeit des Schlauchs über 1.0, damit Bloom greift. */
const TUBE_GAIN = 2.4;
/** Stärke des Lichts, das die Kette auf Wände/Decke/Boden wirft. */
const SPILL_GAIN = 0.55;
/** Restfarbe eines ausgeschalteten Schlauchs (damit man die Kette im Dunkeln noch erahnt). */
const TUBE_OFF = 0.018;

const TUBE_SEGMENTS = 900;
const TUBE_RADIAL = 6;

// sRGB-Wert (0..255) → linear, als Lookup-Tabelle.
const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

// Kamera in der Ecke links unten (Grundriss 0/0 → Welt x = 0, z = depth), Blick zur Ecke rechts oben.
export type ViewName = 'room' | 'wall';

/** Kamera-Standpunkte. hfov = horizontaler Blickwinkel in Grad, bleibt bei jeder Fenstergröße gleich. */
const VIEWS: Record<ViewName, { position: Vector3; target: Vector3; hfov: number; vfov?: number }> = {
  // Ecke links unten, Blick über den ganzen Raum.
  room: {
    position: new Vector3(0.1, 2.2, ROOM.depth - 0.1),
    target: new Vector3(ROOM.width - 1.1, 1.25, 1.1),
    hfov: 106,
  },
  // Frontal auf die DJ-Wand mit Pult und Tellern (obere Wand im Grundriss = Welt z 0).
  wall: {
    position: new Vector3(ROOM.width / 2, 1.6, ROOM.depth - 0.5),
    target: new Vector3(ROOM.width / 2, 1.45, 0),
    hfov: 78,
    // Höhe fest: Pult und alle Teller passen immer ins Bild, egal wie flach die Vorschau ist.
    vfov: 30,
  },
};
const MAX_YAW = 0.5; // rad
const MAX_PITCH = 0.4;

export class BasementView {
  private renderer: WebGLRenderer;
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private scene = new Scene();
  private camera: PerspectiveCamera;
  private tubeColors: Float32Array;
  private tubeAttr: BufferAttribute;
  private lights: PointLight[] = [];
  private discLeds!: InstancedMesh;
  private discGlows: MeshBasicMaterial[] = [];
  private discLights: PointLight[] = [];
  private tmpColor = new Color();
  private groupSize: number;
  private yaw = 0;
  private pitch = 0;
  private view: ViewName = 'room';
  private hfov = VIEWS.room.hfov;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinchDist = 0;
  private resizeObs: ResizeObserver;
  readonly ledCount = STRIP.ledCount;

  constructor(private host: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x050506);
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.touchAction = 'none';

    this.camera = new PerspectiveCamera(60, 1, 0.05, 30);
    this.applyView();

    this.buildRoom();
    const layout = stripLayout();
    this.buildTable();
    this.buildDiscs();

    // Die Kette als diffuser Neon-Schlauch. TubeGeometry tastet die Kurve nach Bogenlänge ab
    // (getPointAt), passt also exakt zur LED-Verteilung.
    const tubeGeo = new TubeGeometry(layout.curve, TUBE_SEGMENTS, 0.014, TUBE_RADIAL, false);
    const vCount = tubeGeo.attributes.position.count;
    this.tubeColors = new Float32Array(vCount * 3);
    this.tubeAttr = new BufferAttribute(this.tubeColors, 3);
    tubeGeo.setAttribute('color', this.tubeAttr);
    this.scene.add(new Mesh(tubeGeo, new MeshBasicMaterial({ vertexColors: true })));

    // Endkappen, damit der Schlauch an den Enden nicht offen aussieht.
    const capGeo = new SphereGeometry(0.014, 10, 8);
    const capMat = new MeshBasicMaterial({ color: new Color(TUBE_OFF, TUBE_OFF, TUBE_OFF) });
    for (const t of [0, 1]) {
      const cap = new Mesh(capGeo, capMat);
      cap.position.copy(layout.curve.getPointAt(t));
      this.scene.add(cap);
    }

    // Raumlicht: wenige Punktlichter, jedes mittelt eine LED-Gruppe.
    this.groupSize = Math.ceil(STRIP.ledCount / LIGHT_GROUPS);
    for (let g = 0; g < LIGHT_GROUPS; g++) {
      const from = g * this.groupSize;
      const to = Math.min(STRIP.ledCount, from + this.groupSize);
      const c = new Vector3();
      for (let i = from; i < to; i++) {
        c.x += layout.positions[i * 3];
        c.y += layout.positions[i * 3 + 1];
        c.z += layout.positions[i * 3 + 2];
      }
      c.divideScalar(to - from);
      const light = new PointLight(0x000000, SPILL_GAIN, 0, 2);
      light.position.copy(c);
      this.scene.add(light);
      this.lights.push(light);
    }
    this.scene.add(new AmbientLight(0xffffff, 0.06));

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new Vector2(256, 256), 1.25, 0.6, 0.45);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(host);
    this.resize();
    this.bindPointer();
  }

  private buildRoom() {
    const { width: w, depth: d, height: h } = ROOM;
    const wall = new MeshStandardMaterial({ color: 0x24242a, roughness: 0.95, side: BackSide });
    const ceiling = new MeshStandardMaterial({ color: 0x232328, roughness: 0.95, side: BackSide });
    const floor = new MeshStandardMaterial({ color: 0x1c1c20, roughness: 0.8, side: BackSide });
    // Reihenfolge der Box-Flächen: +x, -x, +y (Decke), -y (Boden), +z, -z
    const box = new BoxGeometry(w, h, d);
    const room = new Mesh(box, [wall, wall, ceiling, floor, wall, wall]);
    room.position.set(w / 2, h / 2, d / 2);
    this.scene.add(room);

    const edges = new LineSegments(
      new EdgesGeometry(box),
      new LineBasicMaterial({ color: 0x5a5a66, transparent: true, opacity: 0.55 }),
    );
    edges.position.copy(room.position);
    this.scene.add(edges);

    const grid = new GridHelper(Math.max(w, d), Math.max(w, d), 0x3a3a44, 0x3a3a44);
    const gm = grid.material as LineBasicMaterial;
    gm.transparent = true;
    gm.opacity = 0.12;
    grid.position.set(w / 2, 0.002, d / 2);
    this.scene.add(grid);
  }

  /** DJ-Tisch mit Pult, gedreht wie im Grundriss. */
  private buildTable() {
    const [a, b, c] = DJ_TABLE.corners.map(([x, y]) => new Vector2(x, ROOM.depth - y));
    const center = DJ_TABLE.corners
      .map(([x, y]) => new Vector2(x, ROOM.depth - y))
      .reduce((acc, p) => acc.add(p), new Vector2())
      .multiplyScalar(1 / DJ_TABLE.corners.length);
    const long = c.clone().sub(b);
    const length = long.length();
    const depth = b.distanceTo(a);
    const angle = Math.atan2(-long.y, long.x);
    const h = DJ_TABLE.height;

    const group = new Group();
    group.position.set(center.x, 0, center.y);
    group.rotation.y = angle;

    const body = new Mesh(
      new BoxGeometry(length, h, depth),
      new MeshStandardMaterial({ color: 0x2e2e36, roughness: 0.85 }),
    );
    body.position.y = h / 2;
    group.add(body);
    const edges = new LineSegments(
      new EdgesGeometry(body.geometry),
      new LineBasicMaterial({ color: 0x6a6a78, transparent: true, opacity: 0.6 }),
    );
    edges.position.copy(body.position);
    group.add(edges);

    // Pult (Controller) mit zwei Jogwheels
    const deck = new Mesh(
      new BoxGeometry(0.62, 0.06, 0.36),
      new MeshStandardMaterial({ color: 0x45454f, roughness: 0.6 }),
    );
    deck.position.set(0, h + 0.03, 0);
    group.add(deck);
    const jogMat = new MeshStandardMaterial({ color: 0x55555f, roughness: 0.4, metalness: 0.3 });
    for (const dx of [-0.19, 0.19]) {
      const jog = new Mesh(new CylinderGeometry(0.075, 0.075, 0.012, 32), jogMat);
      jog.position.set(dx, h + 0.066, 0.02);
      group.add(jog);
    }
    const mixer = new Mesh(new BoxGeometry(0.12, 0.008, 0.26), new MeshStandardMaterial({ color: 0x18181c }));
    mixer.position.set(0, h + 0.064, 0);
    group.add(mixer);
    this.scene.add(group);
  }

  /**
   * Die 4 Teller an der DJ-Wand (obere Wand im Grundriss = Welt z 0): metallische Schale,
   * innen ein LED-Ring (12 LEDs, 10 cm), ein weicher Lichtschein in der Schale (die Reflexion) und je ein
   * Punktlicht, das Wand und Schale anleuchtet.
   */
  private buildDiscs() {
    const R = DISCS.diameter / 2;
    const depth = 0.07;
    const pts: Vector2[] = [];
    for (let i = 0; i <= 16; i++) {
      const r = (i / 16) * R;
      pts.push(new Vector2(r, depth * Math.pow(r / R, 2)));
    }
    const bowlGeo = new LatheGeometry(pts, 48);
    const bowlMat = new MeshStandardMaterial({ color: 0xd2d2da, metalness: 0.6, roughness: 0.35, side: DoubleSide });
    const rimGeo = new TorusGeometry(R, 0.01, 8, 48);
    const backGeo = new CircleGeometry(R * 1.08, 48);
    const backMat = new MeshStandardMaterial({ color: 0x18181c, roughness: 0.6, metalness: 0.4 });
    const glowGeo = new CircleGeometry(R * 0.98, 48);
    const glowTex = discGlowTexture();

    const ringR = DISCS.ringDiameter / 2;
    const ledGeo = new SphereGeometry(0.0075, 10, 8);
    const hubGeo = new CircleGeometry(ringR * 0.7, 32);
    const hubMat = new MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.5, metalness: 0.5 });
    const count = DISCS.centers.length * DISCS.ledsPerDisc;
    this.discLeds = new InstancedMesh(ledGeo, new MeshBasicMaterial({ color: 0xffffff }), count);
    const dummy = new Object3D();

    DISCS.centers.forEach(([x, h], d) => {
      const z = 0.012;
      const group = new Group();
      group.position.set(x, h, z);

      const back = new Mesh(backGeo, backMat);
      group.add(back);
      const bowl = new Mesh(bowlGeo, bowlMat);
      bowl.rotation.x = Math.PI / 2; // Lathe-Achse (y) → Wandnormale (z)
      group.add(bowl);
      const rim = new Mesh(rimGeo, bowlMat);
      rim.position.z = depth;
      group.add(rim);
      // Kleiner Halter in der Mitte, auf dem der LED-Ring sitzt.
      const hub = new Mesh(hubGeo, hubMat);
      hub.position.z = 0.014;
      group.add(hub);

      const glowMat = new MeshBasicMaterial({
        map: glowTex,
        color: 0x000000,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      });
      const glow = new Mesh(glowGeo, glowMat);
      glow.position.z = 0.01;
      group.add(glow);
      this.discGlows.push(glowMat);

      const light = new PointLight(0x000000, 0.3, 0, 2);
      light.position.set(0, 0, 0.55);
      group.add(light);
      this.discLights.push(light);
      this.scene.add(group);

      for (let k = 0; k < DISCS.ledsPerDisc; k++) {
        // LED 0 oben (12 Uhr), dann im Uhrzeigersinn (von vorne gesehen).
        const a = Math.PI / 2 - (k / DISCS.ledsPerDisc) * Math.PI * 2;
        dummy.position.set(x + Math.cos(a) * ringR, h + Math.sin(a) * ringR, z + 0.02);
        dummy.updateMatrix();
        this.discLeds.setMatrixAt(d * DISCS.ledsPerDisc + k, dummy.matrix);
        this.discLeds.setColorAt(d * DISCS.ledsPerDisc + k, new Color(0, 0, 0));
      }
    });
    this.scene.add(this.discLeds);
  }

  /** Neues LED-Bild übernehmen (RGB, 0..255, 3 Bytes pro LED). */
  update(frame: Uint8Array) {
    const n = this.ledCount;
    const col = this.tubeColors;
    const ring = TUBE_RADIAL + 1;
    for (let s = 0; s <= TUBE_SEGMENTS; s++) {
      // Bruchteilige LED-Position dieses Rings, linear zwischen Nachbar-LEDs interpoliert.
      const f = (s / TUBE_SEGMENTS) * n - 0.5;
      const i0 = Math.max(0, Math.min(n - 1, Math.floor(f)));
      const i1 = Math.min(n - 1, i0 + 1);
      const t = Math.max(0, Math.min(1, f - i0));
      const r = LIN[frame[i0 * 3]] * (1 - t) + LIN[frame[i1 * 3]] * t;
      const g = LIN[frame[i0 * 3 + 1]] * (1 - t) + LIN[frame[i1 * 3 + 1]] * t;
      const b = LIN[frame[i0 * 3 + 2]] * (1 - t) + LIN[frame[i1 * 3 + 2]] * t;
      const R = Math.max(TUBE_OFF, r * TUBE_GAIN);
      const G = Math.max(TUBE_OFF, g * TUBE_GAIN);
      const B = Math.max(TUBE_OFF, b * TUBE_GAIN);
      let o = s * ring * 3;
      for (let k = 0; k < ring; k++) {
        col[o++] = R;
        col[o++] = G;
        col[o++] = B;
      }
    }
    this.tubeAttr.needsUpdate = true;

    for (let gi = 0; gi < this.lights.length; gi++) {
      const from = gi * this.groupSize;
      const to = Math.min(n, from + this.groupSize);
      let r = 0;
      let g = 0;
      let b = 0;
      for (let i = from; i < to; i++) {
        r += LIN[frame[i * 3]];
        g += LIN[frame[i * 3 + 1]];
        b += LIN[frame[i * 3 + 2]];
      }
      const k = 1 / (to - from);
      this.lights[gi].color.setRGB(r * k, g * k, b * k);
    }

    // Teller: LEDs hinter dem Strip im Bild.
    const per = DISCS.ledsPerDisc;
    for (let d = 0; d < DISCS.centers.length; d++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let k = 0; k < per; k++) {
        const o = (n + d * per + k) * 3;
        const lr = LIN[frame[o]];
        const lg = LIN[frame[o + 1]];
        const lb = LIN[frame[o + 2]];
        r += lr;
        g += lg;
        b += lb;
        this.tmpColor.setRGB(Math.max(TUBE_OFF, lr * TUBE_GAIN), Math.max(TUBE_OFF, lg * TUBE_GAIN), Math.max(TUBE_OFF, lb * TUBE_GAIN));
        this.discLeds.setColorAt(d * per + k, this.tmpColor);
      }
      r /= per;
      g /= per;
      b /= per;
      this.discGlows[d].color.setRGB(r * 0.9, g * 0.9, b * 0.9);
      this.discLights[d].color.setRGB(r, g, b);
    }
    if (this.discLeds.instanceColor) this.discLeds.instanceColor.needsUpdate = true;
  }

  render() {
    this.composer.render();
  }

  resetView() {
    this.yaw = 0;
    this.pitch = 0;
    this.hfov = VIEWS[this.view].hfov;
    this.applyView();
  }

  setView(view: ViewName) {
    this.view = view;
    this.resetView();
  }

  private applyView() {
    const { position, target } = VIEWS[this.view];
    const dir = target.clone().sub(position).normalize();
    const baseYaw = Math.atan2(dir.x, dir.z);
    const basePitch = Math.asin(dir.y);
    const yaw = baseYaw + this.yaw;
    const pitch = basePitch + this.pitch;
    this.camera.position.copy(position);
    this.camera.lookAt(
      position.x + Math.sin(yaw) * Math.cos(pitch),
      position.y + Math.sin(pitch),
      position.z + Math.cos(yaw) * Math.cos(pitch),
    );
    const half = (this.hfov * Math.PI) / 360;
    const fromWidth = (2 * Math.atan(Math.tan(half) / this.camera.aspect) * 180) / Math.PI;
    const fixed = VIEWS[this.view].vfov;
    // Zoom (hfov) wirkt in beiden Ansichten: bei fester Höhe im selben Verhältnis.
    const vfov = fixed ? fixed * (this.hfov / VIEWS[this.view].hfov) : fromWidth;
    this.camera.fov = Math.min(68, vfov);
    this.camera.updateProjectionMatrix();
  }

  private resize() {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = `${w}px`;
    this.renderer.domElement.style.height = `${h}px`;
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w, h);
    this.camera.aspect = w / h;
    this.applyView();
    this.render();
  }

  /** Leichtes Umschauen (ein Finger / Maus ziehen) und Zoom (zwei Finger / Mausrad). */
  private bindPointer() {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 2) this.pinchDist = this.currentPinch();
    });
    el.addEventListener('pointermove', (e) => {
      const prev = this.pointers.get(e.pointerId);
      if (!prev) return;
      if (this.pointers.size === 1) {
        const dx = e.clientX - prev.x;
        const dy = e.clientY - prev.y;
        this.yaw = clamp(this.yaw + dx * 0.0035, -MAX_YAW, MAX_YAW);
        this.pitch = clamp(this.pitch - dy * 0.0035, -MAX_PITCH, MAX_PITCH);
      }
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 2) {
        const dist = this.currentPinch();
        if (this.pinchDist > 0) this.hfov = clamp(this.hfov * (this.pinchDist / dist), 45, 110);
        this.pinchDist = dist;
      }
      this.applyView();
    });
    const end = (e: PointerEvent) => {
      this.pointers.delete(e.pointerId);
      this.pinchDist = this.pointers.size === 2 ? this.currentPinch() : 0;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.hfov = clamp(this.hfov * Math.exp(e.deltaY * 0.001), 45, 110);
        this.applyView();
      },
      { passive: false },
    );
  }

  private currentPinch() {
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  }

  dispose() {
    this.resizeObs.disconnect();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

/** Radialer Schein für die Schalen: die Reflexion des inneren LED-Rings in der Metallschale. */
function discGlowTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  // Hell um den inneren LED-Ring (ca. ein Viertel des Radius), nach außen weich auslaufend,
  // am Rand ein leichter Glanz der Schalenkante.
  grad.addColorStop(0, 'rgba(255,255,255,0.3)');
  grad.addColorStop(0.17, 'rgba(255,255,255,0.75)');
  grad.addColorStop(0.27, 'rgba(255,255,255,1)');
  grad.addColorStop(0.42, 'rgba(255,255,255,0.5)');
  grad.addColorStop(0.72, 'rgba(255,255,255,0.18)');
  grad.addColorStop(0.92, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new CanvasTexture(c);
}
