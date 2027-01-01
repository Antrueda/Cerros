import * as THREE from 'three';
import { PlayerAvatar, type AvatarState } from './avatar';
import { applyWeaponModVisuals, buildPlayerCharacter, type CharacterRig } from './characterMesh';
import { Timeline } from './net/blend';
import { isSnap, type MateSnap } from './net/protocol';
import { normalizeCharacter, WEAPON_SLOTS } from './rules';
import type { CharacterProfile, Loadout, WeaponId, WeaponModState } from './types';

/** Deja visible el arma en la mano y las demás en su funda. */
export function showWeapons(rig: CharacterRig, avatar: PlayerAvatar | null, loadout: Loadout, inHand: WeaponId | null, mods: WeaponModState, level: number) {
  const quiver = avatar?.root.getObjectByName('carcaj');
  if (quiver) quiver.visible = loadout.larga === 'bow';
  (Object.keys(rig.weapons) as WeaponId[]).forEach((wid) => {
    const slot = WEAPON_SLOTS.find((s) => s.weapons.includes(wid))!.id;
    const holster = loadout[slot] === wid && wid !== inHand ? avatar?.holster(wid === 'bow' ? 'arco' : slot) : undefined;
    rig.weapons[wid].visible = wid === inHand || Boolean(holster);
    (holster ?? rig.weaponMount).add(rig.weapons[wid]);
    const arrow = rig.weapons[wid].getObjectByName('flecha');
    if (arrow) arrow.visible = !holster;
  });
  applyWeaponModVisuals(rig, mods, level);
}

const _dir = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** El otro jugador: su cuerpo y lo último que contó de sí mismo. */
export class Mate {
  readonly rig: CharacterRig;
  readonly name: string;
  x = 0;
  y = 0;
  z = 0;
  private avatar: PlayerAvatar | null = null;
  private line = new Timeline<MateSnap>();
  private heardAt = -Infinity;
  private dressed = '';
  private gone = false;

  constructor(readonly profile: CharacterProfile, shadow: THREE.Texture, readonly cone: THREE.Mesh, before?: Mate | null) {
    this.name = profile.name.trim().slice(0, 18) || 'Tu compañero';
    this.rig = buildPlayerCharacter(profile, shadow);
    if (before) { this.line = before.line; this.heardAt = before.heardAt; }
    this.rig.root.visible = this.cone.visible = false;
    PlayerAvatar.load(profile).then((avatar) => {
      if (this.gone) return avatar.dispose();
      this.avatar = avatar;
      avatar.root.scale.setScalar(avatar.height);
      this.rig.bodyPivot.visible = false;
      this.rig.root.add(avatar.root, this.rig.weaponMount);
      this.dressed = '';
    }).catch((err) => console.error('No se pudo cargar el personaje del compañero', err));
  }

  /** Lo más reciente que se sabe, sin el atraso con que se dibuja. */
  get now(): MateSnap | undefined {
    return this.line.last;
  }

  /** Segundos desde la última noticia. */
  get silence() {
    return (performance.now() - this.heardAt) / 1000;
  }

  hear(at: number, snap: unknown) {
    if (!isSnap(snap) || !Number.isFinite(at)) return;
    const before = this.now;
    this.heardAt = performance.now();
    if (before && before.run !== snap.run) this.line = new Timeline();
    this.line.push(at, snap, this.heardAt);
    if (before && snap.hp < before.hp - 2 && snap.hp > 0) this.avatar?.flinch(-Math.sin(snap.yaw), -Math.cos(snap.yaw), 0.4);
  }

  /** Lo dibuja donde estaba hace un instante. */
  update(dt: number, shown: boolean, ground: AvatarState['ground']) {
    const s = this.line.sample(performance.now());
    this.rig.root.visible = shown && Boolean(s);
    this.cone.visible = this.rig.root.visible && Boolean(s?.beam);
    if (!s || !shown) return;
    this.x = s.x;
    this.y = s.y;
    this.z = s.z;
    this.rig.root.position.set(s.x, s.y, s.z);
    this.rig.root.rotation.y = s.yaw;
    const look = JSON.stringify([s.held, s.loadout, s.mods, s.level]);
    if (look !== this.dressed) {
      this.dressed = look;
      showWeapons(this.rig, this.avatar, s.loadout, s.held, s.mods, s.level);
    }
    this.avatar?.setBandage(s.band);
    this.avatar?.update(dt, { ...s.pose, yaw: s.yaw, ground }, this.rig.weaponMount);
    if (s.beam) {
      _dir.set(s.beam.x, s.beam.y, s.beam.z).normalize();
      this.cone.position.set(s.x, s.y + 1.48, s.z).addScaledVector(_dir, 5.5);
      this.cone.quaternion.setFromUnitVectors(UP, _dir.negate());
    }
  }

  dispose() {
    this.gone = true;
    this.avatar?.dispose();
    this.rig.root.removeFromParent();
    this.cone.removeFromParent();
    this.rig.dispose();
  }
}

/** El perfil lo manda el otro navegador: se completa y se acota como uno guardado. */
export const mateProfile = (p: unknown) => {
  const safe = normalizeCharacter((p && typeof p === 'object' ? p : {}) as Partial<CharacterProfile>);
  return { ...safe, name: typeof safe.name === 'string' ? safe.name : '' };
};
