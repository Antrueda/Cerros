import * as THREE from 'three';
import { loadNpc, STANDING, type PlayerAvatar } from './avatar';
import { CHORES, helped, MISSIONS, nextChore, pointId, SURVIVORS, whereIs, type Chore, type PersonId, type Survivor } from './survivors';
import { guardPost } from './story';
import type { ZoneId } from './rules';
import type { DistrictId } from './types';

const SEEN = 42;

interface Member {
  avatar: PlayerAvatar | null;
  root: THREE.Group;
  yaw: number;
  /** Solo quien ya vive en el refugio se mueve. */
  x: number;
  z: number;
  chore: number;
  left: number;
  /** Sentado o a punto de sentarse: entra y sale en línea recta. */
  seat: 'no' | 'entra' | 'puesto' | 'sale';
  tools: Map<string, THREE.Object3D>;
  /** Arma de quien está de guardia en el muro. */
  gun: THREE.Group | null;
}

/** Lo que el motor presta para moverse por el refugio. */
export interface Yard {
  zones: readonly ZoneId[];
  /** Hay horda: todos se agachan donde estén. */
  alarm: boolean;
  /** La última noche: todos suben al muro. Dice a quién apunta quien está ahí, si ve a alguien. */
  guard: ((id: PersonId) => { x: number; y: number; z: number } | null) | null;
  gun: THREE.Group;
  /** A quién se le está hablando. */
  talking: string | null;
  walk(who: { x: number; z: number }, to: { x: number; z: number }, goal: string, step: number): { x: number; z: number; yaw: number };
}

/** Sobrevivientes, lo que piden traer y los puntos de la misión del barrio. */
export class People {
  readonly group = new THREE.Group();
  /** Recién ayudados: se van al refugio cuando quien juega se aleja. */
  readonly leaving = new Set<PersonId>();
  private cast = new Map<PersonId, Member>();
  private things = new Map<string, { mesh: THREE.Group; lit?: THREE.Object3D }>();
  private district: DistrictId = 'centro';
  private gone = false;
  /** Están de guardia en el muro. */
  private posted = false;

  enter(district: DistrictId) {
    this.clear();
    this.district = district;
    this.leaving.clear();
    for (const s of SURVIVORS) if (s.district === district && s.errand.kind === 'traer') this.put(`enc_${s.id}`, s.errand.at, parcel());
    const m = MISSIONS[district];
    m.points.forEach((p, i) => this.put(pointId(district, i), p, { campana: bell, caja: fuseBox, fogata: pyre }[m.kind]()));
  }

  private put(id: string, at: { x: number; y?: number; z: number }, made: { mesh: THREE.Group; lit?: THREE.Object3D }) {
    made.mesh.position.set(at.x, at.y ?? 0, at.z);
    this.group.add(made.mesh);
    this.things.set(id, made);
  }

  /** Cada quien a su puesto en el muro, apuntando afuera. */
  private stand(who: Member, s: Survivor, dt: number, far: number, done: ReadonlySet<string>, yard: Yard) {
    const at = guardPost(s.id, done);
    if (!who.gun) who.root.add((who.gun = yard.gun.clone()));
    who.gun.visible = true;
    Object.assign(who, { x: at.x, z: at.z, seat: 'no', left: 0 });
    for (const t of who.tools.values()) t.visible = false;
    const foe = yard.guard!(s.id);
    const want = foe ? Math.atan2(foe.x - at.x, foe.z - at.z) : Math.PI;
    who.yaw += Math.atan2(Math.sin(want - who.yaw), Math.cos(want - who.yaw)) * Math.min(1, dt * 8);
    who.root.position.set(at.x, at.y, at.z);
    who.root.rotation.y = who.yaw;
    who.root.children[0].visible = false;
    who.avatar?.setFar(far > 18);
    const gunDir = foe ? { x: foe.x - at.x, y: foe.y + 1.2 - at.y - 1.4, z: foe.z - at.z } : { x: Math.sin(who.yaw), y: -0.35, z: Math.cos(who.yaw) };
    who.avatar?.update(dt, { ...STANDING, weapon: 'shotgun', gunRaised: true, yaw: who.yaw, gunDir }, who.gun);
  }

  /** Dónde está alguien ahora mismo, también si anda de un oficio a otro. */
  place(s: Survivor, done: ReadonlySet<string>): { x: number; y?: number; z: number } | null {
    const at = whereIs(s, this.district, done, this.leaving);
    const who = this.cast.get(s.id);
    if (at && this.posted && this.settled(s, done)) return guardPost(s.id, done);
    return at && who && this.settled(s, done) ? { x: who.x, y: at.y, z: who.z } : at;
  }

