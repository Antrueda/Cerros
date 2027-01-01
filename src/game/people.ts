import * as THREE from 'three';
import { loadNpc, STANDING, type PlayerAvatar } from './avatar';
import { MISSIONS, pointId, SURVIVORS, whereIs, type PersonId } from './survivors';
import type { DistrictId } from './types';

const SEEN = 42;

/** Sobrevivientes, lo que piden traer y los puntos de la misión del barrio. */
export class People {
  readonly group = new THREE.Group();
  /** Recién ayudados: se van al refugio cuando quien juega se aleja. */
  readonly leaving = new Set<PersonId>();
  private cast = new Map<PersonId, { avatar: PlayerAvatar | null; root: THREE.Group; yaw: number }>();
  private things = new Map<string, { mesh: THREE.Group; lit?: THREE.Object3D }>();
  private district: DistrictId = 'centro';
  private gone = false;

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

  /** Devuelve si alguien cambió de lugar. */
  update(dt: number, time: number, px: number, pz: number, done: ReadonlySet<string>): boolean {
    let moved = false;
    for (const s of SURVIVORS) {
      if (this.leaving.has(s.id) && Math.hypot(s.at.x - px, s.at.z - pz) > 26) { this.leaving.delete(s.id); moved = true; }
      const at = whereIs(s, this.district, done, this.leaving);
      const far = at ? Math.hypot(at.x - px, at.z - pz) : Infinity;
      let who = this.cast.get(s.id);
      if (far > SEEN || !at) { if (who) who.root.visible = false; continue; }
      if (!who) {
        who = { avatar: null, root: new THREE.Group(), yaw: at.yaw };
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
      who.root.position.set(at.x, at.y ?? 0, at.z);
      const want = far < 5 ? Math.atan2(px - at.x, pz - at.z) : at.yaw;
      who.yaw += Math.atan2(Math.sin(want - who.yaw), Math.cos(want - who.yaw)) * Math.min(1, dt * 4);
      who.root.rotation.y = who.yaw;
      who.root.children[0].visible = !done.has(`sob_${s.id}`);
      who.avatar?.setFar(far > 18);
      who.avatar?.update(dt, { ...STANDING, yaw: who.yaw, gunDir: { x: Math.sin(who.yaw), y: 0, z: Math.cos(who.yaw) } });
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
function ring() {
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
