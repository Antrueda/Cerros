import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { buildHair, buildOffset, clip, METRICS, shapeFace, shapeFigure, toGeometry, weld, type BodyMetrics } from './bodyGeometry';
import { buildFungus, buildMask, type NpcLook } from './npc';
import { addGrime, buildHat, buildOutfit, buildPack, fabricMaterial, hatLine } from './wardrobe';
import { GRAB, MANTLE, type ParkourMove } from './parkour';
import type { CharacterProfile, WeaponId } from './types';

/** Lo que el motor le cuenta al personaje en cada fotograma. */
export interface AvatarState {
  weapon: WeaponId;
  /** Velocidad horizontal real, en ejes del mundo. */
  vx: number;
  vz: number;
  yaw: number;
  grounded: boolean;
  crouching: boolean;
  sprinting: boolean;
  guarding: boolean;
  dead: boolean;
  /** Dirección del cañón (mundo). */
  gunDir: { x: number; y: number; z: number };
  gunRaised: boolean;
  /** 0..1 mientras dura la acción; null si no ocurre. */
  reload: number | null;
  melee: number | null;
  meleeStep: number;
  execution: number | null;
  /** Salto o subida en curso, con su avance de 0 a 1. */
  vault: (ParkourMove & { t: number }) | null;
  slide: boolean;
  wallRunSide: number;
  zipline: boolean;
  roll: boolean;
  /** Hacia dónde rueda (mundo). */
  rollYaw: number;
  /** Infectados: otra forma de andar, y golpean con las manos. */
  infected?: boolean;
  /** 0..1: aturdido y abierto a un remate. */
  stagger?: number | null;
  /** Echado hacia atrás por un golpe: 0 empieza, 1 ya se repuso. */
  recoil?: number | null;
}

/** De pie y sin hacer nada; los demás personajes solo cambian lo que usan. */
export const STANDING: AvatarState = {
  weapon: 'machete', vx: 0, vz: 0, yaw: 0, grounded: true, crouching: false, sprinting: false, guarding: false, dead: false,
  gunDir: { x: 0, y: 0, z: 1 }, gunRaised: false, reload: null, melee: null, meleeStep: 1, execution: null, vault: null,
  slide: false, wallRunSide: 0, zipline: false, roll: false, rollYaw: 0,
};

/** Velocidad (m/s) a la que los pies de cada clip no patinan. */
const CLIP_SPEED: Record<string, number> = { Walk_Loop: 1.6, Jog_Fwd_Loop: 5.2, Sprint_Loop: 8.4, Crouch_Fwd_Loop: 1.3, Zombie_Walk_Fwd_Loop: 1.1 };

export interface Gait {
  clip: string;
  timeScale: number;
  /** Giro de la cadera respecto al cuerpo. */
  hipYaw: number;
}

/** Elige el paso y gira la cadera: no hay clips de caminar de lado ni hacia atrás. */
export function pickGait(vx: number, vz: number, yaw: number, crouching: boolean, sprinting: boolean): Gait {
  const speed = Math.hypot(vx, vz);
  if (speed < 0.3) return { clip: crouching ? 'Crouch_Idle_Loop' : 'Idle_Loop', timeScale: 1, hipYaw: 0 };
  let rel = Math.atan2(vx, vz) - yaw;
  rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  const back = Math.abs(rel) > THREE.MathUtils.degToRad(100);
  if (back) rel -= Math.sign(rel) * Math.PI;
  const clip = crouching ? 'Crouch_Fwd_Loop' : sprinting ? 'Sprint_Loop' : speed < 2.8 ? 'Walk_Loop' : 'Jog_Fwd_Loop';
  const rate = THREE.MathUtils.clamp(speed / CLIP_SPEED[clip], 0.6, 2.2);
  return { clip, timeScale: back ? -rate : rate, hipYaw: THREE.MathUtils.clamp(rel, -1.25, 1.25) };
}

interface GunGrip {
  /** Puño del arma respecto al hombro: derecha, arriba y adelante de la mira. */
  hold: [number, number, number];
  /** Muñecas en ejes del arma (x izquierda, y arriba, z cañón). */
  right: [number, number, number];
  left: [number, number, number];
  leftUnder: boolean;
}

const GRIPS: Partial<Record<WeaponId, GunGrip>> = {
  pistol: { hold: [-0.02, -0.1, 0.5], right: [0, 0.0, -0.09], left: [0.07, -0.06, -0.05], leftUnder: false },
  shotgun: { hold: [0.0, -0.1, 0.3], right: [0, 0.01, -0.09], left: [0.05, -0.05, 0.32], leftUnder: true },
  ballesta: { hold: [0.0, -0.06, 0.3], right: [0, -0.05, -0.09], left: [0.05, -0.07, 0.2], leftUnder: true },
  // El arco va en la mano izquierda; la derecha queda en la cuerda.
  bow: { hold: [-0.1, -0.02, 0.5], right: [-0.01, 0.0, -0.2], left: [0.02, 0, -0.06], leftUnder: false },
};

/** Altura de la cadera del maniquí con el que se grabaron las animaciones. */
const MANNEQUIN_PELVIS = 0.917;

/** Cambia el tono medio de una textura conservando su detalle. */
function tint(mat: THREE.MeshStandardMaterial, target: string, base: string) {
  const b = new THREE.Color(base);
  mat.color.set(target);
  mat.color.setRGB(mat.color.r / b.r, mat.color.g / b.g, mat.color.b / b.b);
}