  private settled(s: Survivor, done: ReadonlySet<string>) {
    return this.district === 'centro' && helped(done, s.id) && !this.leaving.has(s.id);
  }

  /** Va a su oficio, lo hace un rato y pasa al siguiente. Devuelve qué hace, o null si camina. */
  private work(who: Member, s: Survivor, dt: number, near: boolean, yard: Yard): Chore | null {
    const c = CHORES[s.id][who.chore];
    const slide = (to: { x: number; z: number }) => {
      const d = Math.hypot(to.x - who.x, to.z - who.z);
      const go = Math.min(d, 0.9 * dt);
      if (d > 0.01) { who.x += ((to.x - who.x) / d) * go; who.z += ((to.z - who.z) / d) * go; }
      return d - go < 0.03;
    };
    const turn = (yaw: number, k = 5) => { who.yaw += Math.atan2(Math.sin(yaw - who.yaw), Math.cos(yaw - who.yaw)) * Math.min(1, dt * k); };
    if (who.seat === 'sale') {
      if (slide(CHORES[s.id][who.chore].from!)) { who.seat = 'no'; who.chore = nextChore(s.id, who.chore, yard.zones); }
      return null;
    }
    if (who.seat === 'entra') {
      turn(c.yaw, 7);
      if (slide(c)) who.seat = 'puesto';
      return null;
    }
    const goal = c.from ?? c;
    const there = who.seat === 'puesto' || Math.hypot(goal.x - who.x, goal.z - who.z) < 0.12;
    if (!there) {
      // Si se le acerca alguien a mitad de camino, se detiene a atenderlo.
      if (near || yard.alarm) return null;
      const res = yard.walk(who, goal, `oficio_${s.id}${who.chore}`, 1.35 * dt);
      const stuck = Math.hypot(res.x - who.x, res.z - who.z) < 0.2 * dt;
      who.x = res.x;
      who.z = res.z;
      turn(res.yaw, 8);
      // Trancado: mejor buscar otro oficio que empujar la pared.
      if (stuck && (who.left += dt) > 2.5) { who.left = 0; who.chore = nextChore(s.id, who.chore, yard.zones); }
      return null;
    }
    if (c.from && who.seat === 'no') { who.seat = 'entra'; return null; }
    if (!near || c.clip.startsWith('Sitting')) turn(c.yaw);
    who.left += dt;
    if (who.left > c.secs && !near && !yard.alarm) {
      who.left = 0;
      const next = nextChore(s.id, who.chore, yard.zones);
      const same = CHORES[s.id][next];
      if (c.from && !(same.x === c.x && same.z === c.z)) who.seat = 'sale';
      else who.chore = next;
    }
    return c;
  }

