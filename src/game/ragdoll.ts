import * as THREE from 'three';
import type { Fall } from './falls';

/** Piso bajo un punto, sin contar lo que queda más arriba de la rodilla de `y`. */
export type Ground = (x: number, z: number, y: number) => number;
/** Saca de los muros un punto de radio `r`. */
export type Walls = (x: number, z: number, y: number, r: number) => { x: number; z: number };

/** Puntos del cuerpo: el hueso que los ubica y su grosor en metros. */
const POINTS = [
  ['thigh_l', 0.1], ['thigh_r', 0.1], ['upperarm_l', 0.085], ['upperarm_r', 0.085], ['neck_01', 0.075], ['cabeza', 0.095],
  ['lowerarm_l', 0.045], ['lowerarm_r', 0.045], ['hand_l', 0.035], ['hand_r', 0.035],
  ['calf_l', 0.06], ['calf_r', 0.06], ['foot_l', 0.05], ['foot_r', 0.05], ['ball_l', 0.025], ['ball_r', 0.025],
] as const;
type Point = (typeof POINTS)[number][0];
const at = Object.fromEntries(POINTS.map(([n], i) => [n, i])) as Record<Point, number>;

/** Distancias entre puntos: [a, b, mínimo, máximo] como parte de la que tienen al morir o, con `span`, del miembro estirado. */
const LINKS: Array<[Point, Point, number, number]> = [
  // Torso: una sola pieza que se dobla un poco.
  ['thigh_l', 'thigh_r', 1, 1], ['upperarm_l', 'upperarm_r', 0.97, 1.03],
  ['thigh_l', 'upperarm_l', 0.88, 1.04], ['thigh_r', 'upperarm_r', 0.88, 1.04], ['thigh_l', 'upperarm_r', 0.92, 1.05], ['thigh_r', 'upperarm_l', 0.92, 1.05],
  ['neck_01', 'upperarm_l', 1, 1], ['neck_01', 'upperarm_r', 1, 1], ['neck_01', 'thigh_l', 0.92, 1.03], ['neck_01', 'thigh_r', 0.92, 1.03],
  ['cabeza', 'neck_01', 1, 1],
  ['upperarm_l', 'lowerarm_l', 1, 1], ['lowerarm_l', 'hand_l', 1, 1], ['upperarm_r', 'lowerarm_r', 1, 1], ['lowerarm_r', 'hand_r', 1, 1],
  ['thigh_l', 'calf_l', 1, 1], ['calf_l', 'foot_l', 1, 1], ['thigh_r', 'calf_r', 1, 1], ['calf_r', 'foot_r', 1, 1],
  ['foot_l', 'ball_l', 1, 1], ['foot_r', 'ball_r', 1, 1],
];
/** Lo que no se puede acercar más: [a, b, metros]. Evita que un miembro se pliegue del todo o se meta en el cuerpo. */
const APART: Array<[Point, Point, number]> = [
  ['upperarm_l', 'hand_l', 0.2], ['upperarm_r', 'hand_r', 0.2], ['thigh_l', 'foot_l', 0.34], ['thigh_r', 'foot_r', 0.34],
  ['calf_l', 'calf_r', 0.13], ['foot_l', 'foot_r', 0.11], ['calf_l', 'ball_l', 0.4], ['calf_r', 'ball_r', 0.4],
  ['cabeza', 'upperarm_l', 0.2], ['cabeza', 'upperarm_r', 0.2], ['cabeza', 'hand_l', 0.14], ['cabeza', 'hand_r', 0.14],
  ['lowerarm_l', 'thigh_l', 0.17], ['lowerarm_r', 'thigh_r', 0.17], ['hand_l', 'thigh_l', 0.15], ['hand_r', 'thigh_r', 0.15],
  ['lowerarm_l', 'neck_01', 0.2], ['lowerarm_r', 'neck_01', 0.2],
];
/** Miembros que doblan hacia un solo lado: rodillas adelante (+1) y codos atrás (-1). */
const HINGES: Array<[Point, Point, Point, 1 | -1]> = [
  ['thigh_l', 'calf_l', 'foot_l', 1], ['thigh_r', 'calf_r', 'foot_r', 1], ['upperarm_l', 'lowerarm_l', 'hand_l', -1], ['upperarm_r', 'lowerarm_r', 'hand_r', -1],
];
const STEP = 1 / 90;
const GRAVITY = 9.8;

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();

