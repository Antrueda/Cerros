import * as THREE from 'three';
import type { AvatarState } from './avatar';
import { Neighbor } from './hordeCast';
import { look } from './npc';
import { CARAVAN, type StreetEvent, type StreetKind } from './street';

const NUBIA = look(
  'nubia', 'f',
  { skinTone: '#8a5a3c', eyeColor: '#2e1c12', hairStyle: 'recogido_alto', hairColor: '#2b2320', faceShape: 'redonda', heightCm: 163, build: 'robusta' },
  { top: 'manga_larga', topColor: '#8c3f5a', outer: 'chaleco', outerColor: '#c46a1e', legsColor: '#2f3a48', shoes: 'botas', hat: 'gorra', hatColor: '#2d5a4a' },
  { infected: false, age: 0.55, face: { cheek: 0.5 } },
);
const WILSON = look(
  'wilson', 'm',
  { skinTone: '#6b442c', eyeColor: '#2a1a10', hairStyle: 'rapado_militar', hairColor: '#171210', faceShape: 'alargada', heightCm: 178, build: 'atletica' },
  { top: 'camiseta', topColor: '#4d6a78', outer: 'chaqueta', outerColor: '#4a4030', legsColor: '#3b3a34', shoes: 'tenis', shoesColor: '#a8a296' },
  { infected: false, pack: true, beard: 0.5 },
);
const CAMILO = look(
  'camilo', 'm',
  { skinTone: '#c08d68', eyeColor: '#4a3018', hairStyle: 'corto_tactico', hairColor: '#2b1d14', faceShape: 'ovalada', heightCm: 172, build: 'delgada' },
  { top: 'camiseta', topColor: '#b58a2e', legsColor: '#3d4654', shoes: 'tenis', shoesColor: '#d0cabd' },
  { infected: false, pack: true },
);
const PAOLA = look(
  'paola', 'f',
  { skinTone: '#9c6746', eyeColor: '#3a2415', hairStyle: 'largo_lacio', hairColor: '#1d1512', faceShape: 'corazon', heightCm: 165 },
  { top: 'manga_larga', topColor: '#4f7a68', legsColor: '#33363d', shoes: 'tenis', shoesColor: '#b7afa0' },
  { infected: false },
);

const mat = (color: number, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...more });
const part = (to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  to.add(o);
  return o;
};

/** La zorra de las recicladoras de Bogotá: plataforma de madera con cartón, llantas de carro y dos varas. Mira a +z. */
function buildZorra() {
  const g = new THREE.Group();
  const wood = mat(0x7a5634);
  const board = mat(0xa9814f);
  const tyre = mat(0x1d1d1e);
  const rim = mat(0x8f9392, { metalness: 0.6, roughness: 0.5 });
  part(g, new THREE.BoxGeometry(1.15, 0.08, 1.9), wood, 0, 0.62, 0);
  for (const s of [-1, 1]) {
    part(g, new THREE.BoxGeometry(0.06, 0.06, 3.3), wood, s * 0.42, 0.72, 0.75);
    part(g, new THREE.BoxGeometry(0.05, 0.62, 1.86), wood, s * 0.56, 0.95, 0);
  }
  part(g, new THREE.BoxGeometry(0.9, 0.05, 0.05), wood, 0, 0.86, 2.36);
  const wheels = [-1, 1].map((s) => {
    const w = new THREE.Group();
    w.position.set(s * 0.68, 0.34, -0.1);
    part(w, new THREE.CylinderGeometry(0.34, 0.34, 0.16, 18).rotateZ(Math.PI / 2), tyre, 0, 0, 0);
    part(w, new THREE.CylinderGeometry(0.19, 0.19, 0.17, 6).rotateZ(Math.PI / 2), rim, 0, 0, 0);
    g.add(w);
    return w;
  });
  // La carga: cartón atado, costales y una bandera para que la vean de lejos.
  const load: Array<[number, number, number, number, number, number, THREE.Material]> = [
    [0.95, 0.5, 0.7, 0, 0.92, -0.5, board], [0.8, 0.42, 0.6, 0.05, 1.37, -0.5, board], [0.5, 0.45, 0.5, -0.24, 0.89, 0.25, mat(0x8a7a58)],
    [0.45, 0.55, 0.45, 0.28, 0.94, 0.3, mat(0xb9b2a0)], [0.9, 0.2, 0.45, 0, 1.7, -0.5, mat(0x35597a)],
  ];
  load.forEach(([w, h, d, x, y, z, m], i) => { part(g, new THREE.BoxGeometry(w, h, d), m, x, y, z).rotation.y = (i % 3 - 1) * 0.09; });
  part(g, new THREE.CylinderGeometry(0.018, 0.018, 1.9, 6), rim, -0.5, 1.85, -0.85);
  const flag = mat(0xf0a030, { emissive: 0xc06a10, emissiveIntensity: 0.7, side: THREE.DoubleSide });
  part(g, new THREE.PlaneGeometry(0.62, 0.36), flag, -0.18, 2.58, -0.85);
  return { g, wheels };
}