  /** Devuelve si alguien cambió de lugar. */
  update(dt: number, time: number, px: number, pz: number, done: ReadonlySet<string>, yard: Yard): boolean {
    let moved = false;
    this.posted = yard.guard !== null;
    for (const s of SURVIVORS) {
      if (this.leaving.has(s.id) && Math.hypot(s.at.x - px, s.at.z - pz) > 26) { this.leaving.delete(s.id); moved = true; }
      const home = this.settled(s, done);
      const at = this.place(s, done);
      const far = at ? Math.hypot(at.x - px, at.z - pz) : Infinity;
      let who = this.cast.get(s.id);
      if (far > SEEN || !at) { if (who) who.root.visible = false; continue; }
      if (!who) {
        const post = whereIs(s, this.district, done, this.leaving)!;
        who = { avatar: null, root: new THREE.Group(), yaw: post.yaw, x: post.x, z: post.z, chore: nextChore(s.id, -1, yard.zones), left: 0, seat: 'no', tools: new Map(), gun: null };
        this.cast.set(s.id, who);
        who.root.add(ring());
        this.group.add(who.root);
        const mine = who;
        loadNpc(s.look).then((make) => {
          if (this.gone || this.cast.get(s.id) !== mine) return;
          mine.avatar = make();
          mine.avatar.root.scale.setScalar(mine.avatar.height);
          mine.root.add(mine.avatar.root);
        }).catch((err) => console.warn(`No se pudo cargar a ${s.name}`, err));
      }
      who.root.visible = true;
      if (home && yard.guard) { this.stand(who, s, dt, far, done, yard); continue; }
      if (who.gun?.visible) {
        who.gun.visible = false;
        Object.assign(who, { x: s.home.x, z: s.home.z, yaw: s.home.yaw, chore: nextChore(s.id, -1, yard.zones) });
      }
      const talking = yard.talking === s.name;
      const near = far < 2.4 || talking;
      const from = { x: who.x, z: who.z };
      const chore = home ? this.work(who, s, dt, near, yard) : null;
      if (!home) { const post = whereIs(s, this.district, done, this.leaving)!; who.x = post.x; who.z = post.z; }
      who.root.position.set(who.x, at.y ?? 0, who.z);
      const seated = who.seat !== 'no' && CHORES[s.id][who.chore].clip.startsWith('Sitting');
      // De pie atiende a quien se le acerca; sentado sigue en lo suyo.
      if (!seated && (home ? near : true)) {
        const want = home || far < 5 ? Math.atan2(px - who.x, pz - who.z) : whereIs(s, this.district, done, this.leaving)!.yaw;
        who.yaw += Math.atan2(Math.sin(want - who.yaw), Math.cos(want - who.yaw)) * Math.min(1, dt * 4);
      }
      const busy = chore && !yard.alarm && (!near || seated) ? chore : null;
      const doing = talking ? (seated ? 'Sitting_Talking_Loop' : 'Idle_Talking_Loop') : busy?.clip ?? null;
      for (const [k, t] of who.tools) t.visible = k === busy?.tool && !talking;
      if (busy?.tool && who.avatar && !who.tools.has(busy.tool)) {
        const t = TOOLS[busy.tool]();
        who.tools.set(busy.tool, t);
        who.avatar.wield(t);
      }
      const moved2 = home && dt > 0 && !seated ? { vx: (who.x - from.x) / dt, vz: (who.z - from.z) / dt } : { vx: 0, vz: 0 };
      who.root.rotation.y = who.yaw;
      who.root.children[0].visible = !done.has(`sob_${s.id}`);
      who.avatar?.setFar(far > 18);
      who.avatar?.update(dt, { ...STANDING, ...moved2, yaw: who.yaw, doing, crouching: home && yard.alarm && !seated, gunDir: { x: Math.sin(who.yaw), y: 0, z: Math.cos(who.yaw) } });
    }
    for (const [id, t] of this.things) {
      const on = done.has(id);
      t.mesh.visible = (t.lit !== undefined || (!on && done.has(id.replace('enc_', 'hab_')))) && Math.hypot(t.mesh.position.x - px, t.mesh.position.z - pz) < 70;
      if (t.lit) { t.lit.visible = on; t.lit.scale.y = 1 + 0.12 * Math.sin(time * 9 + t.mesh.position.x); }
      const ring = t.mesh.getObjectByName('aro');
      if (ring) { ring.visible = !on; ring.scale.setScalar(1 + 0.08 * Math.sin(time * 3)); }
    }
    return moved;
  }

  private clear() {
    for (const c of this.cast.values()) {
      for (const t of c.tools.values()) t.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); });
      c.avatar?.dispose();
      c.root.removeFromParent();
      const aro = c.root.children[0] as THREE.Mesh;
      aro.geometry.dispose();
      (aro.material as THREE.Material).dispose();
    }
    this.cast.clear();
    for (const { mesh } of this.things.values()) {
      mesh.removeFromParent();
      mesh.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); });
    }
    this.things.clear();
  }

  dispose() {
    this.gone = true;
    this.clear();
    this.group.removeFromParent();
  }
}

/** Herramientas de mano: el eje Z sale del puño por el lado del pulgar. */
const grip = (parts: Array<[THREE.BufferGeometry, string, number, number, number, number?]>) => {
  const g = new THREE.Group();
  for (const [geo, color, x, y, z, metal] of parts) {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: metal ? 0.45 : 0.85, metalness: metal ?? 0 }));
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
  }
  return g;
};
const stick = (r: number, long: number) => new THREE.CylinderGeometry(r, r, long, 8).rotateX(Math.PI / 2);
const TOOLS: Record<NonNullable<Chore['tool']>, () => THREE.Group> = {
  hacha: () => grip([[stick(0.017, 0.72), '#8a6238', 0, 0, 0.22], [new THREE.BoxGeometry(0.03, 0.17, 0.12), '#8f979a', 0, -0.05, 0.53, 0.7]]),
  martillo: () => grip([[stick(0.014, 0.3), '#8a6238', 0, 0, 0.1], [new THREE.BoxGeometry(0.04, 0.13, 0.045), '#5f676a', 0, 0, 0.25, 0.7]]),
  cucharon: () => grip([[stick(0.011, 0.5), '#8a6238', 0, 0, 0.2], [new THREE.SphereGeometry(0.045, 10, 8), '#8a6238', 0, 0, 0.46]]),
  regadera: () => grip([
    [new THREE.CylinderGeometry(0.11, 0.12, 0.22, 14), '#7d8583', 0, -0.2, 0, 0.6],
    [new THREE.TorusGeometry(0.09, 0.012, 6, 14, Math.PI).rotateY(Math.PI / 2), '#7d8583', 0, -0.1, 0, 0.6],
    [new THREE.CylinderGeometry(0.014, 0.022, 0.34, 8).rotateX(0.9).translate(0, 0.02, 0.24), '#7d8583', 0, -0.18, 0, 0.6],
    [new THREE.CylinderGeometry(0.045, 0.02, 0.05, 10).rotateX(0.9).translate(0, 0.13, 0.38), '#7d8583', 0, -0.18, 0, 0.6],
  ]),
};