/** Un cuerpo sin fuerza: puntos unidos por distancias, que caen, chocan con el piso y los muros y se quedan quietos. */
export class Ragdoll {
  readonly pos: THREE.Vector3[];
  private last: THREE.Vector3[];
  private links: Array<[number, number, number, number]>;
  private floor: number[] = POINTS.map(() => 0);
  private rest = 0;
  private time = 0;
  private spare = 0;
  /** Grosor del morral: boca arriba, los hombros quedan sobre él. */
  hump = 0;
  /** El golpe más fuerte contra el piso en este cuadro, de 0 a 1. */
  thud = 0;
  /** Cuando deja de moverse ya no se calcula. */
  asleep = false;

  /** `size`: altura del personaje respecto a la normal; `vel`: la velocidad que llevaba. */
  constructor(from: Record<Point, THREE.Vector3>, private size: number, fall: Fall, vel: { x: number; z: number }) {
    this.pos = POINTS.map(([n]) => from[n].clone());
    this.links = LINKS.map(([a, b, lo, hi]) => {
      const d = from[a].distanceTo(from[b]);
      return [at[a], at[b], d * lo, d * hi];
    });
    const feet = Math.min(...this.pos.map((p) => p.y));
    const tall = Math.max(0.4, from.neck_01.y - feet);
    this.last = this.pos.map((p) => {
      // Arriba recibe el golpe; los pies se quedan.
      const high = THREE.MathUtils.clamp((p.y - feet) / tall, 0, 1.15);
      const push = (1.8 + 4.4 * fall.power) * high * high;
      const v = _a.set(vel.x * 0.8 + fall.x * push, (0.2 + 2.1 * fall.power) * high, vel.z * 0.8 + fall.z * push);
      return p.clone().addScaledVector(v, -STEP);
    });
  }

  step(dt: number, ground: Ground, walls?: Walls) {
    if (this.asleep) return;
    this.time += dt;
    // El piso y los muros se consultan una vez por cuadro.
    const load = this.hump * Math.max(0, this.front(_a).y) * this.size;
    this.pos.forEach((p, i) => {
      const r = POINTS[i][1] * this.size;
      if (walls) {
        const out = walls(p.x, p.z, p.y, r);
        if (out.x !== p.x || out.z !== p.z) {
          p.x = this.last[i].x = out.x;
          p.z = this.last[i].z = out.z;
        }
      }
      this.floor[i] = ground(p.x, p.z, p.y - 0.3) + r + (i >= at.upperarm_l && i <= at.neck_01 ? load : 0);
    });
    this.spare = Math.min(this.spare + dt, STEP * 6);
    let moved = 0;
    this.thud = 0;
    while (this.spare >= STEP) {
      this.spare -= STEP;
      moved = Math.max(moved, this.tick());
    }
    this.rest = moved < 0.12 * STEP ? this.rest + dt : 0;
    this.asleep = this.rest > 0.35 || this.time > 4;
  }