function trimAbove(geo: THREE.BufferGeometry, field: (p: THREE.Vector3) => number) {
  const idx = geo.index!;
  const pos = geo.attributes.position;
  const keep: number[] = [];
  for (let i = 0; i < idx.count; i += 3) {
    const t = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)];
    if (t.every((j) => field(_a.fromBufferAttribute(pos, j)) > 0)) keep.push(...t);
  }
  geo.setIndex(keep);
}

/** Repinta el iris y respeta la pupila y el brillo. */
function paintIris(src: THREE.Texture, color: string): THREE.Texture {
  const img = src.image as HTMLImageElement;
  const cv = document.createElement('canvas');
  const n = (cv.width = cv.height = img.width);
  const cx = cv.getContext('2d')!;
  cx.drawImage(img, 0, 0, n, n);
  const px = cx.getImageData(0, 0, n, n);
  const c = new THREE.Color(color).convertLinearToSRGB();
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const r = Math.hypot(x / n - 0.498, y / n - 0.501);
      if (r > 0.107) continue;
      const i = (y * n + x) * 4;
      const [R, G, B] = [px.data[i], px.data[i + 1], px.data[i + 2]];
      if (Math.max(R, G, B) - Math.min(R, G, B) < 24) continue;
      const l = Math.min(1.2, 0.35 + (R + G) / 260);
      px.data[i] = Math.min(255, c.r * 255 * l);
      px.data[i + 1] = Math.min(255, c.g * 255 * l);
      px.data[i + 2] = Math.min(255, c.b * 255 * l);
    }
  }
  cx.putImageData(px, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = src.flipY;
  tex.wrapS = src.wrapS;
  tex.wrapT = src.wrapT;
  return tex;
}

const BASE = 'models/';
const loader = new GLTFLoader();
const cache = new Map<string, ReturnType<typeof loader.loadAsync>>();
function loadGlb(name: string) {
  let p = cache.get(name);
  if (!p) {
    p = loader.loadAsync(BASE + name);
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p;
}

const isLower = (track: string) => /^(root|pelvis|thigh|calf|foot|ball)/.test(track);
const isFinger = (track: string) => /^(thumb|index|middle|ring|pinky)/.test(track);

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);

/** Aplica un giro del mundo a un hueso sin mover a su padre. */
/** Sacudida de un golpe: máxima a los 0,04 s, rebote y quietud a los 0,5 s. */
export function joltCurve(t: number): number {
  if (t <= 0 || t >= 0.5) return 0;
  return t < 0.04 ? t / 0.04 : Math.exp(-8 * (t - 0.04)) * Math.cos(9 * (t - 0.04)) * (1 - ((t - 0.04) / 0.46) ** 3);
}

function rotateWorld(bone: THREE.Object3D, delta: THREE.Quaternion) {
  bone.parent!.getWorldQuaternion(_q2);
  const world = bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(delta);
  bone.quaternion.copy(_q2.invert().multiply(world));
  bone.updateWorldMatrix(false, true);
}

/** IK de dos huesos: lleva `end` a `target` doblando el codo hacia `pole`. */
export function solveTwoBone(
  upper: THREE.Object3D, lower: THREE.Object3D, end: THREE.Object3D,
  target: THREE.Vector3, pole: THREE.Vector3,
) {
  const root = upper.getWorldPosition(new THREE.Vector3());
  const mid = lower.getWorldPosition(new THREE.Vector3());
  const tip = end.getWorldPosition(new THREE.Vector3());
  const l1 = root.distanceTo(mid);
  const l2 = mid.distanceTo(tip);
  const dir = target.clone().sub(root);
  const d = THREE.MathUtils.clamp(dir.length(), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.005);
  dir.normalize();
  const bend = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const elbow = root.clone().addScaledVector(dir, along).addScaledVector(bend, Math.sqrt(Math.max(0, l1 * l1 - along * along)));

  rotateWorld(upper, new THREE.Quaternion().setFromUnitVectors(mid.sub(root).normalize(), elbow.clone().sub(root).normalize()));
  lower.getWorldPosition(mid);
  end.getWorldPosition(tip);
  const goal = root.addScaledVector(dir, d);
  rotateWorld(lower, new THREE.Quaternion().setFromUnitVectors(tip.sub(mid).normalize(), goal.sub(mid).normalize()));
}

type Clips = Record<string, THREE.AnimationClip>;
interface Rig {
  lower: Clips;
  upper: Clips;
  /** Giro de cada muñeca respecto al arma, tomado del clip de pistola. */
  wristR: THREE.Quaternion;
  wristL: THREE.Quaternion;
  /** Dedos cerrados como en el clip de pistola, o abiertos en los infectados. */
  grip: Map<string, THREE.Quaternion>;
  claw: Map<string, THREE.Quaternion>;
}
const rigs = new Map<'m' | 'f', Rig>();