function kit() {
  const mesh = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.MeshStandardMaterialParameters, x: number, y: number, z: number, to: THREE.Object3D = mesh) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.75, ...mat }));
    m.position.set(x, y, z);
    m.castShadow = true;
    to.add(m);
    return m;
  };
  mesh.add(ring());
  return { mesh, add };
}

/** Aro verde en el piso: aquí hay algo que hacer. */
export function ring() {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 24), new THREE.MeshBasicMaterial({ color: 0x8fd18a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.07;
  ring.name = 'aro';
  return ring;
}

function parcel() {
  const { mesh, add } = kit();
  add(new THREE.BoxGeometry(0.62, 0.36, 0.3), { color: '#6b4a2c' }, 0, 0.18, 0);
  add(new THREE.BoxGeometry(0.64, 0.05, 0.32), { color: '#2f6b47', emissive: '#3f9a63', emissiveIntensity: 0.7 }, 0, 0.26, 0);
  add(new THREE.TorusGeometry(0.1, 0.02, 6, 12, Math.PI), { color: '#2a2019' }, 0, 0.36, 0);
  return { mesh };
}

/** Campana colgada de un marco de madera. */
function bell() {
  const { mesh, add } = kit();
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.14, 2.3, 0.14), { color: '#4a3322' }, s * 0.62, 1.15, 0);
  add(new THREE.BoxGeometry(1.6, 0.16, 0.18), { color: '#4a3322' }, 0, 2.32, 0);
  const shape = [[0.05, 0.62], [0.2, 0.58], [0.24, 0.3], [0.3, 0.1], [0.4, 0]].map(([x, y]) => new THREE.Vector2(x, y));
  add(new THREE.LatheGeometry(shape, 18), { color: '#b0853a', metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide }, 0, 1.6, 0);
  const lit = add(new THREE.SphereGeometry(0.1, 10, 8), { color: '#ffd98a', emissive: '#ffb84a', emissiveIntensity: 2 }, 0, 1.58, 0);
  return { mesh, lit };
}

function fuseBox() {
  const { mesh, add } = kit();
  add(new THREE.BoxGeometry(0.8, 1.5, 0.45), { color: '#5d6a62', metalness: 0.4, roughness: 0.55 }, 0, 0.75, 0);
  add(new THREE.BoxGeometry(0.66, 0.9, 0.03), { color: '#3c4641', metalness: 0.4 }, 0, 0.9, 0.235);
  add(new THREE.BoxGeometry(0.06, 0.26, 0.1), { color: '#b0342a' }, 0.2, 0.95, 0.28);
  add(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), { color: '#4a5250' }, 0, 1.3, -0.16);
  const lit = add(new THREE.SphereGeometry(0.17, 12, 10), { color: '#fff0c8', emissive: '#ffcf7a', emissiveIntensity: 3 }, 0, 2.65, -0.16);
  return { mesh, lit };
}

function pyre() {
  const { mesh, add } = kit();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    add(new THREE.CylinderGeometry(0.06, 0.08, 1.3, 7), { color: '#5a3d26' }, Math.cos(a) * 0.24, 0.55, Math.sin(a) * 0.24).rotation.set(-Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45);
    add(new THREE.IcosahedronGeometry(0.17, 0), { color: '#77736a' }, Math.cos(a) * 0.66, 0.1, Math.sin(a) * 0.66);
  }
  const lit = new THREE.Group();
  mesh.add(lit);
  add(new THREE.ConeGeometry(0.42, 1.5, 9), { color: '#ff8a2a', emissive: '#ff6a10', emissiveIntensity: 2.2, transparent: true, opacity: 0.75 }, 0, 1.1, 0, lit);
  add(new THREE.ConeGeometry(0.22, 1, 8), { color: '#ffe08a', emissive: '#ffd060', emissiveIntensity: 3 }, 0, 0.95, 0, lit);
  return { mesh, lit };
}