/** Caja de luz de la calle: gabinete, palanca y un bombillo que avisa. */
function buildBox() {
  const g = new THREE.Group();
  part(g, new THREE.BoxGeometry(0.52, 1.25, 0.3), mat(0x66736b, { metalness: 0.4, roughness: 0.6 }), 0, 0.63, 0);
  part(g, new THREE.BoxGeometry(0.42, 0.7, 0.03), mat(0x39423d, { metalness: 0.4 }), 0, 0.78, 0.16);
  part(g, new THREE.BoxGeometry(0.06, 0.24, 0.09), mat(0xb0342a), 0.1, 0.8, 0.2);
  const lamp = mat(0xffd060, { emissive: 0xffa020, emissiveIntensity: 2 });
  part(g, new THREE.SphereGeometry(0.09, 12, 10), lamp, 0, 1.33, 0);
  return { g, lamp };
}

/** Boca de alcantarilla abierta, con la tapa corrida a un lado. */
function buildHole() {
  const g = new THREE.Group();
  const pit = part(g, new THREE.CircleGeometry(0.5, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x050505 }), 0, 0.045, 0);
  pit.castShadow = false;
  const lid = part(g, new THREE.CylinderGeometry(0.52, 0.52, 0.06, 22), mat(0x45423d, { metalness: 0.5, roughness: 0.7 }), 0, 0.07, 0);
  g.visible = false;
  return { g, pit, lid };
}

/** Lo que se ve de los sucesos de la calle. */
export class StreetCast {
  readonly group = new THREE.Group();
  private readonly nubia = new Neighbor(NUBIA);
  private readonly wilson = new Neighbor(WILSON);
  private readonly lost = [new Neighbor(CAMILO), new Neighbor(PAOLA)];
  private readonly zorra = buildZorra();
  private readonly box = buildBox();
  private readonly holes = [buildHole(), buildHole()];
  /** Dónde va el compañero y la zorra: siguen la huella de quien hala. */
  private readonly tail = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly cart = { x: 0, z: 0 };
  private seen = -1;

  constructor() {
    this.zorra.g.visible = this.box.g.visible = false;
    this.group.add(this.nubia.root, this.wilson.root, ...this.lost.map((p) => p.root), this.zorra.g, this.box.g, ...this.holes.map((h) => h.g));
  }

  load(kind: StreetKind, n: number) {
    if (kind === 'caravana') { this.nubia.load(); this.wilson.load(); }
    if (kind === 'rescate') this.lost[n % 2].load();
  }

  hurt(e: StreetEvent, x: number, z: number) {
    (e.kind === 'caravana' ? this.nubia : this.lost[e.n % 2]).hurt(x, z);
  }

