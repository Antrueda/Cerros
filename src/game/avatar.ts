import * as THREE from 'three';
import { fist, gripHandle, type HandGrip, type HandPose, type RestFingers } from './hands';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { buildHair, buildOffset, clip, METRICS, shapeFace, shapeFigure, toGeometry, weld, type BodyMetrics } from './bodyGeometry';
import { buildFungus, buildMask, type NpcLook } from './npc';
import { distant } from './distant';
import { addGrime, addLife, buildHat, buildHelmet, buildHolster, buildOutfit, buildPack, buildQuiver, fabricMaterial, hairMaterial, hatLine, sewOutfit, WOUNDS, woundable } from './wardrobe';
import type { Fall } from './falls';
import { LimpBody, type Walls } from './ragdoll';
import { GRAB, MANTLE, type ParkourMove } from './parkour';
import { finisherPose, type Finisher, type Shamble, type Swing } from './combat';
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
  /** El golpe en curso; `melee` es entonces el punto de su clip. */
  swing?: Swing | null;
  /** Remate en curso: segundos desde que empezó y cuello de la víctima (mundo). */
  finish?: { f: Finisher; t: number; neck: { x: number; y: number; z: number } } | null;
  /** Lo están rematando: cuánto lleva la pose (0..1). */
  victim?: { kind: Finisher['victim']; t: number } | null;
  /** Paso corto para esquivar: avance de 0 a 1 y hacia dónde (mundo). */
  step?: { t: number; x: number; z: number } | null;
  /** Algo que se hace con las manos sin dejar de moverse: avance de 0 a 1 y, al recoger, dónde está (mundo). */
  act?: { kind: 'recoger' | 'curar' | 'lanzar'; t: number; at?: { x: number; y: number; z: number } } | null;
  /** Andar propio de un infectado, y tropezón en curso (0..1). */
  shamble?: Shamble;
  stumble?: number | null;
  /** Oficio de quien está en el refugio: clip que repite mientras no camina. */
  doing?: string | null;
  /** Salto o subida en curso, con su avance de 0 a 1. */
  vault: (ParkourMove & { t: number }) | null;
  /** En el aire: velocidad hacia arriba, si venía corriendo y el borde al que quiere llegar. */
  air?: { vy: number; run: boolean; ledge: { x: number; y: number; z: number } | null } | null;
  /** Flexiona las piernas antes de saltar. */
  windup?: boolean;
  /** Acaba de caer: avance de 0 a 1, y si cayó de alto sin rodar. */
  land?: { t: number; hard: boolean } | null;
  /** Arrodillado, arreglando algo. */
  kneel?: boolean;
  /** Avance de 0 a 1 mientras se desliza. */
  slide: number | null;
  wallRunSide: number;
  /** Colgado de la tirolesa: avance del agarre de 0 a 1, balanceo hacia atrás y centro de la barra (mundo). */
  zipline: { grab: number; swing: number; bar: { x: number; y: number; z: number } } | null;
  roll: boolean;
  /** Hacia dónde rueda (mundo). */
  rollYaw: number;
  /** Altura del piso bajo un punto del mundo, para apoyar cada pie en su escalón. */
  ground?: (x: number, z: number, y: number) => number;
  /** Escalera que se pisa: sube > 0, baja < 0. */
  slope?: number;
  /** Cambio de arma: guarda `from` en su funda y saca `to`; de 0 a 1. `weapon` es la que está en la mano. */
  swap?: { from: WeaponId; to: WeaponId; t: number } | null;
  /** Infectados: otra forma de andar, y golpean con las manos. */
  infected?: boolean;
  /** 0..1: aturdido y abierto a un remate. */
  stagger?: number | null;
  /** Echado hacia atrás por un golpe: 0 empieza, 1 ya se repuso. */
  recoil?: number | null;
  /** Con qué gesto recibe el golpe. */
  hurt?: 'pecho' | 'cabeza' | 'atras';
  /** Muerto: el empujón con que cae. Sin él usa la animación, de la que sí se puede levantar. */
  fall?: Fall;
  /** Saca de los muros a un cuerpo que cae. */
  walls?: Walls;
}

/** De pie y sin hacer nada; los demás personajes solo cambian lo que usan. */
export const STANDING: AvatarState = {
  weapon: 'machete', vx: 0, vz: 0, yaw: 0, grounded: true, crouching: false, sprinting: false, guarding: false, dead: false,
  gunDir: { x: 0, y: 0, z: 1 }, gunRaised: false, reload: null, melee: null, vault: null,
  slide: null, wallRunSide: 0, zipline: null, roll: false, rollYaw: 0,
};

/** Impulso del salto (m/s), para saber en qué parte del vuelo va. */
export const JUMP_SPEED = 7.6;
/** Avance del vuelo: 0 al despegar, 0.5 en lo más alto y 1 al llegar al mismo piso. */
export const flight = (vy: number) => Math.min(1, Math.max(0, (JUMP_SPEED - vy) / (2 * JUMP_SPEED)));
/** Momento de Sprint_Loop con la zancada más abierta, y cuánto falta desde ahí para que pise el pie de adelante. */
const STRIDE = { left: 0.86, right: 0.36, toContact: 0.14 };

/** Velocidad (m/s) a la que los pies de cada clip no patinan. */
const CLIP_SPEED: Record<string, number> = { Walk_Loop: 1.6, Jog_Fwd_Loop: 5.2, Sprint_Loop: 8.4, Crouch_Fwd_Loop: 1.3, Zombie_Walk_Fwd_Loop: 1.1 };

export interface Gait {
  clip: string;
  timeScale: number;
  /** Giro de la cadera respecto al cuerpo. */
  hipYaw: number;
  /** Largo del paso respecto al del clip: en las escaleras es más corto. */
  stride: number;
}

/** Largo de medio ciclo (m) al pisar escalones: menos que en plano, para no estirar las piernas. */
const STAIR_STEP: Record<string, number> = { Walk_Loop: 0.66, Jog_Fwd_Loop: 0.82 };
const HALF_CYCLE: Record<string, number> = { Walk_Loop: 0.667, Jog_Fwd_Loop: 0.467 };

/** Elige el paso y gira la cadera: no hay clips de caminar de lado ni hacia atrás. */
export function pickGait(vx: number, vz: number, yaw: number, crouching: boolean, sprinting: boolean, stairs = false): Gait {
  const speed = Math.hypot(vx, vz);
  if (speed < 0.3) return { clip: crouching ? 'Crouch_Idle_Loop' : 'Idle_Loop', timeScale: 1, hipYaw: 0, stride: 1 };
  let rel = Math.atan2(vx, vz) - yaw;
  rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  const back = Math.abs(rel) > THREE.MathUtils.degToRad(100);
  if (back) rel -= Math.sign(rel) * Math.PI;
  const clip = crouching ? 'Crouch_Fwd_Loop' : sprinting && !stairs ? 'Sprint_Loop' : speed < (stairs ? 2.4 : 2.8) ? 'Walk_Loop' : 'Jog_Fwd_Loop';
  const stride = stairs && STAIR_STEP[clip] ? STAIR_STEP[clip] / (CLIP_SPEED[clip] * HALF_CYCLE[clip]) : 1;
  const rate = THREE.MathUtils.clamp(speed / CLIP_SPEED[clip] / stride, 0.6, 2.4);
  return { clip, timeScale: back ? -rate : rate, hipYaw: THREE.MathUtils.clamp(rel, -1.25, 1.25), stride };
}

interface GunGrip {
  /** Puño del arma respecto al hombro: derecha, arriba y adelante de la mira. */
  hold: [number, number, number];
  /** Cuánto se perfila el torso para que la izquierda alcance (radianes). */
  blade: number;
  /** En descanso: hacia dónde queda el cañón y dónde el puño respecto al hombro derecho (izquierda, arriba, adelante del cuerpo). */
  low: { dir: [number, number, number]; at: [number, number, number]; blade: number };
  /** Cómo la toma cada mano, en ejes del arma (x izquierda, y arriba, z cañón). */
  right: HandGrip;
  left: HandGrip;
}

export const GRIPS: Partial<Record<WeaponId, GunGrip>> = {
  pistol: {
    hold: [-0.02, -0.1, 0.46],
    blade: 0.12,
    low: { dir: [0.3, -0.72, 0.62], at: [0.13, -0.33, 0.26], blade: 0.05 },
    right: { handle: { at: [0, 0.035, -0.035], axis: [0, 0.97, 0.24], half: [0.016, 0.026] }, palm: [-0.88, 0, -0.48], thumb: [0, 0.97, 0.24], indexAt: [0.004, 0.058, 0.036], thumbAt: [0.026, 0.082, 0.03] },
    // La izquierda envuelve los dedos de la derecha.
    left: { handle: { at: [0.004, 0.02, -0.02], axis: [0, 0.97, 0.24], half: [0.026, 0.034] }, palm: [0.97, 0, -0.25], thumb: [0, 0.9, 0.44], thumbAt: [0.036, 0.066, 0.05] },
  },
  shotgun: {
    // La culata termina en el hombro, no detrás de él.
    hold: [0.06, -0.08, 0.38],
    blade: 0.85,
    low: { dir: [0.7, -0.46, 0.55], at: [0.03, -0.21, 0.2], blade: 0.3 },
    right: { handle: { at: [0, 0.02, -0.03], axis: [0, 0.62, 0.78], half: [0.018, 0.024] }, palm: [-0.9, 0.25, -0.36], thumb: [0, 0.85, 0.53], indexAt: [-0.004, 0.0, 0.055], thumbAt: [0.022, 0.05, 0.012] },
    left: { handle: { at: [0, 0.02, 0.33], axis: [0, 0, 1], half: [0.022, 0.024] }, palm: [0.45, -0.9, 0], thumb: [0.5, 0, 0.85] },
  },
  ballesta: {
    hold: [0.0, -0.06, 0.3],
    blade: 0.5,
    low: { dir: [0.72, -0.42, 0.55], at: [0.04, -0.27, 0.22], blade: 0.3 },
    right: { handle: { at: [0, -0.01, -0.06], axis: [0, 0, 1], half: [0.022, 0.032] }, palm: [-0.8, 0.5, -0.3], thumb: [0, 0.6, 0.8], indexAt: [-0.032, -0.02, 0.02] },
    left: { handle: { at: [0, 0.02, 0.24], axis: [0, 0, 1], half: [0.036, 0.036] }, palm: [0.45, -0.9, 0], thumb: [0.5, 0, 0.85] },
  },
  // El arco va en la mano izquierda; la derecha queda en la cuerda.
  bow: {
    hold: [0.02, -0.02, 0.44],
    blade: 0.55,
    low: { dir: [0.45, -0.6, 0.66], at: [0.12, -0.3, 0.33], blade: 0.25 },
    right: { handle: { at: [0, 0.01, -0.09], axis: [0.2, 1, 0], half: [0.006, 0.006] }, palm: [-0.5, 0, -0.85], thumb: [0, 1, 0] },
    left: { handle: { at: [0, 0, 0.045], axis: [0.2, 1, 0], half: [0.026, 0.026] }, palm: [0.5, 0, -0.85], thumb: [0, 1, 0] },
  },
};

