import * as THREE from 'three';
import { STANDING } from './avatar';
import { Neighbor } from './hordeCast';
import { look } from './npc';
import { ring } from './people';
import { chapter, MAST, neighbors, PIECE_LIST, PIECES, pieceOut, RADIO, type Ending } from './story';
import { car } from './traffic';
import type { CivilState } from './hordes';
import type { DistrictId } from './types';
import { loadVehicles, type VehicleVisual } from './vehicles';

const mat = (color: number, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...more });
const glow = (color: number, k = 2) => mat(color, { emissive: color, emissiveIntensity: k });
const part = (to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  to.add(o);
  return o;
};
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const can = (r: number, h: number, top = r) => new THREE.CylinderGeometry(top, r, h, 12);

function buildCrystal() {
  const g = new THREE.Group();
  part(g, box(0.4, 0.06, 0.3), mat(0x3a3f3c, { metalness: 0.5 }), 0, 0.03, 0);
  part(g, can(0.09, 0.26), mat(0xa9b3b0, { metalness: 0.7, roughness: 0.35 }), 0, 0.19, 0);
  part(g, new THREE.OctahedronGeometry(0.11), glow(0x8fe3ff, 1.6), 0, 0.42, 0);
  return g;
}
function buildAmp() {
  const g = new THREE.Group();
  part(g, box(0.62, 0.3, 0.42), mat(0x4b5a4e, { metalness: 0.4 }), 0, 0.15, 0);
  for (const x of [-0.18, 0, 0.18]) part(g, can(0.05, 0.16, 0.04), glow(0xffa64a, 1.4), x, 0.38, -0.06);
  part(g, box(0.5, 0.1, 0.02), glow(0xffd98a, 0.8), 0, 0.17, 0.215);
  return g;
}
function buildBatteries() {
  const g = new THREE.Group();
  for (const x of [-0.24, 0.24]) {
    part(g, box(0.42, 0.36, 0.34), mat(0x24282b), x, 0.18, 0);
    part(g, box(0.43, 0.06, 0.35), mat(0xc9622a), x, 0.3, 0);
    for (const s of [-1, 1]) part(g, can(0.025, 0.07), mat(0xb9a26a, { metalness: 0.8 }), x + s * 0.12, 0.39, 0);
  }
  return g;
}
const MADE = { centro: buildCrystal, chapinero: buildAmp, bolivar: buildBatteries };

function buildRadio() {
  const g = new THREE.Group();
  const wood = mat(0x6d4d30, { roughness: 0.9 });
  part(g, box(1.3, 0.05, 0.6), wood, 0, 0.76, 0);
  for (const x of [-0.58, 0.58]) for (const z of [-0.24, 0.24]) part(g, box(0.06, 0.74, 0.06), wood, x, 0.37, z);
  part(g, box(0.78, 0.4, 0.36), mat(0x39443c, { metalness: 0.4 }), -0.14, 0.99, 0.03);
  for (const x of [-0.4, -0.24]) part(g, can(0.045, 0.04).rotateX(Math.PI / 2), mat(0x15181a), x, 0.9, -0.17);
  const dial = glow(0xffc864, 1.4);
  part(g, box(0.36, 0.12, 0.02), dial, 0, 1.07, -0.16);
  part(g, can(0.035, 0.12), mat(0x1c1f21), 0.42, 0.85, -0.05);
  part(g, can(0.012, 1.5), mat(0x8d9492, { metalness: 0.7 }), 0.18, 1.9, 0.1);
  const aro = ring();
  aro.position.z = -0.95;
  g.add(aro);
  return { g, dial, aro };
}