  update(dt: number, time: number, e: StreetEvent | null, px: number, pz: number, ground: AvatarState['ground'], floor: (x: number, z: number) => number) {
    const fresh = e !== null && e.n !== this.seen;
    if (e) this.seen = e.n;
    if (e && fresh) this.load(e.kind, e.n);
    const van = e?.kind === 'caravana' ? e.who : null;
    this.nubia.update(dt, van, px, pz, ground, van?.state === 'salvo' ? 'Idle_Talking_Loop' : null);
    this.zorra.g.visible = Boolean(van);
    if (van) {
      const at = this.nubia.root.position;
      if (fresh) Object.assign(this.cart, { x: at.x - Math.sin(van.yaw) * CARAVAN.trail, z: at.z - Math.cos(van.yaw) * CARAVAN.trail });
      if (fresh) Object.assign(this.tail, { x: at.x - Math.sin(van.yaw) * 3.4, z: at.z - Math.cos(van.yaw) * 3.4 });
      // Cada uno queda a su distancia del de adelante, como un remolque.
      const tow = (who: { x: number; z: number }, head: { x: number; z: number }, long: number) => {
        const d = Math.hypot(who.x - head.x, who.z - head.z) || 1;
        const [x, z] = [head.x + ((who.x - head.x) / d) * long, head.z + ((who.z - head.z) / d) * long];
        const went = Math.hypot(x - who.x, z - who.z);
        who.x = x;
        who.z = z;
        return went;
      };
      const went = van.state === 'muerto' ? 0 : tow(this.cart, at, CARAVAN.trail);
      const face = Math.atan2(at.x - this.cart.x, at.z - this.cart.z);
      this.zorra.g.position.set(this.cart.x, floor(this.cart.x, this.cart.z), this.cart.z);
      this.zorra.g.rotation.y = face;
      for (const w of this.zorra.wheels) w.rotation.x += went / 0.34;
      tow(this.tail, this.cart, 1.9);
      this.tail.y = floor(this.tail.x, this.tail.z);
      this.tail.yaw = Math.atan2(this.cart.x - this.tail.x, this.cart.z - this.tail.z);
    }
    this.wilson.update(dt, van && { ...this.tail, state: van.state === 'muerto' ? 'oculto' : van.state }, px, pz, ground, van?.state === 'salvo' ? 'Idle_FoldArms_Loop' : null);
    this.lost.forEach((p, i) => {
      const c = e?.kind === 'rescate' && e.n % 2 === i ? e.who : null;
      p.update(dt, c, px, pz, ground, c?.state === 'salvo' ? 'Idle_Talking_Loop' : null);
    });
    const box = e?.kind === 'apagon' ? e.box : null;
    this.box.g.visible = Boolean(box);
    if (box && e) {
      this.box.g.position.set(box.x, box.y, box.z);
      this.box.lamp.emissiveIntensity = e.done ? 2.4 : Math.sin(time * 7) > 0 ? 3 : 0.1;
    }
    this.holes.forEach((h, i) => {
      const at = e?.kind === 'alcantarilla' ? e.holes[i] : undefined;
      h.g.visible = Boolean(at);
      if (!at || !e) return;
      h.g.position.set(at[0], floor(at[0], at[1]), at[1]);
      h.pit.visible = e.sprung;
      const k = e.sprung ? Math.min(1, h.lid.position.x / 0.95 + dt * 5) : 0;
      const shake = e.sprung ? 0 : Math.max(0, Math.sin(time * 5 + i * 2)) * Math.abs(Math.sin(time * 47 + i));
      h.lid.position.set(k * 0.95, 0.07 + Math.sin(k * Math.PI) * 0.35 + shake * 0.09, 0);
      h.lid.rotation.z = shake * 0.12 - Math.sin(k * Math.PI) * 0.7;
    });
  }

  dispose() {
    for (const p of [this.nubia, this.wilson, ...this.lost]) p.dispose();
    this.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); });
    this.group.removeFromParent();
  }
}