/** Momentos del cambio de arma: la primera ya quedó en su funda, y la segunda ya está en la mano. */
export const SWAP = { stowed: 0.42, drawn: 0.56, seconds: 0.8 };

/** La carabina de Mateo y de los saqueadores. */
const CARBINE: GunGrip = {
  hold: [0.0, -0.1, 0.3],
  blade: 0.4,
  low: { dir: [0.72, -0.42, 0.55], at: [0.03, -0.27, 0.2], blade: 0.3 },
  right: { handle: { at: [0, -0.035, -0.03], axis: [0, 0.955, 0.296], half: [0.02, 0.022] }, palm: [-0.88, 0, -0.48], thumb: [0, 0.955, 0.296], indexAt: [0, -0.02, 0.045] },
  left: { handle: { at: [0, 0.016, 0.24], axis: [0, 0, 1], half: [0.024, 0.024] }, palm: [0.45, -0.9, 0], thumb: [0.5, 0, 0.85] },
};

/** Radio de la empuñadura de cada arma de golpe y de la barra de la tirolesa. */
const MELEE_RADIUS = 0.025;
export const BAR_RADIUS = 0.016;
/** De la barra a los pies con los brazos casi estirados, para una altura normal. */
export const ZIP_REACH = 1.93;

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
  /** Dedos con la mano abierta, y manos ya acomodadas sobre cada mango. */
  rest: RestFingers;
  hands: Map<string, HandPose>;
  /** Dedos de los infectados. */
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
  const rig: Rig = { lower: {}, upper: {}, rest: new Map(), hands: new Map(), claw: new Map() };
  model.traverse((o) => { if (isFinger(o.name)) rig.rest.set(o.name, { p: o.position.clone(), q: o.quaternion.clone() }); });
  for (const c of clips) {
    const part = (name: string, keep: (t: string) => boolean) =>
      new THREE.AnimationClip(`${c.name}:${name}`, c.duration, c.tracks.filter((t) => keep(t.name)).map(fit));
    rig.lower[c.name] = part('piernas', isLower);
    rig.upper[c.name] = part('torso', (t) => !isLower(t) && !isFinger(t));
  }
  const mixer = new THREE.AnimationMixer(model);
  const claw = mixer.clipAction(clips.find((c) => c.name === 'Zombie_Idle_Loop')!).play();
  mixer.update(0);
  model.traverse((o) => { if (isFinger(o.name)) rig.claw.set(o.name, o.quaternion.clone()); });
  claw.stop();
  mixer.uncacheRoot(model);
  rigs.set(body, rig);
  return rig;
}

