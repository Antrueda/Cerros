import * as THREE from 'three';
import { loadNpc, STANDING, type AvatarState, type PlayerAvatar } from './avatar';
import type { CivilState, HordeGoal } from './hordes';
import { look, type NpcLook } from './npc';

const NELSON = look(
  'nelson', 'm',
  { skinTone: '#a06a46', eyeColor: '#3a2616', hairStyle: 'corto_tactico', hairColor: '#5b5550', faceShape: 'ovalada', heightCm: 170, build: 'delgada' },
  { top: 'manga_larga', topColor: '#b9a46a', outer: 'chaleco', outerColor: '#7c2f2a', legsColor: '#39404a', shoes: 'tenis', shoesColor: '#c9c3b4' },
  { infected: false, beard: 0.4, age: 0.7, face: { nose: 0.6, cheek: -0.3 } },
);

/** Un vecino que anda por la calle: lo mueve el motor y aquí solo se ve. */
export class Neighbor {
  readonly root = new THREE.Group();
  private avatar: PlayerAvatar | null = null;
  private asked = false;
  private gone = false;
  private vx = 0;
  private vz = 0;

  constructor(private readonly face: NpcLook) {
    this.root.visible = false;
  }

  /** Se pide antes de que haga falta, para que no llegue tarde. */
  load() {
    if (this.asked) return;
    this.asked = true;
    loadNpc(this.face).then((make) => {
      if (this.gone) return;
      this.avatar = make();
      this.avatar.root.scale.setScalar(this.avatar.height);
      this.root.add(this.avatar.root);
    }).catch((err) => { this.asked = false; console.warn('No se pudo cargar al vecino', err); });
  }

  hurt(x: number, z: number) {
    this.avatar?.flinch(x, z, 0.4);
  }

  update(dt: number, c: Pick<CivilState, 'x' | 'y' | 'z' | 'yaw' | 'state'> | null, px: number, pz: number, ground: AvatarState['ground'], doing: string | null = null) {
    const was = this.root.visible;
    this.root.visible = Boolean(c);
    if (!c) return;
    const at = this.root.position;
    const far = Math.hypot(c.x - at.x, c.z - at.z);
    // Aparece en su sitio; de ahí en adelante se mueve suave, también para el invitado.
    const k = !was || far > 3 ? 1 : 1 - Math.exp(-14 * dt);
    const [x, z] = [at.x, at.z];
    at.set(x + (c.x - x) * k, at.y + (c.y - at.y) * k, z + (c.z - z) * k);
    const turn = Math.atan2(Math.sin(c.yaw - this.root.rotation.y), Math.cos(c.yaw - this.root.rotation.y));
    this.root.rotation.y += k === 1 ? turn : turn * Math.min(1, dt * 9);
    const smooth = 1 - Math.exp(-12 * dt);
    this.vx += ((k === 1 || dt <= 0 ? 0 : (at.x - x) / dt) - this.vx) * smooth;
    this.vz += ((k === 1 || dt <= 0 ? 0 : (at.z - z) / dt) - this.vz) * smooth;
    const yaw = this.root.rotation.y;
    this.avatar?.setFar(Math.hypot(at.x - px, at.z - pz) > 18);
    this.avatar?.update(dt, {
      ...STANDING, vx: this.vx, vz: this.vz, yaw, ground, dead: c.state === 'muerto', doing,
      crouching: c.state === 'oculto' || (c.state === 'salvo' && !doing && Math.hypot(this.vx, this.vz) < 0.3),
      gunDir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) },
    });
  }

  dispose() {
    this.gone = true;
    this.avatar?.dispose();
    this.root.removeFromParent();
  }
}

/** Lo que se ve de los objetivos de la horda: el poste de la sirena y el vecino por salvar. */
export class HordeCast {
  readonly group = new THREE.Group();
  private readonly siren = new THREE.Group();
  private readonly horns = new THREE.Group();
  private readonly lamp = new THREE.MeshStandardMaterial({ color: 0xb8231a, emissive: 0xff2a18, emissiveIntensity: 0 });
  readonly person = new Neighbor(NELSON);

  constructor() {
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      to.add(m);
      return m;
    };
    const steel = new THREE.MeshStandardMaterial({ color: 0x5d625f, metalness: 0.6, roughness: 0.55 });
    const paint = new THREE.MeshStandardMaterial({ color: 0xc8a02c, roughness: 0.7 });
    put(new THREE.CylinderGeometry(0.06, 0.08, 3.1, 10), steel, 0, 1.55, 0, this.siren);
    put(new THREE.BoxGeometry(0.42, 0.56, 0.24), paint, 0, 1.2, 0.14, this.siren);
    put(new THREE.BoxGeometry(0.08, 0.2, 0.1), this.lamp, 0.1, 1.22, 0.29, this.siren);
    for (const side of [-1, 1]) {
      const horn = put(new THREE.ConeGeometry(0.24, 0.5, 14, 1, true).rotateZ((side * Math.PI) / 2), paint, side * 0.34, 0, 0, this.horns);
      (horn.material as THREE.Material).side = THREE.DoubleSide;
    }
    this.horns.position.y = 3.05;
    put(new THREE.SphereGeometry(0.13, 12, 10), this.lamp, 0, 3.26, 0, this.siren);
    this.siren.add(this.horns);
    this.siren.visible = false;
    this.group.add(this.siren, this.person.root);
  }

  update(dt: number, time: number, goal: HordeGoal | null, px: number, pz: number, ground: AvatarState['ground']) {
    const s = goal?.siren;
    this.siren.visible = Boolean(s);
    if (s) {
      this.siren.position.set(s.x, 0, s.z);
      if (s.on) this.horns.rotation.y = time * 2.4;
      this.lamp.emissiveIntensity = s.on ? 2.2 + 2 * Math.sin(time * 9) : 0;
    }
    this.person.update(dt, goal?.civil ?? null, px, pz, ground);
  }

  dispose() {
    this.person.dispose();
    this.siren.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); });
    this.group.removeFromParent();
  }
}