/** Los clips ya divididos en piernas y torso sirven para todos los personajes del mismo cuerpo. */
function rigFor(body: 'm' | 'f', model: THREE.Object3D, clips: THREE.AnimationClip[]): Rig {
  const known = rigs.get(body);
  if (known) return known;
  const bone = (n: string) => model.getObjectByName(n)!;
  model.updateMatrixWorld(true);
  const pelvisScale = bone('pelvis').getWorldPosition(new THREE.Vector3()).y / MANNEQUIN_PELVIS;
  // Las librerías se animaron sobre el maniquí: la altura de la cadera se ajusta a este cuerpo.
  const fit = (t: THREE.KeyframeTrack) => {
    if (t.name !== 'pelvis.position') return t;
    const f = t.clone();
    for (let i = 0; i < f.values.length; i++) f.values[i] *= pelvisScale;
    return f;
  };
  const rig: Rig = { lower: {}, upper: {}, wristR: new THREE.Quaternion(), wristL: new THREE.Quaternion(), grip: new Map(), claw: new Map() };
  for (const c of clips) {
    const part = (name: string, keep: (t: string) => boolean) =>
      new THREE.AnimationClip(`${c.name}:${name}`, c.duration, c.tracks.filter((t) => keep(t.name)).map(fit));
    rig.lower[c.name] = part('piernas', isLower);
    rig.upper[c.name] = part('torso', (t) => !isLower(t) && !isFinger(t));
  }
  const mixer = new THREE.AnimationMixer(model);
  const pose = (name: string, fingers: Map<string, THREE.Quaternion>) => {
    const action = mixer.clipAction(clips.find((c) => c.name === name)!).play();
    mixer.update(0);
    model.updateMatrixWorld(true);
    model.traverse((o) => { if (isFinger(o.name)) fingers.set(o.name, o.quaternion.clone()); });
    if (fingers === rig.grip) {
      bone('hand_r').getWorldQuaternion(rig.wristR);
      bone('hand_l').getWorldQuaternion(rig.wristL);
    }
    action.stop();
  };
  pose('Pistol_Aim_Neutral', rig.grip);
  pose('Zombie_Idle_Loop', rig.claw);
  mixer.uncacheRoot(model);
  rigs.set(body, rig);
  return rig;
}

function moveFace(geo: THREE.BufferGeometry, m: BodyMetrics, face: CharacterProfile['faceShape']) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    shapeFace(_a.fromBufferAttribute(pos, i), m, face);
    pos.setXYZ(i, _a.x, _a.y, _a.z);
  }
}

/** Aplica rasgos y ropa del perfil sobre el cuerpo base. */
function dress(
  model: THREE.Object3D, profile: CharacterProfile,
  packHair: { scene: THREE.Object3D; from: BodyMetrics } | null,
  look?: NpcLook,
): Array<{ dispose(): void }> {
  const m = METRICS[profile.body];
  const owned: Array<{ dispose(): void }> = [];
  const infected = look?.infected ?? false;
  const meshes: THREE.SkinnedMesh[] = [];
  model.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
  const skinMesh = meshes.find((x) => /Body/.test(x.name))!;
  const skeleton = skinMesh.skeleton;
  const names = skeleton.bones.map((b) => b.name);
  const v = new THREE.Vector3();

  const { soup, map } = weld(skinMesh.geometry);
  soup.pos.forEach((p, i) => {
    shapeFigure(p, soup.nor[i], soup.skin[i], names, m);
    p.addScaledVector(soup.nor[i], buildOffset(soup.skin[i], names, soup.nor[i], profile.build));
  });

  const addSkinned = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.bind(skeleton, skinMesh.bindMatrix);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    skinMesh.parent!.add(mesh);
    owned.push(geo, mat);
    return mesh;
  };
  /** Pieza rígida modelada en reposo que sigue a un hueso. */
  const attach = (bone: string, obj: THREE.Object3D) => {
    const holder = new THREE.Group();
    holder.matrixAutoUpdate = false;
    holder.matrix.copy(skeleton.boneInverses[names.indexOf(bone)]);
    holder.add(obj);
    skeleton.bones[names.indexOf(bone)].add(holder);
    obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) { mesh.castShadow = true; owned.push(mesh.geometry, mesh.material as THREE.Material); }
    });
  };

  const garments = buildOutfit(soup, m, profile.outfit, names);
  for (const g of garments) addSkinned(g.geometry, fabricMaterial(g.color, g.kind, infected));

  const hidden = soup.pos.map((p) => garments.some((g) => g.covers(p) > 0.018));
  const hasHat = profile.outfit.hat !== 'ninguno';
  let hairGeo = buildHair(soup, m, profile.hairStyle);
  if (hasHat) hairGeo = toGeometry(clip(weld(hairGeo).soup, hatLine(m)));
  // Las trenzas cuelgan libres: no siguen la forma del mentón.
  if (profile.hairStyle !== 'trenzas_afro') moveFace(hairGeo, m, profile.faceShape);
  addSkinned(hairGeo, new THREE.MeshStandardMaterial({ color: profile.hairColor, roughness: /rapado|rizado/.test(profile.hairStyle) ? 0.95 : 0.7, side: THREE.DoubleSide }));
  if (look?.mask) addSkinned(buildMask(soup, m), fabricMaterial(look.mask, 'tela'));
  if (look?.fungus) {
    const glow = look.fungus === 'jefe';
    addSkinned(
      buildFungus(soup, m, look.fungus, names),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, emissive: glow ? 0xc24914 : 0x3a1c08, emissiveIntensity: glow ? 0.55 : 0.3 }),
    ).userData.glow = true;
  }
  // La cara se moldea al final para que un mentón largo no cuente como cuello.
  for (const p of soup.pos) shapeFace(p, m, profile.faceShape);

  const HAIR_BASE = '#5a3f2b';
  for (const mesh of meshes) {
    mesh.castShadow = mesh.receiveShadow = true;
    // La caja del modelo en reposo no cubre rodar ni deslizarse.
    mesh.frustumCulled = false;
    const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
    const geo = mesh.geometry.clone();
    const pos = geo.attributes.position;
    if (mesh === skinMesh) {
      tint(mat, profile.skinTone, '#c48a68');
      mat.roughness = 1;
      if (infected) addGrime(mat, m);
      for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...soup.pos[map[i]].toArray());
      const idx = geo.index!;
      const keep: number[] = [];
      for (let i = 0; i < idx.count; i += 3) {
        const t = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)];
        if (!t.every((j) => hidden[map[j]])) keep.push(...t);
      }
      geo.setIndex(keep);
      geo.computeVertexNormals();
      // Sin esto se verían las costuras de la textura en la piel.
      const sum = soup.pos.map(() => new THREE.Vector3());
      const nor = geo.attributes.normal;
      for (let i = 0; i < nor.count; i++) sum[map[i]].add(v.fromBufferAttribute(nor, i));
      for (let i = 0; i < nor.count; i++) { v.copy(sum[map[i]]).normalize(); nor.setXYZ(i, v.x, v.y, v.z); }
    } else {
      moveFace(geo, m, profile.faceShape);
      if (/Eyes/.test(mesh.name)) {
        mat.map = paintIris(mat.map!, profile.eyeColor);
        mat.roughness = 0.18;
        owned.push(mat.map);
      } else tint(mat, profile.hairColor, HAIR_BASE);
    }
    mesh.geometry = geo;
    mesh.material = mat;
    owned.push(geo, mat);
  }

  if (packHair) {
    const f = packHair.from;
    packHair.scene.updateMatrixWorld(true);
    packHair.scene.traverse((o) => {
      const src = o as THREE.Mesh;
      if (!src.isMesh) return;
      const geo = src.geometry.clone().applyMatrix4(src.matrixWorld);
      // Mismo peinado en la otra cabeza: se escala entre mentón, coronilla y centro.
      const s = (m.top - m.chin) / (f.top - f.chin);
      geo.translate(0, -f.chin, -f.headZ).scale(s, s, s).translate(0, m.chin, m.headZ);
      const mat = (src.material as THREE.MeshStandardMaterial).clone();
      tint(mat, profile.hairColor, HAIR_BASE);
      mat.roughness = 0.62;
      if (hasHat) trimAbove(geo, hatLine(m));
      attach('Head', new THREE.Mesh(geo, mat));
    });
  }
  if (hasHat) attach('Head', new THREE.Mesh(buildHat(m), new THREE.MeshStandardMaterial({ color: profile.outfit.hatColor, roughness: 0.9, side: THREE.DoubleSide })));

  if (look && !look.pack) return owned;
  let back = 0;
  for (const p of soup.pos) if (p.y > m.waist + 0.1 && p.y < m.neck[1] - 0.05 && Math.abs(p.x) < 0.1) back = Math.max(back, -p.z);
  const depth = back + (profile.outfit.outer === 'ninguna' ? 0.01 : 0.022);
  attach('spine_03', buildPack(m, depth));
  if (look) return owned;
  // Fundas: el eje Z de cada una es el largo del arma.
  const holster = (name: string, bone: string, at: [number, number, number], along: [number, number, number], up: [number, number, number]) => {
    const g = new THREE.Group();
    g.name = `funda_${name}`;
    _z.set(...along).normalize();
    _x.crossVectors(_y.set(...up), _z).normalize();
    _y.crossVectors(_z, _x);
    g.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    g.position.set(...at);
    attach(bone, g);
  };
  let hip = 0;
  for (const p of soup.pos) if (Math.abs(p.y - m.crotch) < 0.06 && Math.abs(p.x) < 0.3) hip = Math.max(hip, Math.abs(p.x));
  const mid = (m.waist + m.neck[1]) / 2;
  holster('larga', 'spine_03', [-0.185, mid - 0.16, -depth - 0.05], [-0.1, 1, 0], [0, 0, -1]);
  holster('arco', 'spine_03', [-0.185, mid - 0.06, -depth - 0.05], [-1, 0, 0], [0, 1, 0]);
  holster('golpe', 'spine_03', [0.185, mid + 0.2, -depth - 0.05], [0.12, -1, 0], [0, 0, -1]);
  holster('corta', 'thigh_r', [-hip - 0.03, m.crotch - 0.02, 0], [0, -1, 0.05], [0, 0, 1]);
  return owned;
}