  private tick(): number {
    const { pos, last, floor } = this;
    let fastest = 0;
    for (let i = 0; i < pos.length; i++) {
      const p = pos[i];
      const v = _a.subVectors(p, last[i]);
      const held = p.y <= floor[i] + 0.004;
      if (held) { v.x *= 0.8; v.z *= 0.8; } else v.multiplyScalar(0.997);
      v.clampLength(0, 9 * STEP);
      fastest = Math.max(fastest, v.length());
      last[i].copy(p);
      p.add(v);
      p.y -= GRAVITY * STEP * STEP;
    }
    for (let i = 0; i < pos.length; i++) {
      const drop = (last[i].y - pos[i].y) / STEP;
      // El tronco y la cabeza pesan más que los brazos.
      if (drop > 1.1 && pos[i].y < floor[i] && last[i].y > floor[i] + 0.002) this.thud = Math.max(this.thud, Math.min(1, (drop / 5) * (i < 6 ? 1 : 0.45)));
    }
    for (let it = 0; it < 8; it++) {
      for (const [a, b, lo, hi] of this.links) this.keep(a, b, lo, hi);
      for (const [a, b, d] of APART) this.keep(at[a], at[b], d * this.size, Infinity);
      this.bend();
      for (let i = 0; i < pos.length; i++) if (pos[i].y < floor[i]) {
        pos[i].y = floor[i];
        // Sin rebote: el cuerpo es pesado.
        last[i].y = Math.max(last[i].y, pos[i].y - 0.0004);
      }
    }
    return fastest;
  }

  private keep(a: number, b: number, lo: number, hi: number) {
    const [p, q] = [this.pos[a], this.pos[b]];
    const d = p.distanceTo(q);
    const want = d < lo ? lo : d > hi ? hi : d;
    if (want === d || d < 1e-5) return;
    _b.subVectors(q, p).multiplyScalar((d - want) / d / 2);
    p.add(_b);
    q.sub(_b);
  }

  /** Hacia dónde mira el pecho. */
  private front(out: THREE.Vector3) {
    const p = this.pos;
    _b.copy(p[at.thigh_l]).sub(p[at.thigh_r]).add(p[at.upperarm_l]).sub(p[at.upperarm_r]);
    _c.copy(p[at.neck_01]).multiplyScalar(2).sub(p[at.thigh_l]).sub(p[at.thigh_r]);
    return out.crossVectors(_b, _c).normalize();
  }

  private bend() {
    const f = this.front(_a);
    for (const [root, mid, tip, way] of HINGES) {
      const [A, M, B] = [this.pos[at[root]], this.pos[at[mid]], this.pos[at[tip]]];
      const wrong = -way * (_b.copy(A).add(B).multiplyScalar(-0.5).add(M).dot(f)) + 0.01;
      if (wrong <= 0) continue;
      M.addScaledVector(f, way * wrong * 0.3);
      A.addScaledVector(f, -way * wrong * 0.1);
      B.addScaledVector(f, -way * wrong * 0.15);
    }
  }

  point(n: Point) {
    return this.pos[at[n]];
  }

  /** Ejes de la cadera o de los hombros: izquierda, arriba y adelante. */
  frame(part: 'cadera' | 'pecho', out: THREE.Quaternion) {
    const p = this.pos;
    const [l, r] = part === 'cadera' ? [p[at.thigh_l], p[at.thigh_r]] : [p[at.upperarm_l], p[at.upperarm_r]];
    _b.subVectors(l, r).normalize();
    _c.copy(p[at.neck_01]).addScaledVector(p[at.thigh_l], -0.5).addScaledVector(p[at.thigh_r], -0.5);
    _c.addScaledVector(_b, -_c.dot(_b)).normalize();
    return out.setFromRotationMatrix(_m.makeBasis(_b, _c, _a.crossVectors(_b, _c)));
  }
}

/** Huesos que siguen una línea entre dos puntos. */
const LIMBS: Array<[string, Point, Point]> = (['l', 'r'] as const).flatMap((s): Array<[string, Point, Point]> => [
  [`upperarm_${s}`, `upperarm_${s}`, `lowerarm_${s}`], [`lowerarm_${s}`, `lowerarm_${s}`, `hand_${s}`],
  [`thigh_${s}`, `thigh_${s}`, `calf_${s}`], [`calf_${s}`, `calf_${s}`, `foot_${s}`], [`foot_${s}`, `foot_${s}`, `ball_${s}`],
]);