/** Torre de varillas con tres puestos para las piezas y una luz roja arriba. */
function buildMast() {
  const g = new THREE.Group();
  const steel = mat(0x8a918e, { metalness: 0.6, roughness: 0.5 });
  const red = mat(0xa83a2c, { metalness: 0.3 });
  part(g, box(1.3, 0.25, 1.3), mat(0x77736a, { roughness: 0.95 }), 0, 0.12, 0);
  const legs = [0, 1, 2].map((i) => (i / 3) * Math.PI * 2);
  const at = (a: number, y: number) => { const r = 0.42 - y * 0.028; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); };
  const bar = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) => {
    const o = part(g, can(r, a.distanceTo(b)), m, 0, 0, 0);
    o.position.copy(a).lerp(b, 0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  };
  for (const a of legs) bar(at(a, 0.2), at(a, 11), 0.035, steel);
  for (let k = 0; k < 9; k++) legs.forEach((a, i) => bar(at(a, 0.4 + k * 1.17), at(legs[(i + 1) % 3], 1.57 + k * 1.17), 0.016, k % 3 === 1 ? red : steel));
  for (const y of [8, 9, 10]) part(g, box(2.1 - (y - 8) * 0.45, 0.04, 0.04), steel, 0, y, 0);
  const lamp = mat(0x4a1510, { emissive: 0xff2a18, emissiveIntensity: 0 });
  part(g, new THREE.SphereGeometry(0.16, 12, 10), lamp, 0, 11.15, 0);
  const shelf = mat(0x4b524e, { metalness: 0.5 });
  const sets = PIECE_LIST.map((d, i) => {
    const s = new THREE.Group();
    s.position.set((i - 1) * 0.72, 0.62, 0.78);
    part(g, box(0.66, 0.04, 0.46), shelf, (i - 1) * 0.72, 0.6, 0.78);
    s.add(MADE[d]());
    s.scale.setScalar(0.8);
    g.add(s);
    return s;
  });
  for (const x of [-0.95, 0.95]) part(g, box(0.05, 0.6, 0.4), shelf, x, 0.3, 0.78);
  const aro = ring();
  aro.position.z = 1.9;
  g.add(aro);
  return { g, lamp, sets, aro };
}

/** Quienes llegan de los otros barrios al final. */
const ARRIVALS = [
  look('final_1', 'f', { skinTone: '#8a5a3c', hairStyle: 'largo_lacio', hairColor: '#1d1512', heightCm: 164 }, { top: 'manga_larga', topColor: '#40627a', legsColor: '#2f333a', shoes: 'tenis' }, { infected: false, pack: true }),
  look('final_2', 'm', { skinTone: '#b9835c', hairStyle: 'corto_tactico', hairColor: '#4a4038', heightCm: 172 }, { top: 'manga_larga', topColor: '#7b6a3c', outer: 'chaqueta', outerColor: '#4a3a2c', legsColor: '#33363d' }, { infected: false, age: 0.8, beard: 0.6 }),
  look('final_3', 'm', { skinTone: '#5f3b26', hairStyle: 'rapado_militar', hairColor: '#120d0b', heightCm: 180, build: 'atletica' }, { topColor: '#9a3f35', legsColor: '#2b333d', shoes: 'tenis' }, { infected: false, pack: true }),
];
/** Dónde espera cada vecino junto al convoy, o hasta dónde llega quien viene caminando. */
const WAITING = [[-1.6, 9.2], [1.4, 9.4], [0.9, 8.3], [-3.4, 9], [3, 9.1], [-5, 9.2], [2.2, 8], [1.6, 7.2]] as const;

class EndingScene {
  readonly group = new THREE.Group();
  private readonly folk: Array<{ of: Neighbor; c: Pick<CivilState, 'x' | 'y' | 'z' | 'yaw' | 'state'>; to: readonly [number, number] }> = [];
  private trucks: VehicleVisual | null = null;
  private readonly bulbs: THREE.MeshStandardMaterial[] = [];
  private gone = false;
  private t = 0;

  constructor(private readonly kind: Ending, done: ReadonlySet<string>) {
    const mine = neighbors(done);
    mine.forEach((s, i) => this.add(s.look, WAITING[i][0], WAITING[i][1], WAITING[i]));
    if (kind === 'rescate') {
      const park = [car('final_buseta', 'micruss', -4, 6.3, 1, '#c9c2ae'), car('final_escolta', 'logan', -11, 6.1, 1, '#4d5a3c')];
      void loadVehicles(park).then((v) => { if (this.gone) return v.dispose(); this.trucks = v; this.group.add(v.group); }).catch((err) => console.warn('No llegó el convoy', err));
      const beam = glow(0xfff1c8, 4);
      for (const o of park) for (const s of [-1, 1]) part(this.group, new THREE.SphereGeometry(0.12, 10, 8), beam, o.x + o.w / 2 + 0.02, 0.8, o.z + s * (o.d / 2 - 0.35)).castShadow = false;
    } else {
      [...ARRIVALS, ...ARRIVALS].forEach((l, i) => this.add(l, -8 - i * 1.7, 4.6 + (i % 3) * 1.3, [-1.2 - i * 1.25, 5.4 + (i % 3) * 1.2]));
      // Bombillos del portón a la calle: ya no hay que esconderse.
      for (const [a, b] of [[-10.5, -3.6], [3.6, 10.5], [-3.6, 3.6]]) for (let i = 0; i <= 7; i++) {
        const k = i / 7;
        const m = glow([0xffc864, 0xff9a5a, 0xffe2a0][i % 3], 2.4);
        this.bulbs.push(m);
        part(this.group, new THREE.SphereGeometry(0.075, 8, 6), m, a + (b - a) * k, 3.5 - Math.sin(k * Math.PI) * 0.55, 11.35).castShadow = false;
      }
    }
  }