async function loadParts(profile: CharacterProfile) {
  const packHair = profile.hairStyle === 'corto_tactico' ? 'm' : profile.hairStyle === 'largo_lacio' ? 'f' : null;
  const [body, a1, a2, hair] = await Promise.all([
    loadGlb(`cuerpo_${profile.body}.glb`), loadGlb('anim_1.glb'), loadGlb('anim_2.glb'),
    packHair ? loadGlb(`pelo_${packHair}.glb`) : null,
  ]);
  return {
    model: cloneSkinned(body.scene),
    clips: [...a1.animations, ...a2.animations],
    hair: hair && packHair ? { scene: hair.scene, from: METRICS[packHair] } : null,
  };
}

const npcs = new Map<string, Promise<() => PlayerAvatar>>();

/** Viste una sola vez cada aspecto; cada copia comparte geometría y tiene sus materiales para el destello del golpe. */
export function loadNpc(look: NpcLook): Promise<() => PlayerAvatar> {
  let p = npcs.get(look.id);
  if (!p) {
    p = loadParts(look.profile).then(({ model, clips, hair }) => {
      const rig = rigFor(look.profile.body, model, clips);
      dress(model, look.profile, hair, look);
      return () => {
        const copy = cloneSkinned(model);
        let skeleton: THREE.Skeleton | null = null;
        copy.traverse((o) => {
          const mesh = o as THREE.SkinnedMesh;
          if (!mesh.isMesh) return;
          const src = mesh.material as THREE.MeshStandardMaterial;
          const mat = src.clone();
          mat.onBeforeCompile = src.onBeforeCompile;
          mat.customProgramCacheKey = src.customProgramCacheKey;
          mesh.material = mat;
          if (!mesh.isSkinnedMesh) return;
          // clone() repite el esqueleto en cada malla; con uno basta.
          if (skeleton) { mesh.skeleton.dispose(); mesh.skeleton = skeleton; } else skeleton = mesh.skeleton;
          mesh.frustumCulled = true;
          mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2);
        });
        // Los materiales no se liberan: Three.js volvería a compilar el sombreador en la siguiente aparición.
        return new PlayerAvatar(copy, rig, look.profile, [], look.infected);
      };
    });
    p.catch(() => npcs.delete(look.id));
    npcs.set(look.id, p);
  }
  return p;
}