/** Une los puntos con el esqueleto: parte de la pose que tenga y de ahí en adelante manda la caída. */
export class LimpBody {
  readonly doll: Ragdoll;
  private turn = new Map<string, THREE.Quaternion>();
  private dir = new Map<string, THREE.Vector3>();
  private was = { cadera: new THREE.Quaternion(), pecho: new THREE.Quaternion() };
  private hang = new THREE.Vector3();

  constructor(private bones: Record<string, THREE.Object3D>, private size: number, fall: Fall, vel: { x: number; z: number }) {
    bones.pelvis.parent!.updateWorldMatrix(true, true);
    const from = Object.fromEntries(POINTS.map(([n]) => [n, n === 'cabeza' ? new THREE.Vector3(0, 0.11, 0.02).applyMatrix4(bones.Head.matrixWorld) : bones[n].getWorldPosition(new THREE.Vector3())])) as Record<Point, THREE.Vector3>;
    this.doll = new Ragdoll(from, size, fall, vel);
    for (const n of ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', ...LIMBS.map(([b]) => b)]) this.turn.set(n, bones[n].getWorldQuaternion(new THREE.Quaternion()));
    for (const [n, a, b] of [...LIMBS, ['Head', 'neck_01', 'cabeza'] as [string, Point, Point]]) this.dir.set(n, from[b].clone().sub(from[a]).normalize());
    this.doll.frame('cadera', this.was.cadera).invert();
    this.doll.frame('pecho', this.was.pecho).invert();
    // De la cadera al punto medio de los muslos, en ejes de la cadera.
    this.hang.copy(from.thigh_l).add(from.thigh_r).multiplyScalar(0.5).sub(bones.pelvis.getWorldPosition(_a)).applyQuaternion(_q.copy(this.turn.get('pelvis')!).invert());
  }

  update(dt: number, ground: Ground, walls?: Walls) {
    if (this.doll.asleep) return;
    this.doll.step(dt, ground, walls);
    const hips = this.doll.frame('cadera', new THREE.Quaternion()).multiply(this.was.cadera);
    const chest = this.doll.frame('pecho', new THREE.Quaternion()).multiply(this.was.pecho);
    const pelvis = this.bones.pelvis;
    const turn = hips.clone().multiply(this.turn.get('pelvis')!);
    pelvis.position.copy(this.doll.point('thigh_l')).add(this.doll.point('thigh_r')).multiplyScalar(0.5).sub(_a.copy(this.hang).applyQuaternion(turn));
    pelvis.parent!.worldToLocal(pelvis.position);
    this.set('pelvis', turn);
    for (const [n, k] of [['spine_01', 0.35], ['spine_02', 0.7], ['spine_03', 1]] as const) this.set(n, hips.clone().slerp(chest, k).multiply(this.turn.get(n)!));
    // La cabeza parte del pecho; la mitad del giro la hace el cuello.
    const want = this.doll.point('cabeza').clone().sub(this.doll.point('neck_01')).normalize();
    const nod = _q.setFromUnitVectors(this.dir.get('Head')!.clone().applyQuaternion(chest), want).clone();
    this.set('neck_01', new THREE.Quaternion().slerp(nod, 0.5).multiply(chest).multiply(this.turn.get('neck_01')!));
    this.set('Head', nod.multiply(chest).multiply(this.turn.get('Head')!));
    for (const [n, a, b] of LIMBS) {
      const old = this.dir.get(n)!;
      const now = _b.copy(this.doll.point(b)).sub(this.doll.point(a)).normalize();
      const q = this.turn.get(n)!.premultiply(_q.setFromUnitVectors(old, now)).normalize();
      old.copy(now);
      this.set(n, q);
    }
  }

  private set(name: string, world: THREE.Quaternion) {
    const bone = this.bones[name];
    bone.quaternion.copy(bone.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
    bone.updateWorldMatrix(false, true);
  }
}