function moveFace(geo: THREE.BufferGeometry, m: BodyMetrics, face: CharacterProfile['faceShape'], own?: NpcLook['face']) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    shapeFace(_a.fromBufferAttribute(pos, i), m, face, own);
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
  const attach = (bone: string, obj: THREE.Object3D, holder = new THREE.Group()) => {
    holder.matrixAutoUpdate = false;
    holder.matrix.copy(skeleton.boneInverses[names.indexOf(bone)]);
    holder.add(obj);
    if (!holder.parent) skeleton.bones[names.indexOf(bone)].add(holder);
    obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) { mesh.castShadow = true; owned.push(mesh.geometry, mesh.material as THREE.Material); }
    });
  };

  const garments = buildOutfit(soup, m, profile.outfit, names, !look || Boolean(look.pack));
  // La camisa es siempre la primera prenda.
  const clothes: Parameters<typeof sewOutfit>[0] = garments.map((g, i) => (i ? g : { ...g, pattern: look?.pattern }));
  if (look?.mask) clothes.push({ geometry: buildMask(soup, m), color: look.mask, kind: 'tela' });
  addSkinned(sewOutfit(clothes), fabricMaterial(infected));

  const hidden = soup.pos.map((p) => garments.some((g) => g.covers(p) > 0.018));
  const hasHat = profile.outfit.hat !== 'ninguno' || Boolean(look?.helmet);
  let hairGeo = buildHair(soup, m, profile.hairStyle);
  if (hasHat) hairGeo = toGeometry(clip(weld(hairGeo).soup, hatLine(m)));
  // Las trenzas cuelgan libres: no siguen la forma del mentón.
  if (profile.hairStyle !== 'trenzas_afro') moveFace(hairGeo, m, profile.faceShape, look?.face);
  addSkinned(hairGeo, hairMaterial(profile.hairColor, /rapado|rizado/.test(profile.hairStyle) ? 0.95 : 0.62));
  if (look?.fungus) {
    const glow = look.fungus === 'jefe';
    addSkinned(
      buildFungus(soup, m, look.fungus, names),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, emissive: glow ? 0xc24914 : 0x3a1c08, emissiveIntensity: glow ? 0.55 : 0.3 }),
    ).userData.glow = true;
  }
  // La cara se moldea al final para que un mentón largo no cuente como cuello.
  for (const p of soup.pos) shapeFace(p, m, profile.faceShape, look?.face);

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
      else if (look) addLife(mat, m, look.beard ?? 0, look.age ?? 0, profile.hairColor);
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
      moveFace(geo, m, profile.faceShape, look?.face);
      if (/Eyes/.test(mesh.name)) {
        mat.map = paintIris(mat.map!, profile.eyeColor);
        mat.roughness = 0.18;
        owned.push(mat.map);
      } else {
        // Cejas y pestañas siempre más oscuras que el pelo: claras parecen gafas.
        tint(mat, `#${new THREE.Color(profile.hairColor).lerp(new THREE.Color('#1c1815'), 0.6).getHexString()}`, HAIR_BASE);
      }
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
  if (look?.helmet) attach('Head', new THREE.Mesh(buildHelmet(m), new THREE.MeshStandardMaterial({ color: look.helmet, roughness: 0.42, side: THREE.DoubleSide })));
  else if (hasHat) attach('Head', new THREE.Mesh(buildHat(m), new THREE.MeshStandardMaterial({ color: profile.outfit.hatColor, roughness: 0.9, side: THREE.DoubleSide })));

  if (look && !look.pack) return owned;
  let back = 0;
  for (const p of soup.pos) if (p.y > m.waist + 0.1 && p.y < m.neck[1] - 0.05 && Math.abs(p.x) < 0.1) back = Math.max(back, -p.z);
  const depth = back + (profile.outfit.outer === 'ninguna' ? 0.01 : 0.022);
  // Lo de la espalda va junto y se apoya en dos puntos de la piel (ver `carryPack`): la columna se dobla y el morral no.
  const load = new THREE.Group();
  load.name = 'espalda';
  const spots = [m.neck[1] - 0.07, m.waist + 0.06].map((y) => {
    let best = 0;
    soup.pos.forEach((p, i) => { if (p.z < m.neck[2] && Math.hypot(p.x, p.y - y) < Math.hypot(soup.pos[best].x, soup.pos[best].y - y)) best = i; });
    return { at: [0, soup.pos[best].y, soup.pos[best].z], skin: soup.skin[best].map(([j, w]) => [names[j], w]) };
  });
  load.userData = { spots, rest: Object.fromEntries(spots.flatMap((s) => s.skin.map(([n]) => [n, skeleton.boneInverses[names.indexOf(n as string)].toArray()]))) };
  attach('spine_03', buildPack(m, depth), load);
  // Fundas: el eje Z de cada una es el largo del arma.
  const holster = (name: string, bone: string, at: [number, number, number], along: [number, number, number], up: [number, number, number], on?: THREE.Group, sheath?: THREE.Mesh) => {
    const g = new THREE.Group();
    g.name = `funda_${name}`;
    _z.set(...along).normalize();
    _x.crossVectors(_y.set(...up), _z).normalize();
    _y.crossVectors(_z, _x);
    g.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    g.position.set(...at);
    if (sheath) g.add(sheath);
    attach(bone, g, on);
  };
  let hip = 0;
  let rear = 0;
  for (const p of soup.pos) if (Math.abs(p.y - m.crotch - 0.05) < 0.06 && Math.abs(p.x) < 0.3) {
    hip = Math.max(hip, Math.abs(p.x));
    // Hacia atrás y a la derecha, donde la mano que cuelga no la tropieza.
    rear = Math.max(rear, -p.x * 0.8 - p.z * 0.6);
  }
  const mid = (m.waist + m.neck[1]) / 2;
  holster('larga', 'spine_03', [-0.168, mid - 0.2, -depth - 0.07], [-0.03, 1, 0.03], [0, 0, -1], load);
  if (look) return owned;
  holster('arco', 'spine_03', [-0.185, mid - 0.06, -depth - 0.05], [-1, 0, 0], [0, 1, 0], load);
  // La de golpe va en el cinturón, a la izquierda: la derecha la alcanza cruzando por delante.
  holster('golpe', 'pelvis', [hip + 0.05, m.crotch + 0.13, 0.03], [0.16, -0.9, -0.4], [0, 0, 1]);
  attach('spine_03', buildQuiver([0.185, mid - 0.02, -depth - 0.06]), load);
  const leather = new THREE.Mesh(buildHolster(), new THREE.MeshStandardMaterial({ color: 0x3a2619, roughness: 0.7 }));
  holster('corta', 'pelvis', [-0.8 * (rear + 0.034), m.crotch + 0.09, -0.6 * (rear + 0.034)], [-0.1, -1, 0.12], [0.6, 0, 0.8], undefined, leather);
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
    p = loadParts(look.profile).then(async ({ model, clips, hair }) => {
      const rig = rigFor(look.profile.body, model, clips);
      dress(model, look.profile, hair, look);
      const heavy: THREE.Mesh[] = [];
      model.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g && (g.index?.count ?? g.attributes.position.count) > 2400) heavy.push(o as THREE.Mesh); });
      for (const m of heavy) m.geometry.userData.far = await distant(m.geometry, 0.2, 0.035);
      return () => {
        const copy = cloneSkinned(model);
        const wounds = { value: Array.from({ length: WOUNDS }, () => new THREE.Vector4(0, 0, 0, 0)) };
        let skeleton: THREE.Skeleton | null = null;
        copy.traverse((o) => {
          const mesh = o as THREE.SkinnedMesh;
          if (!mesh.isMesh) return;
          const src = mesh.material as THREE.MeshStandardMaterial;
          const mat = src.clone();
          if (mesh.isSkinnedMesh && !/_Eye/.test(mesh.name)) woundable(mat, src, wounds);
          else {
            mat.onBeforeCompile = src.onBeforeCompile;
            mat.customProgramCacheKey = src.customProgramCacheKey;
          }
          mesh.material = mat;
          if (!mesh.isSkinnedMesh) return;
          // clone() repite el esqueleto en cada malla; con uno basta.
          if (skeleton) { mesh.skeleton.dispose(); mesh.skeleton = skeleton; } else skeleton = mesh.skeleton;
          mesh.frustumCulled = true;
          mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 3);
        });
        // Los materiales no se liberan: Three.js volvería a compilar el sombreador en la siguiente aparición.
        const avatar = new PlayerAvatar(copy, rig, look.profile, [], look.infected, CARBINE);
        avatar.wounds = wounds.value;
        return avatar;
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
  private swing = 0;
  /** Cuánto sube o baja cada pie, y la cadera, respecto al piso plano de la animación. */
  private footLift = { l: 0, r: 0, hip: 0 };
  /** Altura en el mundo del escalón de cada pie. */
  private footY = { l: 0, r: 0 };
  private stride = 1;
  private isFar = false;
  private faceBits: THREE.Object3D[] = [];
  /** Heridas pintadas en piel y ropa (ver `woundable`). */
  wounds: THREE.Vector4[] = [];
  private nextWound = 0;
  private limp: LimpBody | null = null;
  /** Lo que hacen sonar los cuerpos: un pie que pisa, un golpe contra el piso o el arma que cae. */
  static noise: ((what: 'paso' | 'cuerpo' | 'arma', at: THREE.Vector3, power: number, who: PlayerAvatar) => void) | null = null;
  /** Vaivén de cada pie en la dirección en que se camina: pisa cuando deja de ir hacia adelante. */
  private tread = { l: { ahead: false, far: 0 }, r: { ahead: false, far: 0 } };
  private hush = 0;
  /** Cómo estaba el esqueleto antes de caer, para poder levantarse. */
  private upright: Array<{ b: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion }> = [];
  private loose: { at: THREE.Vector3; q: THREE.Quaternion; v: THREE.Vector3 } | null = null;
  /** La izquierda suelta la pistola al moverse, y cualquier arma al cambiarla. */
  private leftHold = 1;
  private gunDir = new THREE.Vector3(0, 0, 1);
  /** Huesos que se corrigen a mano, con el giro que les dio la animación. */
  private posed: Array<[THREE.Object3D, THREE.Quaternion]> = [];

  static async load(profile: CharacterProfile): Promise<PlayerAvatar> {
    const { model, clips, hair } = await loadParts(profile);
    const rig = rigFor(profile.body, model, clips);
    return new PlayerAvatar(model, rig, profile, dress(model, profile, hair));
  }

  /** `owned`: lo creado solo para este perfil; lo compartido entre personajes queda en caché. */
  constructor(model: THREE.Object3D, private rig: Rig, profile: CharacterProfile, private owned: Array<{ dispose(): void }>, infected = false, private longGun = GRIPS.shotgun!) {
    this.root.add(model);
    // Alto de la suela.
    model.position.y = 0.018;
    this.height = profile.heightCm / 100 / METRICS[profile.body].height;
    model.traverse((o) => { this.bones[o.name] ??= o; if (/_Eye(s|lashes|brows)$/.test(o.name)) this.faceBits.push(o); });
    if (infected) for (const [n, q] of rig.claw) this.bones[n].quaternion.copy(q);
    this.load = model.getObjectByName('espalda');
    this.mixer = new THREE.AnimationMixer(model);
    for (const n of ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', ...['upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot'].flatMap((b) => [`${b}_l`, `${b}_r`])]) {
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

  /** De lejos no se distinguen ojos, cejas ni pestañas. */
  setFar(far: boolean) {
    if (far === this.isFar) return;
    this.isFar = far;
    for (const m of this.faceBits) m.visible = !far;
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry?.userData.far) { m.userData.near = m.geometry; m.geometry = m.geometry.userData.far; }
      else if (!far && m.userData.near) m.geometry = m.userData.near;
    });
  }

  /** Mallas que destellan al recibir un golpe. */
  flashMeshes(): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.glow) out.push(o as THREE.Mesh); });
    return out;
  }

  /** Dónde queda el pecho en el plano, para el charco de un cuerpo caído. */
  chest(): [number, number] {
    const p = this.bones.spine_02.getWorldPosition(_a);
    return [p.x, p.z];
  }

  /** Centro de la cabeza en el mundo, para los disparos. */
  headCenter(out: THREE.Vector3): THREE.Vector3 {
    return out.set(0, 0.1, 0.02).applyMatrix4(this.bones.Head.matrixWorld);
  }

  /** Abre una herida en el punto del cuerpo más cercano a `at` (mundo). */
  wound(at: THREE.Vector3, size: number) {
    if (!this.wounds.length) return;
    let skin: THREE.SkinnedMesh | undefined;
    this.root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh && /Body/.test(o.name)) skin ??= o as THREE.SkinnedMesh; });
    if (!skin) return;
    const { skeleton } = skin;
    let near = Infinity;
    const rest = new THREE.Vector3();
    for (const n of ['Head', 'spine_01', 'spine_03', 'pelvis', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r']) {
      const i = skeleton.bones.indexOf(this.bones[n] as THREE.Bone);
      const d = this.bones[n].getWorldPosition(_a).distanceTo(at);
      if (d >= near) continue;
      near = d;
      // Del mundo al hueso, y del hueso al cuerpo en reposo.
      rest.copy(at).applyMatrix4(_m.copy(this.bones[n].matrixWorld).invert()).applyMatrix4(_m.copy(skeleton.boneInverses[i]).invert());
    }
    const pos = skin.geometry.attributes.position;
    let best = Infinity;
    for (let i = 0; i < pos.count; i++) {
      const d = _a.fromBufferAttribute(pos, i).distanceToSquared(rest);
      if (d < best) { best = d; _b.copy(_a); }
    }
    this.wounds[this.nextWound].set(_b.x, _b.y, _b.z, size);
    this.nextWound = (this.nextWound + 1) % this.wounds.length;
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

  /** Pie que va adelante en el salto en carrera; null en el piso. */
  private leap: 'left' | 'right' | null = null;
  private clock = 0;
  private flail = 0;
  private stretch = 0;
  private ledge = new THREE.Vector3();
  private dip = 0;
  private slideExit = 1;
  private before = { x: 0, z: 0 };
  private tilt = { ahead: 0, side: 0 };
  /** Cuánto lleva guardada el arma, a dos manos, con la punta al frente, y tropezando. */
  private away = 0;
  private twoHands = 0;
  private thrust = 0;
  private trip = 0;
  /** Del 0 al 1: la pierna buena va en el aire y el peso cae en la mala. */
  private hobble = 0;
  private bandage: THREE.Mesh | null = null;
  /** Cuánto se corrige la guardia del clip, y cuánto lleva quieto. */
  private ease = 1;
  private still = 1;
  private load: THREE.Object3D | undefined;

  private scrub(layer: 'lower' | 'upper', name: string, t: number, from = 0, to = 1) {
    const action = this.play(layer, name, 0.08, 0);
    action.time = action.getClip().duration * Math.min(0.999, from + (to - from) * t);
  }

  update(dt: number, s: AvatarState, mount?: THREE.Object3D) {
    if (s.dead && s.fall) return this.collapse(dt, s as AvatarState & { fall: Fall }, mount);
    if (this.limp) {
      for (const { b, p, q } of this.upright) { b.position.copy(p); b.quaternion.copy(q); }
      this.limp = this.loose = null;
    }
    const damp = THREE.MathUtils.damp;
    const ranged = s.weapon === 'shotgun' ? this.longGun : GRIPS[s.weapon];
    const gait = pickGait(s.vx, s.vz, s.yaw, s.crouching, s.sprinting, Math.abs(s.slope ?? 0) > 0.12);
    let hipGoal = 0;
    let gunGoal = ranged ? 1 : 0;
    let lean = 0;
    let yaw = 0;

    const both = (fn: (layer: 'lower' | 'upper') => void) => { fn('lower'); fn('upper'); };
    this.slideExit = s.slide !== null ? 0 : Math.min(1, this.slideExit + dt / 0.26);
    if (!s.air) this.leap = null;
    if (s.dead) {
      both((l) => {
        const c = this.play(l, 'Death01', 0.1);
        c.setLoop(THREE.LoopOnce, 1);
        c.clampWhenFinished = true;
      });
      gunGoal = 0;
    } else if (s.victim) {
      const { kind, t } = s.victim;
      if (kind === 'rodillas') both((l) => this.scrub(l, 'Fixing_Kneeling', Math.min(1, t * 1.6), 0, 0.17));
      else if (kind === 'ahogado') both((l) => this.scrub(l, 'Idle_Shield_Break', Math.min(1, t * 2), 0, 0.34 + 0.05 * Math.sin(this.clock * 17)));
      else both((l) => this.scrub(l, 'Hit_Chest', Math.min(1, t * 2.5), 0, 0.45));
      gunGoal = 0;
    } else if (s.finish) {
      const { clip, at } = finisherPose(s.finish.f, s.finish.t);
      yaw = s.finish.f.turn ?? 0;
      both((l) => this.scrub(l, clip, at));
      gunGoal = 0;
    } else if (s.recoil != null) {
      const p = s.recoil;
      const back = p < 0.22 ? p / 0.22 : 1 - ((p - 0.22) / 0.78) ** 2;
      if (s.hurt && s.hurt !== 'atras') both((l) => this.scrub(l, s.hurt === 'cabeza' ? 'Hit_Head' : 'Hit_Chest', 0.05 + 0.4 * back));
      else both((l) => this.scrub(l, 'Hit_Knockback', 0.03 + 0.045 * back));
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
      // Sale rápido de la pierna mala y se demora en la buena.
      const rate = CLIP_SPEED[pace] ? THREE.MathUtils.clamp(speed / CLIP_SPEED[pace], 0.5, 2.2) * (1 + 0.55 * this.hobble) : 1;
      if (s.melee !== null) this.scrub('upper', 'Zombie_Scratch', s.melee);
      // Corren con las piernas de cualquiera, pero el torso sigue siendo el de un infectado.
      else this.play('upper', speed < 0.3 ? 'Zombie_Idle_Loop' : 'Zombie_Walk_Fwd_Loop', 0.2, speed < 2.7 ? rate : 1.6);
      if (s.melee !== null && speed < 0.3) this.scrub('lower', 'Zombie_Scratch', s.melee);
      else this.play('lower', pace, 0.2, rate);
    } else if (s.roll) {
      both((l) => {
        const a = this.play(l, 'Roll', 0.06, 2);
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
        if (a.time < 0.2) a.time = 0.2;
      });
      yaw = s.rollYaw - s.yaw;
      gunGoal = 0;
    } else if (s.slide !== null) {
      // Entra, se desliza y empieza a pararse; lo último se ve ya corriendo.
      both((l) => (s.slide! < 0.4 ? this.scrub(l, 'Slide_Start', s.slide! / 0.4, 0.08, 0.6) : this.play(l, 'Slide_Loop', 0.1)));
      if (!s.gunRaised) gunGoal = 0;
    } else if (this.slideExit < 1 && s.grounded && !s.crouching) {
      both((l) => this.scrub(l, 'Slide_Exit', this.slideExit, 0.35, 0.98));
    } else if (s.step) {
      both((l) => this.play(l, ranged ? 'Pistol_Idle_Loop' : 'Sword_Idle', 0.06));
    } else if (s.zipline) {
      both((l) => this.play(l, 'Idle_Loop', 0.15));
      gunGoal = 0;
    } else if (s.wallRunSide !== 0) {
      both((l) => this.play(l, 'Sprint_Loop', 0.08, 1.2));
      lean = s.wallRunSide * -0.34;
      if (!s.gunRaised) gunGoal = 0;
    } else if (s.kneel) {
      // Se queda en el tramo en que trabaja arrodillado, sin volver a pararse.
      both((l) => {
        const a = this.play(l, 'Fixing_Kneeling', 0.3);
        if (a.time < 0.8 || a.time > 4.1) a.time = 0.8;
      });
      gunGoal = 0;
    } else if (s.doing && Math.hypot(s.vx, s.vz) < 0.3) {
      both((l) => this.play(l, s.doing!, 0.45));
      gunGoal = 0;
    } else if (s.windup) {
      both((l) => this.scrub(l, 'Jump_Start', 0));
    } else if (!s.grounded && s.air?.run) {
      // Zancada larga: abre las piernas al despegar y cae sobre el pie de adelante, para seguir corriendo.
      if (!this.leap) {
        const cur = this.lower[this.curLower];
        const at = CLIP_SPEED[this.curLower] ? cur.time / cur.getClip().duration : 0.2;
        this.leap = at > 0.1 && at < 0.6 ? 'right' : 'left';
      }
      both((l) => this.scrub(l, 'Sprint_Loop', STRIDE[this.leap!] + STRIDE.toContact * flight(s.air!.vy) - 0.001));
    } else if (!s.grounded) {
      const p = flight(s.air?.vy ?? 0);
      both((l) => {
        if (p < 0.6) return this.scrub(l, 'Jump_Start', p / 0.6, 0.04, 0.34);
        // Baja las piernas para recibir el piso.
        this.play(l, 'Jump_Land', 0.2, 0).time = 0;
      });
    } else if (s.land && (s.land.hard || Math.hypot(s.vx, s.vz) < 1)) {
      both((l) => this.scrub(l, 'Jump_Land', s.land!.t, s.land!.hard ? 0.08 : 0.34, 0.62));
    } else {
      const still = gait.clip.includes('Idle');
      // Las piernas entran en el golpe si está quieto: poner antes el reposo reiniciaría la mezcla en cada cuadro.
      const planted = still && !s.crouching;
      const swinging = Boolean(s.swing) && s.melee !== null;
      if (!(swinging && (planted || s.swing!.whole)) && !(s.act?.kind === 'lanzar' && planted)) this.play('lower', gait.clip, 0.16, gait.timeScale);
      hipGoal = gait.hipYaw;
      if (s.swing && s.melee !== null) {
        this.scrub('upper', s.swing.clip, s.melee);
        yaw = s.swing.turn ?? 0;
        if (planted || s.swing.whole) this.scrub('lower', s.swing.clip, s.melee);
      } else if (s.act?.kind === 'lanzar') {
        const t = s.act.t;
        const at = t < 0.4 ? 0.06 + 0.24 * (t / 0.4) : 0.3 + 0.45 * ((t - 0.4) / 0.6);
        this.scrub('upper', 'OverhandThrow', at);
        if (planted) this.scrub('lower', 'OverhandThrow', at);
        gunGoal = 0;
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
    this.stride = damp(this.stride, gait.stride, 10, dt);
    this.leftHold = damp(this.leftHold, s.swap || (s.weapon === 'pistol' && !s.gunRaised && Math.hypot(s.vx, s.vz) > 3) ? 0 : 1, 14, dt);
    this.lean = damp(this.lean, lean, 12, dt);
    this.bodyYaw = s.roll ? Math.atan2(Math.sin(yaw), Math.cos(yaw)) : damp(this.bodyYaw, yaw, 16, dt);
    this.clock += dt;
    this.sway(s, dt);
    this.root.rotation.set(0, this.bodyYaw, this.lean + this.tilt.side);
    // Inclinado sobre el muro: los pies quedan contra él.
    this.root.position.x = this.lean * 0.7;
    // En la tirolesa el cuerpo es un péndulo que cuelga de la barra.
    const swing = this.swing = s.zipline ? s.zipline.swing : damp(this.swing, 0, 12, dt);
    this.trip = s.stumble != null ? Math.sin(Math.min(1, s.stumble) * Math.PI) : damp(this.trip, 0, 12, dt);
    this.root.rotation.x = swing + this.tilt.ahead + this.trip * 0.3;
    this.root.position.y = ZIP_REACH * this.height * (1 - Math.cos(swing)) + this.footLift.hip;
    this.root.position.z = -ZIP_REACH * this.height * Math.sin(swing);
    this.root.updateWorldMatrix(true, true);

    const B = this.bones;
    if (Math.abs(this.hipYaw) > 0.01) {
      // La cadera mira hacia donde se camina y el torso sigue al frente.
      rotateWorld(B.pelvis, _q.setFromAxisAngle(UP, this.hipYaw));
      rotateWorld(B.spine_01, _q.setFromAxisAngle(UP, -this.hipYaw));
    }

    const afoot = s.grounded && !s.dead && !s.roll && s.slide === null && !s.zipline && s.vault === null && s.wallRunSide === 0 && !s.step;
    if (s.shamble && s.ground && afoot && !s.vault && !s.victim && s.recoil == null) this.shuffle(s.shamble, Math.hypot(s.vx, s.vz), dt);
    if (s.step && !s.dead) this.sidestep(s.step);
    const calm = afoot && !s.infected && !s.crouching && !s.air && !s.land && !s.windup && !s.victim && !s.finish && !s.kneel && !s.doing && !s.swing && s.melee === null && !s.guarding && s.recoil == null && s.stagger == null && s.stumble == null && s.act?.kind !== 'lanzar';
    this.ease = damp(this.ease, calm ? 1 : 0, 10, dt);
    this.still = damp(this.still, calm && Math.hypot(s.vx, s.vz) < 0.3 ? 1 : 0, 8, dt);
    if (this.ease > 0.02) this.relax(this.ease, this.still);
    this.plantFeet(afoot ? s.ground : undefined, dt);
    if (PlayerAvatar.noise && s.ground) this.listenSteps(afoot ? s.vx : 0, afoot ? s.vz : 0);
    if (afoot && s.slope) {
      // Al subir el pecho va adelante; al bajar, un poco atrás.
      _x.set(1, 0, 0).applyQuaternion(this.root.getWorldQuaternion(_q));
      rotateWorld(B.spine_01, new THREE.Quaternion().setFromAxisAngle(_x, THREE.MathUtils.clamp(s.slope, -0.3, 0.6) * 0.3));
    }

    const soft = s.land && !s.land.hard ? Math.sin(s.land.t * Math.PI) * 0.17 : 0;
    this.dip = damp(this.dip, afoot && Math.hypot(s.vx, s.vz) >= 1 ? soft : 0, 20, dt);
    if (this.dip > 0.004) this.sink(this.dip);
    if (s.air && !s.dead) this.fly(s.air);
    if (this.trip > 0.02) this.stagger(this.trip);
    const act = s.dead || s.finish || s.vault || s.zipline || s.roll ? null : s.act ?? null;
    if (act?.kind === 'recoger') this.stoop(act, s.grounded && !s.crouching && Math.hypot(s.vx, s.vz) < 1);

    if (this.jolt.t < 0.5) {
      this.jolt.t += dt;
      // Entra de golpe y se devuelve con un rebote.
      const k = this.jolt.power * joltCurve(this.jolt.t);
      const axis = new THREE.Vector3(this.jolt.z, 0, -this.jolt.x);
      for (const [bone, share] of [[B.spine_01, 0.3], [B.spine_03, 0.45], [B.Head, 0.4]] as const) rotateWorld(bone, _q.setFromAxisAngle(axis, k * share));
    }

    this.gunDir.lerp(_a.set(s.gunDir.x, s.gunDir.y, s.gunDir.z), 1 - Math.exp(-(s.gunRaised ? 40 : 12) * dt)).normalize();
    // Antes de colocar el arma, para que siga a la mano ya corregida.
    if (!s.infected) {
      const open = s.vault !== null || this.away > 0.5;
      const armed = ranged && this.gunWeight > 0.3;
      const free = s.wallRunSide < 0 || !armed || this.leftHold < 0.4;
      this.curl('r', s.zipline ? this.hand('r', 'barra') : open ? null : armed ? this.hand('r', s.weapon, ranged.right) : this.hand('r', 'golpe'), dt);
      this.curl('l', s.zipline ? this.hand('l', 'barra') : open ? null : this.twoHands > 0.5 ? this.hand('l', 'golpe') : free ? null : this.hand('l', s.weapon, ranged!.left), dt);
    }
    if (s.vault) this.climb(s.vault);
    else if (s.wallRunSide < 0) this.touchWall();
    if (s.land?.hard) this.handDown(s.land.t);
    if (!ranged) this.airArms(s, false, dt);
    if (s.finish?.f.point) this.stab(s.finish);
    this.twoHands = damp(this.twoHands, (s.swing && s.melee !== null ? s.swing.two : s.finish?.f.two) ? 1 : 0, 20, dt);
    this.thrust = damp(this.thrust, (s.swing && s.melee !== null ? s.swing.point : s.finish?.f.point) ? 1 : 0, 24, dt);
    if (mount) {
      if (ranged && this.gunWeight > 0.02) this.holdGun(ranged, s, mount);
      else this.holdMelee(mount, dt, s.melee !== null || Boolean(s.finish) || s.guarding);
      if (s.finish) this.seize(s.finish, mount);
      // Con las manos ocupadas el arma vuelve a su funda.
      const busy = Boolean(s.kneel || s.doing || (act && act.kind !== 'recoger'));
      this.away = dt > 0 ? damp(this.away, busy ? 1 : 0, 18, dt) : Number(busy);
      if (this.away > 0.02) this.stow(mount, s.weapon, this.away);
      if (s.swap) this.swapWeapon(s.swap, s.weapon, mount);
      mount.visible = !s.zipline;
    }
    if (ranged) this.airArms(s, true, dt);
    if (act?.kind === 'recoger') this.grabThing(act);
    if (act?.kind === 'curar') this.wrapArm(act.t);
    if (s.zipline) this.hangFrom(s.zipline);

    this.carryPack();

    const free = !s.dead && s.stagger == null && s.recoil == null && !s.roll && s.vault === null && s.slide === null && !s.kneel && !s.victim && !s.finish && !s.doing && !act && s.stumble == null;
    this.gaze = damp(this.gaze, free ? (s.infected ? 0.7 : 0.55 + 0.35 * this.aimBlend) : 0, 10, dt);
    if (this.gaze > 0.02) {
      // La cabeza mira al frente, o al blanco cuando apunta.
      _a.set(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(_q)).lerp(this.gunDir, this.aimBlend).normalize();
      _b.set(0, 0, 1).applyQuaternion(B.Head.getWorldQuaternion(_q));
      rotateWorld(B.Head, new THREE.Quaternion().slerp(_q.setFromUnitVectors(_b, _a), this.gaze));
    }
  }

  /** El cuerpo se echa adelante al arrancar, atrás al frenar y hacia adentro de la curva. */
  private sway(s: AvatarState, dt: number) {
    const loose = s.grounded && !s.infected && !s.dead && !s.roll && s.slide === null && !s.zipline && s.vault === null && s.wallRunSide === 0;
    const k = dt > 0 && loose ? 0.0042 * (1 - 0.7 * this.aimBlend) : 0;
    const [ax, az] = dt > 0 ? [(s.vx - this.before.x) / dt, (s.vz - this.before.z) / dt] : [0, 0];
    this.before.x = s.vx;
    this.before.z = s.vz;
    const [sin, cos] = [Math.sin(s.yaw), Math.cos(s.yaw)];
    const clamp = THREE.MathUtils.clamp;
    this.tilt.ahead = THREE.MathUtils.damp(this.tilt.ahead, clamp((ax * sin + az * cos) * k, -0.17, 0.13), 9, dt);
    this.tilt.side = THREE.MathUtils.damp(this.tilt.side, clamp(-(ax * cos - az * sin) * k, -0.15, 0.15), 9, dt);
  }

  /** Los clips son de un maniquí en guardia: cuello echado adelante, brazos pegados y pies muy abiertos. */
  private relax(w: number, still: number) {
    const B = this.bones;
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(facing);
    const left = new THREE.Vector3(1, 0, 0).applyQuaternion(facing);
    rotateWorld(B.neck_01, _q.setFromAxisAngle(left, -0.17 * w));
    rotateWorld(B.upperarm_r, _q.setFromAxisAngle(fwd, -0.13 * w));
    rotateWorld(B.upperarm_l, _q.setFromAxisAngle(fwd, 0.07 * w));
    if (still < 0.02) return;
    const hip = B.pelvis.getWorldPosition(new THREE.Vector3());
    const feet = (['l', 'r'] as const).map((side) => ({ side, at: B[`foot_${side}`].getWorldPosition(new THREE.Vector3()), turn: B[`foot_${side}`].getWorldQuaternion(new THREE.Quaternion()) }));
    this.root.position.y += 0.025 * still;
    this.root.updateWorldMatrix(false, true);
    for (const f of feet) {
      const off = f.at.clone().sub(hip);
      f.at.addScaledVector(left, off.dot(left) * -0.42 * still).addScaledVector(fwd, off.dot(fwd) * -0.35 * still);
      this.reach('leg', f.side, f.at, fwd.clone().addScaledVector(left, f.side === 'l' ? 0.2 : -0.2));
      this.turnHand(B[`foot_${f.side}`], f.turn, 1);
    }
  }

  /** Morral y arma larga siguen la línea de la espalda, del hombro a la cintura. */
  private carryPack() {
    const load = this.load;
    if (!load) return;
    const { spots, rest } = load.userData as { spots: Array<{ at: number[]; skin: Array<[string, number]> }>; rest: Record<string, number[]> };
    const now = spots.map(({ at, skin }) => {
      const sum = new THREE.Vector3();
      for (const [n, w] of skin) sum.addScaledVector(_a.fromArray(at).applyMatrix4(_m.fromArray(rest[n])).applyMatrix4(this.bones[n].matrixWorld), w);
      return sum;
    });
    const was = spots.map(({ at }) => new THREE.Vector3().fromArray(at));
    const basis = (up: THREE.Vector3, side: THREE.Vector3) => {
      const y = up.clone().normalize();
      const x = side.addScaledVector(y, -side.dot(y)).normalize();
      return new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y));
    };
    const spine = this.bones.spine_03;
    const side = new THREE.Vector3(1, 0, 0).transformDirection(_m.fromArray(rest.spine_03 ?? Object.values(rest)[0])).transformDirection((rest.spine_03 ? spine : this.bones[Object.keys(rest)[0]]).matrixWorld);
    const turn = basis(now[0].clone().sub(now[1]), side).multiply(basis(was[0].clone().sub(was[1]), new THREE.Vector3(1, 0, 0)).transpose());
    const size = this.root.getWorldScale(_c).x;
    const mid = was[0].add(was[1]).multiplyScalar(0.5);
    load.matrix.copy(turn).scale(_c.setScalar(size)).setPosition(now[0].add(now[1]).multiplyScalar(0.5).sub(mid.multiplyScalar(size).applyMatrix4(turn)));
    load.matrix.premultiply(_m.copy(spine.matrixWorld).invert());
    load.updateMatrixWorld(true);
  }

  /** Baja el cuerpo sin mover los pies: las rodillas reciben el peso. */
  private sink(by: number) {
    const B = this.bones;
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(_q));
    const feet = (['l', 'r'] as const).map((side) => ({ side, at: B[`foot_${side}`].getWorldPosition(new THREE.Vector3()), turn: B[`foot_${side}`].getWorldQuaternion(new THREE.Quaternion()) }));
    this.root.position.y -= by;
    this.root.updateWorldMatrix(false, true);
    for (const f of feet) {
      this.reach('leg', f.side, f.at, fwd);
      this.turnHand(B[`foot_${f.side}`], f.turn, 1);
    }
  }

  /** En carrera abre más la zancada y echa el pecho adelante. */
  private fly(air: NonNullable<AvatarState['air']>) {
    if (!air.run || !this.leap) return;
    const B = this.bones;
    const open = Math.sin(flight(air.vy) * Math.PI);
    _x.set(1, 0, 0).applyQuaternion(this.root.getWorldQuaternion(_q));
    const [front, rear] = this.leap === 'left' ? ['l', 'r'] : ['r', 'l'];
    rotateWorld(B[`thigh_${front}`], _q.setFromAxisAngle(_x, -0.38 * open));
    rotateWorld(B[`calf_${front}`], _q.setFromAxisAngle(_x, 0.1 * open));
    rotateWorld(B[`thigh_${rear}`], _q.setFromAxisAngle(_x, 0.2 * open));
    rotateWorld(B.spine_01, _q.setFromAxisAngle(_x, 0.14 * open));
  }

  /** Brazos en el aire: se estiran hacia el borde o buscan equilibrio en una caída larga. */
  private airArms(s: AvatarState, armed: boolean, dt: number) {
    const ledge = s.air?.ledge;
    if (ledge) this.ledge.set(ledge.x, ledge.y, ledge.z);
    this.stretch = THREE.MathUtils.damp(this.stretch, ledge ? 1 : 0, 14, dt);
    this.flail = THREE.MathUtils.damp(this.flail, s.air && !ledge ? THREE.MathUtils.smoothstep(-s.air.vy, 8.4, 11.5) : 0, 10, dt);
    if (this.stretch < 0.02 && this.flail < 0.02) return;
    const B = this.bones;
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    const left = new THREE.Vector3(1, 0, 0).applyQuaternion(facing);
    for (const side of ['l', 'r'] as const) {
      // La derecha no suelta el arma.
      if (armed && side === 'r') continue;
      const sx = side === 'l' ? 1 : -1;
      const shoulder = B[`upperarm_${side}`].getWorldPosition(new THREE.Vector3());
      if (this.stretch >= 0.02) {
        const goal = this.ledge.clone().addScaledVector(left, sx * 0.24).sub(shoulder).clampLength(0, 0.62 * this.height * 1.7 * 0.55).add(shoulder);
        this.reach('arm', side, goal, _pole.copy(left).multiplyScalar(sx).addScaledVector(UP, -0.6), this.stretch);
      }
      if (this.flail >= 0.02) {
        const a = this.clock * 11 + (side === 'l' ? 0 : 2.2);
        _a.set(sx * 0.42, 0.2 + 0.2 * Math.sin(a), 0.22 * Math.cos(a)).multiplyScalar(this.height).applyQuaternion(facing).add(shoulder);
        this.reach('arm', side, _a.clone(), _pole.set(sx * 0.3, -1, -0.5).applyQuaternion(facing), this.flail);
      }
    }
    if (this.flail < 0.02) return;
    // Las piernas pedalean despacio.
    for (const [side, d] of [['l', 0], ['r', Math.PI]] as const) rotateWorld(B[`thigh_${side}`], _q.setFromAxisAngle(left, 0.35 * this.flail * Math.sin(this.clock * 7 + d)));
  }

  /** Cayó de alto sin correr: apoya la mano libre en el piso. */
  private handDown(t: number) {
    const w = THREE.MathUtils.smoothstep(t, 0, 0.12) * (1 - THREE.MathUtils.smoothstep(t, 0.35, 0.6));
    if (w < 0.02) return;
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(facing);
    const floor = this.root.parent!.getWorldPosition(new THREE.Vector3());
    _x.set(1, 0, 0).applyQuaternion(facing);
    for (const bone of [this.bones.spine_01, this.bones.spine_03]) rotateWorld(bone, _q.setFromAxisAngle(_x, 0.25 * w));
    this.reach('arm', 'l', floor.add(new THREE.Vector3(0.2, 0.07, 0.42).applyQuaternion(facing)), new THREE.Vector3(1, 0.2, -0.4).applyQuaternion(facing), w);
    this.turnHand(this.bones.hand_l, this.flatHand(fwd), w);
  }

  /** El arma va de la mano a su funda. */
  private stow(mount: THREE.Object3D, weapon: WeaponId, k: number) {
    const home = this.holster(weapon === 'bow' ? 'arco' : weapon === 'pistol' ? 'corta' : GRIPS[weapon] ? 'larga' : 'golpe');
    if (!home) return;
    const pos = mount.getWorldPosition(new THREE.Vector3()).lerp(home.getWorldPosition(_a), k);
    this.placeMount(mount, pos, mount.getWorldQuaternion(new THREE.Quaternion()).slerp(home.getWorldQuaternion(_q), k));
  }

  /** Paso corto: un pie busca piso hacia ese lado, el otro empuja y lo alcanza. El pecho sigue al frente. */
  private sidestep({ t, x, z }: NonNullable<AvatarState['step']>) {
    const B = this.bones;
    const dir = new THREE.Vector3(x, 0, z).normalize();
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(_q));
    const feet = (['l', 'r'] as const).map((side) => ({ side, at: B[`foot_${side}`].getWorldPosition(new THREE.Vector3()), turn: B[`foot_${side}`].getWorldQuaternion(new THREE.Quaternion()) }));
    const low = Math.sin(Math.PI * Math.min(1, t * 1.1));
    this.root.position.y -= 0.17 * Math.max(0, low);
    this.root.updateWorldMatrix(false, true);
    const lead = feet[0].at.dot(dir) > feet[1].at.dot(dir) ? 'l' : 'r';
    const arc = (a: number, b: number) => Math.sin(Math.PI * THREE.MathUtils.clamp((t - a) / (b - a), 0, 1));
    for (const f of feet) {
      const [ahead, up] = f.side === lead ? [0.42 * arc(0, 1), 0.13 * arc(0, 0.5)] : [-0.46 * arc(0, 0.85), 0.12 * arc(0.4, 1)];
      this.reach('leg', f.side, f.at.addScaledVector(dir, ahead * this.height).addScaledVector(UP, up), fwd);
      this.turnHand(B[`foot_${f.side}`], f.turn, 1);
    }
    _x.crossVectors(UP, dir);
    rotateWorld(B.spine_01, new THREE.Quaternion().setFromAxisAngle(_x, 0.3 * Math.sin(Math.PI * 2 * Math.min(1, t))));
  }

  /** Cojera o pie arrastrado, con el cuerpo cargado hacia la pierna mala. */
  private shuffle(g: Shamble, speed: number, dt: number) {
    const B = this.bones;
    const moving = THREE.MathUtils.smoothstep(speed, 0.3, 1.2);
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(facing);
    const side = g.side > 0 ? 'l' : 'r';
    const other = g.side > 0 ? 'r' : 'l';
    if (g.kind === 'cojo' || g.kind === 'arrastra') {
      const drag = g.kind === 'arrastra';
      const base = this.root.parent!.getWorldPosition(new THREE.Vector3()).y;
      const hip = B.pelvis.getWorldPosition(new THREE.Vector3());
      const bad = { at: B[`foot_${side}`].getWorldPosition(new THREE.Vector3()), turn: B[`foot_${side}`].getWorldQuaternion(new THREE.Quaternion()) };
      const good = { at: B[`foot_${other}`].getWorldPosition(new THREE.Vector3()), turn: B[`foot_${other}`].getWorldQuaternion(new THREE.Quaternion()) };
      const air = THREE.MathUtils.clamp((good.at.y - base - 0.11) / 0.16, 0, 1) * moving;
      this.hobble = THREE.MathUtils.damp(this.hobble, air, 16, dt);
      this.root.position.y -= (0.04 + 0.05 * this.hobble) * moving;
      this.root.updateWorldMatrix(false, true);
      // El pie malo casi no avanza ni se levanta, y queda torcido hacia afuera.
      const along = (bad.at.x - hip.x) * fwd.x + (bad.at.z - hip.z) * fwd.z;
      bad.at.addScaledVector(fwd, (along * (drag ? -0.72 : -0.45) - (drag ? 0.16 : 0.02)) * moving);
      bad.at.y += (base + 0.1 - bad.at.y) * (drag ? 0.85 : 0.45) * moving;
      bad.turn.premultiply(_q.setFromAxisAngle(UP, g.side * (drag ? 0.8 : 0.35) * moving));
      this.reach('leg', other, good.at, fwd);
      this.turnHand(B[`foot_${other}`], good.turn, 1);
      this.reach('leg', side, bad.at, fwd.clone().addScaledVector(_a.set(1, 0, 0).applyQuaternion(facing), g.side * 0.4));
      this.turnHand(B[`foot_${side}`], bad.turn, 1);
      rotateWorld(B.spine_01, _q.setFromAxisAngle(fwd, -g.side * (0.1 + 0.2 * this.hobble) * moving));
      rotateWorld(B.spine_03, _q.setFromAxisAngle(fwd, g.side * 0.12 * this.hobble));
    } else if (g.kind === 'pesado') {
      // Balancea los hombros con cada paso.
      const lift = (B.foot_l.getWorldPosition(_a).y - B.foot_r.getWorldPosition(_b).y) * moving;
      rotateWorld(B.spine_01, _q.setFromAxisAngle(fwd, THREE.MathUtils.clamp(lift, -0.25, 0.25) * 0.9));
    }
    // Cabeza caída a un lado y, en algunos, un brazo colgando.
    rotateWorld(B.Head, _q.setFromAxisAngle(fwd, (g.seed - 0.5) * 0.8));
    if (g.seed > 0.6 && g.kind !== 'pesado') {
      const shoulder = B[`upperarm_${side}`].getWorldPosition(new THREE.Vector3());
      const target = new THREE.Vector3(g.side * 0.12, -0.56, 0.04 + 0.1 * Math.sin(this.clock * 4 + g.seed * 9) * moving).multiplyScalar(this.height).applyQuaternion(facing).add(shoulder);
      this.reach('arm', side, target, new THREE.Vector3(g.side * 0.3, 0, -1).applyQuaternion(facing), 0.85);
    }
  }

  /** Pierde el pie: dobla la espalda y echa los brazos adelante. */
  private stagger(w: number) {
    const B = this.bones;
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    _x.set(1, 0, 0).applyQuaternion(facing);
    for (const bone of [B.spine_01, B.spine_03]) rotateWorld(bone, _q.setFromAxisAngle(_x, 0.3 * w));
    for (const side of ['l', 'r'] as const) {
      const sx = side === 'l' ? 1 : -1;
      const target = new THREE.Vector3(sx * 0.2, -0.28, 0.5).multiplyScalar(this.height).applyQuaternion(facing).add(B[`upperarm_${side}`].getWorldPosition(new THREE.Vector3()));
      this.reach('arm', side, target, new THREE.Vector3(sx, -0.6, -0.3).applyQuaternion(facing), w * 0.9);
    }
  }

  private bell(t: number) {
    return THREE.MathUtils.smoothstep(t, 0, 0.4) * (1 - THREE.MathUtils.smoothstep(t, 0.55, 1));
  }

  /** Se inclina hacia lo que va a tomar, más cuanto más abajo está. */
  private stoop({ t, at }: NonNullable<AvatarState['act']>, still: boolean) {
    const need = THREE.MathUtils.clamp((1.05 * this.height - (at!.y - this.root.parent!.getWorldPosition(_a).y)) / 0.9, 0, 1) * this.bell(t);
    if (still) this.sink(0.42 * need);
    _x.set(1, 0, 0).applyQuaternion(this.root.getWorldQuaternion(_q));
    for (const bone of [this.bones.spine_01, this.bones.spine_03]) rotateWorld(bone, _q.setFromAxisAngle(_x, (still ? 0.42 : 0.25) * need));
  }

  /** La izquierda alcanza lo que se recoge; la derecha no suelta el arma. */
  private grabThing({ t, at }: NonNullable<AvatarState['act']>) {
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    const shoulder = this.bones.upperarm_l.getWorldPosition(new THREE.Vector3());
    const goal = new THREE.Vector3(at!.x, at!.y, at!.z).sub(shoulder).clampLength(0, 0.56 * this.height).add(shoulder);
    this.reach('arm', 'l', goal, new THREE.Vector3(1, -0.4, -0.6).applyQuaternion(facing), this.bell(t));
  }

  /** Se venda el antebrazo izquierdo: la derecha da vueltas alrededor. */
  private wrapArm(t: number) {
    const B = this.bones;
    const w = THREE.MathUtils.smoothstep(t, 0, 0.16) * (1 - THREE.MathUtils.smoothstep(t, 0.86, 1));
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    const place = (v: [number, number, number], bone: string) => new THREE.Vector3(...v).multiplyScalar(this.height).applyQuaternion(facing).add(B[bone].getWorldPosition(new THREE.Vector3()));
    this.reach('arm', 'l', place([-0.13, -0.2, 0.34], 'upperarm_l'), new THREE.Vector3(1, -0.7, 0).applyQuaternion(facing), w);
    const elbow = B.lowerarm_l.getWorldPosition(new THREE.Vector3());
    const along = B.hand_l.getWorldPosition(new THREE.Vector3()).sub(elbow);
    const turn = t * Math.PI * 7;
    const center = elbow.addScaledVector(along, 0.85 - 0.45 * t);
    along.normalize();
    _y.crossVectors(along, UP).normalize();
    _z.crossVectors(_y, along);
    center.addScaledVector(_y, Math.cos(turn) * 0.11).addScaledVector(_z, 0.02 + Math.sin(turn) * 0.11);
    // La palma queda sobre el antebrazo y la muñeca un poco atrás.
    center.addScaledVector(_a.set(-0.06, 0, -0.03).applyQuaternion(facing), 1);
    this.reach('arm', 'r', center, new THREE.Vector3(-1, -0.6, 0).applyQuaternion(facing), w);
    _x.set(1, 0, 0).applyQuaternion(facing);
    rotateWorld(B.Head, _q.setFromAxisAngle(_x, 0.35 * w));
  }

  /** Venda puesta en el antebrazo izquierdo; `k` de 0 a 1 mientras se enrolla. */
  setBandage(k: number) {
    if (!this.bandage) {
      if (k <= 0) return;
      const arm = this.bones.lowerarm_l;
      const long = this.bones.hand_l.position.length();
      this.bandage = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.049, long * 0.5, 14, 6, true), new THREE.MeshStandardMaterial({ color: '#d9d2bf', roughness: 0.95 }));
      const ring = this.bandage.geometry.attributes.position;
      // Vueltas de tela: unas más gruesas que otras.
      for (let i = 0; i < ring.count; i++) { const f = Math.floor(i / 15) % 2 ? 1.07 : 1; ring.setX(i, ring.getX(i) * f); ring.setZ(i, ring.getZ(i) * f); }
      this.bandage.geometry.computeVertexNormals();
      this.bandage.quaternion.setFromUnitVectors(UP, _a.copy(this.bones.hand_l.position).normalize());
      this.bandage.position.copy(this.bones.hand_l.position).multiplyScalar(0.62);
      this.bandage.castShadow = true;
      arm.add(this.bandage);
      this.owned.push(this.bandage.geometry, this.bandage.material as THREE.Material);
    }
    this.bandage.visible = k > 0;
    this.bandage.scale.y = Math.max(0.05, Math.min(1, k));
  }

  /** Algo que lleva en la mano derecha quien está en el refugio. */
  carry(thing: THREE.Object3D) {
    this.bones.hand_r.add(thing);
  }

  /** Una herramienta bien agarrada: su eje Z sale del puño por el lado del pulgar. */
  wield(tool: THREE.Object3D) {
    const { offset, turn } = this.hand('r', 'golpe');
    tool.quaternion.copy(turn).invert();
    tool.position.copy(offset).negate().applyQuaternion(tool.quaternion);
    this.carry(tool);
  }

  /** Centro del cuello, para sujetarlo. */
  neck(out: THREE.Vector3): THREE.Vector3 {
    return out.set(0, 0.02, 0.02).applyMatrix4(this.bones.neck_01.matrixWorld);
  }

  /** La mano del arma va de la cadera a la barriga o a la espalda, y vuelve. */
  private stab({ f, t, neck }: NonNullable<AvatarState['finish']>) {
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    const w = THREE.MathUtils.smoothstep(t, 0, 0.12) * (1 - THREE.MathUtils.smoothstep(t, f.kill + 0.05, f.kill + 0.3));
    const deep = THREE.MathUtils.smoothstep(t, f.hit - 0.1, f.hit) * (1 - THREE.MathUtils.smoothstep(t, f.kill - 0.12, f.kill + 0.05));
    const goal = new THREE.Vector3(-0.1, -0.4, f.hold === 'cuello' ? -0.32 : -0.36).applyQuaternion(facing);
    goal.add(_a.set(-0.06, 0, -0.26 * (1 - deep)).applyQuaternion(facing)).add(_a.set(neck.x, neck.y, neck.z));
    this.reach('arm', 'r', goal, new THREE.Vector3(-0.9, -0.5, -0.5).applyQuaternion(facing), w);
  }

  /** Durante el remate, la izquierda sujeta a la víctima o las dos manos le aprietan el arma contra el cuello. */
  private seize({ f, t, neck }: NonNullable<AvatarState['finish']>, mount: THREE.Object3D) {
    const B = this.bones;
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(facing);
    const left = new THREE.Vector3(1, 0, 0).applyQuaternion(facing);
    const at = new THREE.Vector3(neck.x, neck.y, neck.z);
    const w = THREE.MathUtils.smoothstep(t, 0.02, 0.2) * (1 - THREE.MathUtils.smoothstep(t, f.kill, f.kill + 0.2));
    if (w < 0.01) return;
    if (f.choke) {
      const pull = THREE.MathUtils.smoothstep(t, 0.2, 0.6);
      const mid = at.addScaledVector(fwd, 0.1 - 0.03 * pull).addScaledVector(UP, -0.02);
      const q = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(fwd.clone().negate(), UP, left));
      const from = mount.getWorldPosition(new THREE.Vector3()).lerp(mid.clone().addScaledVector(left, -0.24), w);
      this.placeMount(mount, from, mount.getWorldQuaternion(new THREE.Quaternion()).slerp(q, w));
      for (const side of ['r', 'l'] as const) {
        const sx = side === 'l' ? 1 : -1;
        this.reach('arm', side, mid.clone().addScaledVector(left, sx * 0.2).addScaledVector(fwd, -0.06), left.clone().multiplyScalar(sx).addScaledVector(UP, -0.5), w);
      }
      return;
    }
    if (f.hold === 'hombro') this.reach('arm', 'l', at.addScaledVector(left, 0.13).addScaledVector(fwd, -0.07), left.clone().addScaledVector(UP, -0.7), w);
    // El brazo pasa por delante del cuello y la mano queda del otro lado.
    else if (f.hold === 'cuello') this.reach('arm', 'l', at.addScaledVector(left, -0.1).addScaledVector(fwd, 0.13), left.clone().addScaledVector(fwd, 0.5), w);
  }

  /** Sin fuerza: la caída manda sobre todo el esqueleto hasta que se levante. */
  private collapse(dt: number, s: AvatarState & { fall: Fall }, mount?: THREE.Object3D) {
    const ground = s.ground ?? (() => this.root.parent!.getWorldPosition(_a).y);
    if (!this.limp) {
      this.upright = Object.values(this.bones).map((b) => ({ b, p: b.position.clone(), q: b.quaternion.clone() }));
      this.limp = new LimpBody(this.bones, this.root.getWorldScale(_a).x, s.fall, { x: s.vx, z: s.vz });
      if (this.load) this.limp.doll.hump = 0.16;
      if (mount) {
        const push = 0.8 + 2 * s.fall.power;
        this.loose = { at: mount.getWorldPosition(new THREE.Vector3()), q: mount.getWorldQuaternion(new THREE.Quaternion()), v: new THREE.Vector3(s.vx + s.fall.x * push, 0.6, s.vz + s.fall.z * push) };
      }
    }
    if (!this.limp.doll.asleep) {
      this.limp.update(dt, ground, s.walls);
      this.hush -= dt;
      if (this.limp.doll.thud > 0.16 && this.hush <= 0) {
        PlayerAvatar.noise?.('cuerpo', this.limp.doll.point('thigh_l'), this.limp.doll.thud, this);
        this.hush = 0.11;
      }
      this.carryPack();
    }
    const gun = this.loose;
    if (!gun || !mount) return;
    // El arma se suelta y queda acostada en el piso.
    gun.v.y -= 9.8 * dt;
    gun.at.addScaledVector(gun.v, dt);
    const floor = ground(gun.at.x, gun.at.z, gun.at.y) + 0.03;
    _z.set(0, 0, 1).applyQuaternion(gun.q).setY(0).normalize();
    gun.q.slerp(_q.setFromRotationMatrix(_m.makeBasis(UP, _y.crossVectors(_z, UP), _z)), 1 - Math.exp(-9 * dt));
    if (gun.at.y < floor) { if (gun.v.y < -1) PlayerAvatar.noise?.('arma', gun.at, 1, this); gun.at.y = floor; gun.v.multiplyScalar(Math.exp(-14 * dt)).setY(0); }
    this.placeMount(mount, gun.at, gun.q);
  }

  /** La mano sobre ese mango; se calcula una vez por cuerpo. Sin `grip` es un puño cerrado sobre una barra. */
  private hand(side: 'l' | 'r', what: string, grip?: HandGrip): HandPose {
    const key = `${side}:${grip === this.longGun.right || grip === this.longGun.left ? (this.longGun === CARBINE ? 'carabina' : what) : what}`;
    let pose = this.rig.hands.get(key);
    if (!pose) {
      pose = grip ? gripHandle(side, this.rig.rest, grip) : fist(side, this.rig.rest, what === 'golpe' ? MELEE_RADIUS : BAR_RADIUS);
      this.rig.hands.set(key, pose);
    }
    return pose;
  }

  /** Abre o cierra los dedos hacia esa pose; sin pose, mano relajada. */
  private curl(side: 'l' | 'r', pose: HandPose | null, dt: number) {
    const k = dt > 0 ? 1 - Math.exp(-16 * dt) : 1;
    for (const [n, { q }] of this.rig.rest) {
      if (!n.endsWith(side) || n.includes('leaf')) continue;
      const bone = this.bones[n];
      const goal = pose?.fingers.get(n) ?? _q.copy(q).multiply(_q2.setFromAxisAngle(_x.set(1, 0, 0), n.startsWith('thumb') ? 0.1 : 0.32));
      bone.quaternion.slerp(goal, k);
    }
  }

  /** Arma cuerpo a cuerpo: sale por el lado del pulgar del puño derecho. */
  private holdMelee(mount: THREE.Object3D, dt: number, fighting: boolean) {
    const hand = this.bones.hand_r;
    // Al desplazarse la hoja se inclina hacia adelante para no taparse la cara.
    this.bladeTilt = THREE.MathUtils.damp(this.bladeTilt, fighting ? -0.25 : -0.85, 14, dt);
    // El mango no gira dentro del puño: es la muñeca la que lo inclina.
    hand.quaternion.multiply(_q.setFromAxisAngle(_x.set(1, 0, 0), this.bladeTilt + 0.25));
    hand.updateWorldMatrix(false, true);
    const { offset, turn } = this.hand('r', 'golpe');
    if (this.thrust > 0.02) {
      // La punta al frente, un poco hacia arriba.
      const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
      _z.set(0.12, 0.1, 1).normalize().applyQuaternion(facing);
      _x.crossVectors(UP, _z).normalize();
      _y.crossVectors(_z, _x);
      const goal = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, _y, _z)).multiply(_q.setFromAxisAngle(_x.set(1, 0, 0), 0.12)).multiply(turn);
      this.turnHand(hand, goal, this.thrust);
    }
    const q = hand.getWorldQuaternion(new THREE.Quaternion()).multiply(turn.clone().invert());
    _a.copy(offset).multiplyScalar(-this.height).applyQuaternion(q).add(hand.getWorldPosition(_b));
    const k = this.twoHands;
    const palm = q.clone();
    const L = this.hand('l', 'golpe');
    if (k > 0.03) {
      // Si la izquierda no llega al mango, las dos manos se acercan al pecho.
      _b.copy(L.offset).multiplyScalar(this.height).applyQuaternion(palm).add(_a);
      const away = this.bones.upperarm_l.getWorldPosition(new THREE.Vector3()).sub(_b);
      const excess = (away.length() - 0.5 * this.height) * k;
      if (excess > 0) {
        const pull = away.setLength(excess);
        const turned = hand.getWorldQuaternion(new THREE.Quaternion());
        this.reach('arm', 'r', hand.getWorldPosition(new THREE.Vector3()).add(pull), new THREE.Vector3(-0.8, -0.8, -0.3).applyQuaternion(this.root.getWorldQuaternion(_q2)));
        this.turnHand(hand, turned, 1);
        _a.add(pull);
      }
    }
    q.multiply(_q.setFromAxisAngle(_x.set(1, 0, 0), -0.12));
    // A dos manos la derecha sube por el mango y la izquierda toma la punta de abajo.
    _a.addScaledVector(_z.set(0, 0, 1).applyQuaternion(q), 0.12 * k);
    this.placeMount(mount, _a, q);
    if (k < 0.03) return;
    const wrist = L.offset.clone().multiplyScalar(this.height).applyQuaternion(palm).add(_a).addScaledVector(_z, 0.01);
    const far = this.bones.upperarm_l.getWorldPosition(_b).distanceTo(wrist) / this.height;
    const w = k * (1 - THREE.MathUtils.smoothstep(far, 0.58, 0.72));
    this.reach('arm', 'l', wrist, new THREE.Vector3(0.7, -1, -0.2).applyQuaternion(this.root.getWorldQuaternion(_q2)), w);
    this.turnHand(this.bones.hand_l, palm.multiply(L.turn), w);
  }

  private holdGun(grip: GunGrip, s: AvatarState, mount: THREE.Object3D) {
    const B = this.bones;
    const w = this.gunWeight;
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    // Sin apuntar va cruzada frente al cuerpo, con la culata cerca del hombro; al apuntar sigue la mira.
    const dir = new THREE.Vector3(...grip.low.dir).normalize().applyQuaternion(facing).lerp(this.gunDir, this.aimBlend).normalize();
    // Un poco de inclinación del torso acompaña a la mira.
    const pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)) * 0.45 * this.aimBlend;
    _x.crossVectors(UP, dir).normalize();
    rotateWorld(B.spine_02, _q.setFromAxisAngle(_x, -pitch * 0.5));
    rotateWorld(B.spine_03, _q.setFromAxisAngle(_x, -pitch * 0.5));
    // El hombro izquierdo se adelanta.
    for (const bone of [B.spine_01, B.spine_02, B.spine_03]) rotateWorld(bone, _q.setFromAxisAngle(UP, (-THREE.MathUtils.lerp(grip.low.blade, grip.blade, this.aimBlend) * w) / 3));

    _x.crossVectors(UP, dir).normalize();
    _y.crossVectors(dir, _x);
    const gunQ = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(_x, _y, dir));
    const shoulder = B.upperarm_r.getWorldPosition(new THREE.Vector3());
    const gun = new THREE.Vector3(...grip.hold).applyQuaternion(gunQ)
      .lerp(new THREE.Vector3(...grip.low.at).multiplyScalar(this.height).applyQuaternion(facing), 1 - this.aimBlend).add(shoulder);

    const [R, L] = [this.hand('r', s.weapon, grip.right), this.hand('l', s.weapon, grip.left)];
    const wrist = (g: HandGrip, h: HandPose) =>
      new THREE.Vector3(...g.handle.at).addScaledVector(h.offset, this.height).applyQuaternion(gunQ).add(gun);
    const rightT = wrist(grip.right, R);
    const leftT = wrist(grip.left, L);
    if (s.reload !== null) {
      // La izquierda va dos veces del arma al cinturón.
      const k = (1 - Math.cos(s.reload * Math.PI * 4)) / 2;
      _c.set(0.16, 0.02, 0.14).applyQuaternion(this.root.getWorldQuaternion(_q)).add(B.pelvis.getWorldPosition(_b));
      leftT.lerp(_c, k);
    }
    const handR = B.hand_r.getWorldPosition(new THREE.Vector3()).lerp(rightT, w);
    const handL = B.hand_l.getWorldPosition(new THREE.Vector3()).lerp(leftT, w * this.leftHold);
    solveTwoBone(B.upperarm_r, B.lowerarm_r, B.hand_r, handR, _pole.set(-0.7, -1, -0.2).applyQuaternion(facing));
    solveTwoBone(B.upperarm_l, B.lowerarm_l, B.hand_l, handL, _pole.set(0.7, -1, -0.1).applyQuaternion(facing));

    this.turnHand(B.hand_r, gunQ.clone().multiply(R.turn), w);
    this.turnHand(B.hand_l, gunQ.clone().multiply(L.turn), w * this.leftHold);
    this.placeMount(mount, gun, gunQ);
  }

  /** Muñeca derecha y giro de la mano para tomar un arma puesta en ese sitio. */
  private graspAt(weapon: WeaponId, pos: THREE.Vector3, q: THREE.Quaternion) {
    const gun = weapon === 'shotgun' ? this.longGun : GRIPS[weapon];
    const pose = this.hand('r', gun ? weapon : 'golpe', gun?.right);
    const hold = gun ? q.clone() : q.clone().multiply(_q.setFromAxisAngle(_x.set(1, 0, 0), 0.12));
    const wrist = pose.offset.clone().multiplyScalar(this.height).add(gun ? _a.set(...gun.right.handle.at) : _a.set(0, 0, 0));
    return { wrist: wrist.applyQuaternion(hold).add(pos), turn: hold.multiply(pose.turn) };
  }

  /** La mano lleva un arma a su funda, pasa a la otra y la saca. Parte de la pose normal, ya colocada. */
  private swapWeapon({ from, to, t }: NonNullable<AvatarState['swap']>, held: WeaponId, mount: THREE.Object3D) {
    const B = this.bones;
    const stow = (w: WeaponId) => this.holster(w === 'bow' ? 'arco' : w === 'shotgun' || w === 'ballesta' ? 'larga' : w === 'pistol' ? 'corta' : 'golpe')!;
    const [away, empty, back] = [SWAP.stowed, SWAP.drawn - SWAP.stowed, 1 - SWAP.drawn];
    const k = THREE.MathUtils.smoothstep(t < 0.5 ? t / away : (1 - t) / back, 0, 1);
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    const out = new THREE.Vector3(-1, 0, 0.35).applyQuaternion(facing);
    // El torso acompaña a la mano.
    const twist = (w: WeaponId) => (stow(w).name === 'funda_golpe' ? 0.45 : stow(w).name === 'funda_corta' ? 0 : -0.45);
    const mid = THREE.MathUtils.smoothstep(t, away, away + empty);
    const turnBy = THREE.MathUtils.lerp(twist(from), twist(to), mid) * k;
    const spot = new THREE.Vector3();
    const q = new THREE.Quaternion();
    mount.getWorldPosition(spot);
    mount.getWorldQuaternion(q);
    for (const bone of [B.spine_01, B.spine_02]) rotateWorld(bone, _q.setFromAxisAngle(UP, turnBy / 2));
    const grasp = (w: WeaponId) => this.graspAt(w, stow(w).getWorldPosition(new THREE.Vector3()), stow(w).getWorldQuaternion(new THREE.Quaternion()));
    let hand: { wrist: THREE.Vector3; turn: THREE.Quaternion };
    if (t > away && t < away + empty) {
      hand = grasp(from);
      const next = grasp(to);
      hand.wrist.lerp(next.wrist, mid).addScaledVector(out, 0.16 * Math.sin(mid * Math.PI));
      hand.turn.slerp(next.turn, mid);
    } else {
      const home = stow(held);
      // Rodea el cuerpo por el lado derecho; la de golpe cruza por delante.
      spot.lerp(home.getWorldPosition(_c), k).addScaledVector(out, (home.name === 'funda_golpe' ? 0 : 0.24) * Math.sin(k * Math.PI));
      if (home.name === 'funda_golpe') spot.addScaledVector(_c.set(0, 0, 0.2).applyQuaternion(facing), Math.sin(k * Math.PI));
      q.slerp(home.getWorldQuaternion(new THREE.Quaternion()), k);
      hand = this.graspAt(held, spot, q);
      this.placeMount(mount, spot, q);
    }
    this.reach('arm', 'r', hand.wrist, _pole.set(-1, -0.25, -0.75).applyQuaternion(facing));
    this.turnHand(B.hand_r, hand.turn, 1);
  }

  private listenSteps(vx: number, vz: number) {
    const pace = Math.hypot(vx, vz);
    const hip = this.bones.pelvis.getWorldPosition(_a);
    for (const side of ['l', 'r'] as const) {
      const t = this.tread[side];
      if (pace < 0.3) { t.ahead = false; t.far = Infinity; continue; }
      const foot = this.bones[`foot_${side}`].getWorldPosition(_b);
      const reach = ((foot.x - hip.x) * vx + (foot.z - hip.z) * vz) / pace;
      if (t.ahead ? reach > t.far : reach < t.far) t.far = reach;
      else if (Math.abs(reach - t.far) > (t.ahead ? 0.03 : 0.1)) {
        if (t.ahead) PlayerAvatar.noise!('paso', foot, pace, this);
        t.ahead = !t.ahead;
        t.far = reach;
      }
    }
  }

  /** Cada pie se apoya en su propio escalón y la cadera baja con el que queda más abajo. */
  private plantFeet(ground: AvatarState['ground'], dt: number) {
    const lift = this.footLift;
    if (!ground && Math.abs(lift.l) + Math.abs(lift.r) + Math.abs(lift.hip) < 0.004) return;
    const B = this.bones;
    const base = this.root.parent!.getWorldPosition(new THREE.Vector3()).y;
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.getWorldQuaternion(_q)).applyAxisAngle(UP, this.hipYaw);
    const hip = B.pelvis.getWorldPosition(new THREE.Vector3());
    /** El pie con el paso acortado hacia la cadera. */
    const placed = (side: 'l' | 'r') => {
      const foot = B[`foot_${side}`].getWorldPosition(new THREE.Vector3());
      const reach = (foot.x - hip.x) * fwd.x + (foot.z - hip.z) * fwd.z;
      return foot.addScaledVector(fwd, reach * (this.stride - 1));
    };
    for (const side of ['l', 'r'] as const) {
      const foot = placed(side);
      let goal = 0;
      if (ground) {
        // Talón y punta: el pie sube antes de llegar al borde del escalón.
        const under = (ahead: number) => ground(foot.x + fwd.x * ahead, foot.z + fwd.z * ahead, base);
        goal = THREE.MathUtils.clamp(Math.max(under(0), under(0.16)) - base, -0.5, 0.5);
      }
      // Se suaviza la altura en el mundo: el pie apoyado no se hunde ni se arrastra mientras el cuerpo sube.
      if (Math.abs(this.footY[side] - base) > 0.7) this.footY[side] = base;
      this.footY[side] = THREE.MathUtils.damp(this.footY[side], base + goal, ground ? 24 : 40, dt);
      lift[side] = this.footY[side] - base;
    }
    lift.hip = THREE.MathUtils.damp(lift.hip, Math.min(0, lift.l, lift.r), 10, dt);
    if (Math.abs(lift.l) + Math.abs(lift.r) + Math.abs(lift.hip) < 0.004) return;
    for (const side of ['l', 'r'] as const) {
      const bone = B[`foot_${side}`];
      const turn = bone.getWorldQuaternion(new THREE.Quaternion());
      const target = placed(side);
      // La cadera ya bajó con el cuerpo; el pie se mide desde el piso.
      target.y += lift[side] - lift.hip;
      this.reach('leg', side, target, fwd);
      this.turnHand(bone, turn, 1);
    }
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

  private hangFrom({ grab, bar }: NonNullable<AvatarState['zipline']>) {
    const B = this.bones;
    const ramp = (a: number, b: number) => THREE.MathUtils.smoothstep(grab, a, b);
    const facing = this.root.getWorldQuaternion(new THREE.Quaternion());
    const left = new THREE.Vector3(1, 0, 0).applyQuaternion(facing);
    // Colgado, las piernas van sueltas: una más recogida que la otra.
    const loose = ramp(0.45, 1);
    for (const [bone, angle] of [[B.thigh_l, -0.45], [B.calf_l, 0.85], [B.foot_l, 0.45], [B.thigh_r, 0.02], [B.calf_r, 0.45], [B.foot_r, 0.5]] as const) {
      rotateWorld(bone, _q.setFromAxisAngle(left, angle * loose));
    }
    const palms = this.root.parent!.getWorldQuaternion(new THREE.Quaternion());
    for (const side of ['r', 'l'] as const) {
      const sx = side === 'l' ? 1 : -1;
      const pose = this.hand(side, 'barra');
      // Nudillos arriba y palma al frente: los pulgares se miran.
      if (side === 'r') _m.makeBasis(_x.set(0, 0, -1), _y.set(0, 1, 0), _z.set(1, 0, 0));
      else _m.makeBasis(_x.set(0, 0, 1), _y.set(0, 1, 0), _z.set(-1, 0, 0));
      const turn = palms.clone().multiply(_q.setFromRotationMatrix(_m));
      const wrist = pose.offset.clone().multiplyScalar(this.height).applyQuaternion(pose.turn.clone().invert()).applyQuaternion(turn)
        .add(_a.set(sx * 0.15, 0, 0).applyQuaternion(palms)).add(_b.set(bar.x, bar.y, bar.z));
      this.reach('arm', side, wrist, _pole.set(sx, -0.2, 0.5).applyQuaternion(facing), ramp(0.05, 0.6));
      this.turnHand(B[`hand_${side}`], turn, ramp(0.2, 0.6));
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