export class PlayerAvatar {
  readonly root = new THREE.Group();
  readonly height: number;
  private mixer: THREE.AnimationMixer;
  private bones: Record<string, THREE.Object3D> = {};
  private lower: Record<string, THREE.AnimationAction> = {};
  private upper: Record<string, THREE.AnimationAction> = {};
  private curLower = '';
  private curUpper = '';
  private hipYaw = 0;
  private gunWeight = 0;
  private aimBlend = 0;
  private lean = 0;
  private gaze = 0;
  private bladeTilt = 0;
  private bodyYaw = 0;
  private gunDir = new THREE.Vector3(0, 0, 1);
  /** Huesos que se corrigen a mano, con el giro que les dio la animación. */
  private posed: Array<[THREE.Object3D, THREE.Quaternion]> = [];

  static async load(profile: CharacterProfile): Promise<PlayerAvatar> {
    const { model, clips, hair } = await loadParts(profile);
    const rig = rigFor(profile.body, model, clips);
    return new PlayerAvatar(model, rig, profile, dress(model, profile, hair));
  }

  /** `owned`: lo creado solo para este perfil; lo compartido entre personajes queda en caché. */
  constructor(model: THREE.Object3D, private rig: Rig, profile: CharacterProfile, private owned: Array<{ dispose(): void }>, infected = false) {
    this.root.add(model);
    // Alto de la suela.
    model.position.y = 0.018;
    this.height = profile.heightCm / 100 / METRICS[profile.body].height;
    model.traverse((o) => { this.bones[o.name] ??= o; });
    // Siempre se lleva algo en la mano, menos los infectados.
    for (const [n, q] of infected ? rig.claw : rig.grip) this.bones[n].quaternion.copy(q);
    this.mixer = new THREE.AnimationMixer(model);
    for (const n of ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'Head', ...['upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot'].flatMap((b) => [`${b}_l`, `${b}_r`])]) {
      this.posed.push([this.bones[n], this.bones[n].quaternion.clone()]);
    }
    const idle = infected ? 'Zombie_Idle_Loop' : 'Idle_Loop';
    this.play('lower', idle, 0);
    this.play('upper', idle, 0);
    // Que un grupo no respire al mismo compás.
    if (infected) this.mixer.update(Math.random() * 3);
  }

  /** Donde va colgada un arma que no está en la mano. */
  holster(slot: 'golpe' | 'corta' | 'larga' | 'arco'): THREE.Object3D | undefined {
    return this.root.getObjectByName(`funda_${slot}`);
  }

  /** Mallas que destellan al recibir un golpe. */
  flashMeshes(): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.glow) out.push(o as THREE.Mesh); });
    return out;
  }

  /** Centro de la cabeza en el mundo, para los disparos. */
  headCenter(out: THREE.Vector3): THREE.Vector3 {
    return out.set(0, 0.1, 0.02).applyMatrix4(this.bones.Head.matrixWorld);
  }

  private play(layer: 'lower' | 'upper', name: string, fade: number, timeScale = 1) {
    const set = layer === 'lower' ? this.lower : this.upper;
    const cur = layer === 'lower' ? this.curLower : this.curUpper;
    const next = (set[name] ??= this.mixer.clipAction(this.rig[layer][name]));
    next.timeScale = timeScale;
    if (cur === name) return next;
    const prev = set[cur];
    next.reset().play();
    next.timeScale = timeScale;
    if (prev) {
      // Los dos pies siguen el mismo compás al cambiar de paso.
      if (CLIP_SPEED[cur] && CLIP_SPEED[name]) next.time = (prev.time / prev.getClip().duration) * next.getClip().duration;
      if (fade > 0) next.crossFadeFrom(prev, fade, false);
      else prev.stop();
    }
    if (layer === 'lower') this.curLower = name;
    else this.curUpper = name;
    return next;
  }

  /** Coloca una capa en un punto exacto del clip: el motor manda en la duración de la acción. */
  private jolt = { x: 0, z: 0, power: 0, t: 1 };

  /** Sacudida del torso hacia (x, z), en el mundo. */
  flinch(x: number, z: number, power: number) {
    const d = Math.hypot(x, z) || 1;
    this.jolt = { x: x / d, z: z / d, power, t: 0 };
  }

  private scrub(layer: 'lower' | 'upper', name: string, t: number, from = 0, to = 1) {
    const action = this.play(layer, name, 0.08, 0);
    action.time = action.getClip().duration * Math.min(0.999, from + (to - from) * t);
  }

  update(dt: number, s: AvatarState, mount?: THREE.Object3D) {
    const damp = THREE.MathUtils.damp;
    const ranged = GRIPS[s.weapon];
    const gait = pickGait(s.vx, s.vz, s.yaw, s.crouching, s.sprinting);
    let hipGoal = 0;
    let gunGoal = ranged ? 1 : 0;
    let lean = 0;
    let yaw = 0;

    const both = (fn: (layer: 'lower' | 'upper') => void) => { fn('lower'); fn('upper'); };
    if (s.dead) {
      both((l) => {
        const a = this.play(l, 'Death01', 0.12);
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
      });
      gunGoal = 0;
    } else if (s.recoil != null) {
      const p = s.recoil;
      const back = p < 0.22 ? p / 0.22 : 1 - ((p - 0.22) / 0.78) ** 2;
      both((l) => this.scrub(l, 'Hit_Knockback', 0.03 + 0.045 * back));
      gunGoal = 0;
    } else if (s.stagger != null) {
      both((l) => this.scrub(l, 'Hit_Chest', s.stagger!));
      gunGoal = 0;
    } else if (s.vault !== null) {
      both((l) => this.play(l, 'Jump_Loop', 0.08));
      gunGoal = 0;
    } else if (s.infected) {
      const speed = Math.hypot(s.vx, s.vz);
      const pace = speed < 0.3 ? 'Zombie_Idle_Loop' : speed < 2.7 ? 'Zombie_Walk_Fwd_Loop' : 'Jog_Fwd_Loop';
      const rate = CLIP_SPEED[pace] ? THREE.MathUtils.clamp(speed / CLIP_SPEED[pace], 0.5, 2.2) : 1;
      if (s.melee !== null) this.scrub('upper', 'Zombie_Scratch', s.melee);
      // Corren con las piernas de cualquiera, pero el torso sigue siendo el de un infectado.
      else this.play('upper', speed < 0.3 ? 'Zombie_Idle_Loop' : 'Zombie_Walk_Fwd_Loop', 0.2, speed < 2.7 ? rate : 1.6);
      if (s.melee !== null && speed < 0.3) this.scrub('lower', 'Zombie_Scratch', s.melee);
      else this.play('lower', pace, 0.2, rate);
    } else if (s.roll) {
      both((l) => {
        const a = this.play(l, 'Roll', 0.06, 2);
        if (a.time < 0.2) a.time = 0.2;
      });
      yaw = s.rollYaw - s.yaw;
      gunGoal = 0;
    } else if (s.slide) {
      both((l) => this.play(l, 'Slide_Loop', 0.1));
      if (!s.gunRaised) gunGoal = 0;
    } else if (s.zipline) {
      both((l) => this.play(l, 'Jump_Loop', 0.15));
      gunGoal = 0;
    } else if (s.wallRunSide !== 0) {
      both((l) => this.play(l, 'Sprint_Loop', 0.08, 1.2));
      lean = s.wallRunSide * -0.34;
      if (!s.gunRaised) gunGoal = 0;
    } else if (!s.grounded) {
      both((l) => this.play(l, 'Jump_Loop', 0.15));
    } else {
      const still = gait.clip.includes('Idle');
      this.play('lower', gait.clip, 0.16, gait.timeScale);
      hipGoal = gait.hipYaw;
      if (s.execution !== null || s.melee !== null) {
        const t = (s.execution ?? s.melee)!;
        const clip = s.execution !== null ? 'Sword_Attack' : s.meleeStep === 2 ? 'Sword_Regular_B' : s.meleeStep === 3 ? 'Sword_Attack' : 'Sword_Regular_A';
        this.scrub('upper', clip, t);
        if (still && !s.crouching) this.scrub('lower', clip, t);
      } else if (s.guarding && !ranged) {
        this.scrub('upper', 'Sword_Block', 0.4);
      } else {
        // Al correr con un arma de fuego el torso no se balancea como si fuera desarmado.
        this.play('upper', ranged && s.gunRaised ? 'Pistol_Idle_Loop' : gait.clip, 0.16, ranged && s.gunRaised ? 1 : gait.timeScale);
      }
    }
    // El mezclador no reescribe un hueso cuya animación no cambió: sin esto los giros de abajo se irían sumando.
    for (const [bone, q] of this.posed) bone.quaternion.copy(q);
    this.mixer.update(dt);
    for (const [bone, q] of this.posed) q.copy(bone.quaternion);

    this.gunWeight = damp(this.gunWeight, gunGoal, 14, dt);
    this.aimBlend = damp(this.aimBlend, ranged && s.gunRaised ? 1 : 0, 14, dt);
    this.hipYaw = damp(this.hipYaw, hipGoal, 12, dt);
    this.lean = damp(this.lean, lean, 12, dt);
    this.bodyYaw = s.roll ? Math.atan2(Math.sin(yaw), Math.cos(yaw)) : damp(this.bodyYaw, 0, 12, dt);
    this.root.rotation.set(0, this.bodyYaw, this.lean);
    // Inclinado sobre el muro: los pies quedan contra él.
    this.root.position.x = this.lean * 0.7;
    this.root.updateWorldMatrix(true, true);

    const B = this.bones;
    if (Math.abs(this.hipYaw) > 0.01) {
      // La cadera mira hacia donde se camina y el torso sigue al frente.
      rotateWorld(B.pelvis, _q.setFromAxisAngle(UP, this.hipYaw));
      rotateWorld(B.spine_01, _q.setFromAxisAngle(UP, -this.hipYaw));
    }

    if (this.jolt.t < 0.5) {
      this.jolt.t += dt;
      // Entra de golpe y se devuelve con un rebote.
      const k = this.jolt.power * joltCurve(this.jolt.t);
      const axis = new THREE.Vector3(this.jolt.z, 0, -this.jolt.x);
      for (const [bone, share] of [[B.spine_01, 0.3], [B.spine_03, 0.45], [B.Head, 0.4]] as const) rotateWorld(bone, _q.setFromAxisAngle(axis, k * share));
    }

    this.gunDir.lerp(_a.set(s.gunDir.x, s.gunDir.y, s.gunDir.z), 1 - Math.exp(-(s.gunRaised ? 40 : 12) * dt)).normalize();
    // Antes de colocar el arma, para que siga a la mano ya corregida.
    if (s.vault) this.climb(s.vault);
    else if (s.wallRunSide < 0) this.touchWall();
    if (mount) {
      if (ranged && this.gunWeight > 0.02) this.holdGun(ranged, s, mount);
      else this.holdMelee(mount, dt, s.melee !== null || s.execution !== null || s.guarding);
      mount.visible = !s.zipline;
    }
    if (s.zipline) this.hangFrom();

    const free = !s.dead && s.stagger == null && s.recoil == null && !s.roll && s.vault === null && !s.slide;
    this.gaze = damp(this.gaze, free ? (s.infected ? 0.7 : 0.55 + 0.35 * this.aimBlend) : 0, 10, dt);
    if (this.gaze > 0.02) {
      // La cabeza mira al frente, o al blanco cuando apunta.
      _a.set(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(_q)).lerp(this.gunDir, this.aimBlend).normalize();
      _b.set(0, 0, 1).applyQuaternion(B.Head.getWorldQuaternion(_q));
      rotateWorld(B.Head, new THREE.Quaternion().slerp(_q.setFromUnitVectors(_b, _a), this.gaze));
    }
  }

  /** Arma cuerpo a cuerpo: sale por el lado del pulgar del puño derecho. */
  private holdMelee(mount: THREE.Object3D, dt: number, fighting: boolean) {
    const hand = this.bones.hand_r;
    // Ejes locales del hueso: +Y hacia los dedos, +Z hacia el pulgar, -X hacia la palma.
    _a.set(-0.03, 0.085, 0).applyMatrix4(hand.matrixWorld);
    // Al desplazarse la hoja se inclina hacia adelante para no taparse la cara.
    this.bladeTilt = THREE.MathUtils.damp(this.bladeTilt, fighting ? -0.25 : -0.85, 14, dt);
    const q = hand.getWorldQuaternion(new THREE.Quaternion()).multiply(_q.setFromAxisAngle(_x.set(1, 0, 0), this.bladeTilt));
    this.placeMount(mount, _a, q);
  }

  private holdGun(grip: GunGrip, s: AvatarState, mount: THREE.Object3D) {
    const B = this.bones;
    const w = this.gunWeight;
    const dir = this.gunDir;
    // Un poco de inclinación del torso acompaña a la mira.
    const pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)) * 0.45 * this.aimBlend;
    _x.crossVectors(UP, dir).normalize();
    rotateWorld(B.spine_02, _q.setFromAxisAngle(_x, -pitch * 0.5));
    rotateWorld(B.spine_03, _q.setFromAxisAngle(_x, -pitch * 0.5));

    _x.crossVectors(UP, dir).normalize();
    _y.crossVectors(dir, _x);
    const gunQ = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, _y, dir));
    const at = (o: THREE.Vector3, v: readonly number[]) => o.set(v[0], v[1], v[2]).applyQuaternion(gunQ);

    const shoulder = B.upperarm_r.getWorldPosition(new THREE.Vector3());
    const gun = at(new THREE.Vector3(), grip.hold).multiplyScalar(THREE.MathUtils.lerp(0.72, 1, this.aimBlend)).add(shoulder);

    const rightT = at(new THREE.Vector3(), grip.right).add(gun);
    const leftT = at(new THREE.Vector3(), grip.left).add(gun);
    if (s.reload !== null) {
      // La izquierda va dos veces del arma al cinturón.
      const k = (1 - Math.cos(s.reload * Math.PI * 4)) / 2;
      _c.set(0.16, 0.02, 0.14).applyQuaternion(this.root.getWorldQuaternion(_q)).add(B.pelvis.getWorldPosition(_b));
      leftT.lerp(_c, k);
    }
    const handR = B.hand_r.getWorldPosition(new THREE.Vector3()).lerp(rightT, w);
    const handL = B.hand_l.getWorldPosition(new THREE.Vector3()).lerp(leftT, w);
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    solveTwoBone(B.upperarm_r, B.lowerarm_r, B.hand_r, handR, _pole.set(-0.7, -1, -0.2).applyQuaternion(facing));
    solveTwoBone(B.upperarm_l, B.lowerarm_l, B.hand_l, handL, _pole.set(0.7, -1, -0.1).applyQuaternion(facing));

    const qR = gunQ.clone().multiply(this.rig.wristR);
    const qL = gunQ.clone();
    if (grip.leftUnder) {
      // Palma hacia arriba y dedos cruzados bajo el guardamanos.
      _y.set(-0.55, 0.15, 0.8).normalize();
      _z.set(0.8, 0.1, 0.55).addScaledVector(_y, -_z.dot(_y)).normalize();
      _x.crossVectors(_y, _z);
      qL.multiply(_q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)));
    } else qL.multiply(this.rig.wristL);
    this.turnHand(B.hand_r, qR, w);
    this.turnHand(B.hand_l, qL, w);
    this.placeMount(mount, gun, gunQ);
  }

  private reach(limb: 'arm' | 'leg', side: 'l' | 'r', target: THREE.Vector3, pole: THREE.Vector3, weight = 1) {
    const B = this.bones;
    const [a, b, c] = limb === 'arm' ? ['upperarm', 'lowerarm', 'hand'] : ['thigh', 'calf', 'foot'];
    const tip = B[`${c}_${side}`];
    const goal = tip.getWorldPosition(new THREE.Vector3()).lerp(target, weight);
    solveTwoBone(B[`${a}_${side}`], B[`${b}_${side}`], tip, goal, pole);
  }

  /** Manos sobre el borde real y pies que lo libran o se apoyan en su cara. */
  private climb(v: ParkourMove & { t: number }) {
    const B = this.bones;
    const ramp = (a: number, b: number) => THREE.MathUtils.smoothstep(v.t, a, b);
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(facing);
    const left = new THREE.Vector3(1, 0, 0).applyQuaternion(facing);
    const feet = this.root.getWorldPosition(new THREE.Vector3());
    const edge = new THREE.Vector3(v.edge.x, v.edge.y, v.edge.z);
    const spot = (base: THREE.Vector3, side: number, up: number, ahead: number) =>
      base.clone().addScaledVector(left, side).addScaledVector(UP, up).addScaledVector(fwd, ahead);
    const bow = (angle: number) => {
      _x.copy(left);
      rotateWorld(B.spine_01, _q.setFromAxisAngle(_x, angle * 0.5));
      rotateWorld(B.spine_03, _q.setFromAxisAngle(_x, angle * 0.5));
    };
    const knees = fwd.clone().addScaledVector(UP, 0.3);
    if (v.over) {
      const air = ramp(0.1, 0.35) * (1 - ramp(0.7, 0.95));
      // La mano izquierda se apoya y las piernas pasan recogidas por la derecha.
      rotateWorld(B.pelvis, _q.setFromAxisAngle(_z.copy(fwd), -0.5 * air));
      bow(1.1 * air);
      const plant = ramp(0.15, 0.35) * (1 - ramp(0.6, 0.75));
      const palm = spot(edge, 0.3, 0.05, 0.4);
      this.reach('arm', 'l', palm, left.clone().addScaledVector(fwd, -0.6), plant);
      this.turnHand(B.hand_l, this.flatHand(fwd), plant);
      this.reach('leg', 'l', spot(feet, -0.22, 0.62, 0.14), knees, air);
      this.reach('leg', 'r', spot(feet, -0.4, 0.6, 0.4), knees, air);
      return;
    }
    const grip = ramp(GRAB * 0.35, GRAB * 0.9) * (1 - ramp(0.84, 0.96));
    const up = ramp(GRAB, MANTLE);
    bow(0.7 * up * (1 - ramp(0.8, 1)));
    for (const side of ['l', 'r'] as const) {
      const sx = side === 'l' ? 1 : -1;
      this.reach('arm', side, spot(edge, sx * 0.24, 0.04, 0.06), left.clone().multiplyScalar(sx).addScaledVector(fwd, -0.8), grip);
      this.turnHand(B[`hand_${side}`], this.flatHand(fwd), grip);
      // Las puntas empujan contra la cara; al final la derecha pisa arriba y la izquierda la sigue.
      const onTop = side === 'r' ? ramp(MANTLE - 0.16, MANTLE + 0.04) : ramp(MANTLE + 0.04, 0.92);
      const wall = spot(edge, sx * 0.13, 0, -0.16);
      wall.y = Math.min(feet.y + (side === 'r' ? 0.18 + 0.3 * up : 0.12), v.edge.y - 0.12);
      const step = spot(edge, sx * 0.13, 0.1, side === 'r' ? 0.3 : 0.2);
      const lift = Math.sin(onTop * Math.PI) * 0.12;
      this.reach('leg', side, wall.lerp(step, onTop).addScaledVector(UP, lift), knees, ramp(GRAB * 0.4, GRAB) * (1 - ramp(0.92, 1)));
    }
  }

  /** Palma hacia abajo y dedos al frente. Ejes del hueso: +Y hacia los dedos, -X hacia la palma. */
  private flatHand(fwd: THREE.Vector3) {
    const x = UP.clone();
    const z = new THREE.Vector3().crossVectors(x, fwd);
    return new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(x, fwd, z));
  }

  /** Con el muro a la izquierda, la mano libre lo va rozando; la derecha lleva el arma. */
  private touchWall() {
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    const target = new THREE.Vector3(0.42, -0.1, 0.3).applyQuaternion(facing).add(this.bones.upperarm_l.getWorldPosition(_a));
    this.reach('arm', 'l', target, new THREE.Vector3(0, -1, -0.5).applyQuaternion(facing), Math.min(0.9, this.lean * 3));
  }

  private hangFrom() {
    const B = this.bones;
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    for (const side of ['r', 'l'] as const) {
      const sx = side === 'l' ? 1 : -1;
      const t = new THREE.Vector3(sx * 0.12, 0.5, 0.05).applyQuaternion(facing).add(B.neck_01.getWorldPosition(_a));
      solveTwoBone(B[`upperarm_${side}`], B[`lowerarm_${side}`], B[`hand_${side}`], t, _pole.set(sx, 0, 0.4).applyQuaternion(facing));
    }
  }

  private turnHand(hand: THREE.Object3D, world: THREE.Quaternion, weight: number) {
    hand.parent!.getWorldQuaternion(_q).invert();
    hand.quaternion.slerp(_q.multiply(world), weight);
    hand.updateWorldMatrix(false, true);
  }

  private placeMount(mount: THREE.Object3D, pos: THREE.Vector3, q: THREE.Quaternion) {
    const parent = mount.parent!;
    parent.updateWorldMatrix(true, false);
    mount.position.copy(parent.worldToLocal(pos.clone()));
    parent.getWorldQuaternion(_q2).invert();
    mount.quaternion.copy(_q2.multiply(q));
  }

  dispose() {
    this.mixer.stopAllAction();
    this.owned.forEach((o) => o.dispose());
    this.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) (o as THREE.SkinnedMesh).skeleton.dispose(); });
    this.root.removeFromParent();
  }
}
