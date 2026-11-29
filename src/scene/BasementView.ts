import {
  AmbientLight,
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
import { DJ_TABLE, ROOM, STRIP } from '../config/basement';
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
const DEFAULT_VIEW = {
  position: new Vector3(0.1, 2.2, ROOM.depth - 0.1),
  target: new Vector3(ROOM.width - 1.1, 1.25, 1.1),
  /** Horizontaler Blickwinkel in Grad – bleibt bei jeder Fenstergröße gleich. */
  hfov: 106,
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
  private groupSize: number;
  private yaw = 0;
  private pitch = 0;
  private hfov = DEFAULT_VIEW.hfov;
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
  }

  render() {
    this.composer.render();
  }

  resetView() {
    this.yaw = 0;
    this.pitch = 0;
    this.hfov = DEFAULT_VIEW.hfov;
    this.applyView();
  }

  private applyView() {
    const { position, target } = DEFAULT_VIEW;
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
    const vfov = (2 * Math.atan(Math.tan(half) / this.camera.aspect) * 180) / Math.PI;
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