  private add(face: ConstructorParameters<typeof Neighbor>[0], x: number, z: number, to: readonly [number, number]) {
    const of = new Neighbor(face);
    of.load();
    this.group.add(of.root);
    this.folk.push({ of, to, c: { x, y: 0, z, yaw: this.kind === 'rescate' ? Math.PI : 0, state: 'sigue' } });
  }

  update(dt: number) {
    this.t += dt;
    for (const { of, c, to } of this.folk) {
      const d = Math.hypot(to[0] - c.x, to[1] - c.z);
      if (d > 0.1) {
        const step = Math.min(d, 1.5 * dt);
        c.yaw = Math.atan2(to[0] - c.x, to[1] - c.z);
        c.x += Math.sin(c.yaw) * step;
        c.z += Math.cos(c.yaw) * step;
      }
      of.update(dt, c, c.x, c.z, STANDING.ground);
    }
    this.bulbs.forEach((m, i) => { m.emissiveIntensity = 2.3 + 0.5 * Math.sin(this.t * 2 + i * 1.7); });
  }

  dispose() {
    this.gone = true;
    for (const f of this.folk) f.of.dispose();
    this.trucks?.dispose();
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); for (const x of [m.material].flat()) x.dispose(); } });
    this.group.removeFromParent();
  }
}

/** Lo que se ve de la historia: el radio, las piezas, la antena y el final. */
export class StoryCast {
  readonly group = new THREE.Group();
  private readonly radio = buildRadio();
  private readonly mast = buildMast();
  private readonly pieces = PIECE_LIST.map((d) => {
    const g = new THREE.Group();
    const { x, y, z } = PIECES[d].at;
    g.position.set(x, y, z);
    // Sobre una caja, para que se vea de lejos.
    part(g, box(0.9, 0.5, 0.6), mat(0x6b4a2c, { roughness: 0.9 }), 0, 0.25, 0);
    const thing = MADE[d]();
    thing.position.y = 0.5;
    g.add(thing, ring());
    return { d, g };
  });
  private scene: EndingScene | null = null;

  constructor() {
    this.radio.g.position.set(RADIO.x, 0, RADIO.z);
    this.mast.g.position.set(MAST.x, MAST.y, MAST.z);
    this.mast.g.rotation.y = Math.PI / 2;
    this.group.add(this.radio.g, this.mast.g, ...this.pieces.map((p) => p.g));
  }

  /** `on`: a qué altura va el dial, según se hable, se transmita o esté caído. */
  update(dt: number, time: number, d: DistrictId, done: ReadonlySet<string>, story: boolean, on: 'nada' | 'aire' | 'caido') {
    const c = chapter(done);
    const pulse = 1 + 0.08 * Math.sin(time * 3);
    this.radio.g.visible = d === 'centro';
    this.radio.dial.emissiveIntensity = on === 'aire' ? 2.4 + Math.sin(time * 11) * 0.6 : on === 'caido' ? (time % 0.7 < 0.35 ? 3 : 0) : story && c === 'voz' ? 1.4 + Math.sin(time * 6) : 1;
    this.radio.aro.visible = story && (on === 'caido' || (on === 'nada' && (c === 'voz' || c === 'noche' || c === 'decidir')));
    this.radio.aro.scale.setScalar(pulse);
    this.mast.g.visible = d === 'monserrate';
    const up = done.has('his_antena');
    for (const s of this.mast.sets) s.visible = up;
    this.mast.lamp.emissiveIntensity = up ? (time % 1.6 < 0.8 ? 3.4 : 0.4) : 0;
    this.mast.aro.visible = story && c === 'antena';
    this.mast.aro.scale.setScalar(pulse);
    for (const p of this.pieces) {
      p.g.visible = story && p.d === d && pieceOut(d, done);
      p.g.children[2].scale.setScalar(pulse);
    }
    this.scene?.update(dt);
  }

  stage(kind: Ending | null, done: ReadonlySet<string>) {
    this.scene?.dispose();
    this.scene = kind ? new EndingScene(kind, done) : null;
    if (this.scene) this.group.add(this.scene.group);
  }

  dispose() {
    this.stage(null, new Set());
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    this.group.removeFromParent();
  }
}
