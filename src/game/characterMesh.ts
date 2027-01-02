import * as THREE from 'three';
import { flashSprite } from './particles';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CharacterProfile, EnemyType, WeaponId, WeaponModState } from './types';

export interface WeaponModMeshes {
  pistolSilencer: THREE.Object3D;
  pistolLaser: THREE.Object3D;
  shotgunChoke: THREE.Object3D;
  bowStabilizer: THREE.Object3D;
  meleeReinforcements: THREE.Object3D[];
}

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  weaponMount: THREE.Group;
  weapons: Record<WeaponId, THREE.Group>;
  modMeshes: WeaponModMeshes;
  dispose: () => void;
}

let guns: Promise<THREE.Group> | null = null;

/** Cambia las piezas simples de un arma por su modelo cuando termina de cargar. */
function dressGun(group: THREE.Group, name: 'beretta' | 'remington', simple: THREE.Object3D[]) {
  guns ??= new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/armas.glb`).then((g) => g.scene);
  guns.then((scene) => {
    const model = scene.getObjectByName(name)!.clone();
    model.traverse((o) => { o.castShadow = true; });
    group.remove(...simple);
    group.add(model);
  }).catch((err) => console.warn('No se pudieron cargar las armas', err));
}

function buildWeaponMeshes(): { weapons: Record<WeaponId, THREE.Group>; modMeshes: WeaponModMeshes } {
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xbac0c4, roughness: 0.28, metalness: 0.85 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.38, metalness: 0.82 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f4b2f, roughness: 0.82, metalness: 0.05 });
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0x3b4139, roughness: 0.9, metalness: 0.0 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a63b, roughness: 0.35, metalness: 0.78 });
  const stringMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c0, roughness: 0.9 });

  const meleeReinforcements: THREE.Object3D[] = [];

  // 1. Machete + reinforcement mod
  const machete = new THREE.Group();
  const mHandle = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.13, 4, 10).scale(1.25, 1, 0.85), woodMat);
  mHandle.position.y = 0.05;
  const mGuard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.03), darkMetal);
  mGuard.position.y = 0.14;
  // Hoja de rula: lomo casi recto, filo que se ensancha y punta curva.
  const outline = new THREE.Shape();
  outline.moveTo(-0.02, 0).lineTo(-0.023, 0.5).quadraticCurveTo(-0.021, 0.56, 0.006, 0.575).quadraticCurveTo(0.05, 0.555, 0.049, 0.45).quadraticCurveTo(0.04, 0.2, 0.021, 0.03).lineTo(0.021, 0);
  const mBlade = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.004, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, -0.001), metalMat);
  mBlade.position.y = 0.145;
  const mReinf = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.1, 0.016), brassMat);
  mReinf.position.set(0, 0.2, 0);
  mReinf.visible = false;
  meleeReinforcements.push(mReinf);
  machete.add(mHandle, mGuard, mBlade, mReinf);
  // El filo mira hacia los nudillos.
  machete.rotation.set(Math.PI / 2 - 0.15, -Math.PI / 2, 0, 'XYZ');

  // 2. Varilla de Obra + reinforcement mod
  const varilla = new THREE.Group();
  const vGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), tapeMat);
  vGrip.position.y = 0.06;
  const vRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.96, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3c2e, roughness: 0.72, metalness: 0.65 })
  );
  vRod.position.y = 0.44;
  const vConcrete = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.074, 0),
    new THREE.MeshStandardMaterial({ color: 0x7c7a72, roughness: 0.95 })
  );
  vConcrete.position.set(0, 0.88, 0.01);
  const vHook = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 6, 10, Math.PI), metalMat);
  vHook.position.set(0.04, 0.92, 0);
  const vBand = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.045, 8), brassMat);
  vBand.position.set(0, 0.82, 0);
  vBand.visible = false;
  meleeReinforcements.push(vBand);
  varilla.add(vGrip, vRod, vConcrete, vHook, vBand);
  varilla.rotation.x = Math.PI / 2 - 0.18;

  // 3. Spiked Baseball Bat + reinforcement mod
  const bat = new THREE.Group();
  const bShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.024, 0.88, 10), woodMat);
  bShaft.position.y = 0.36;
  const bGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.24, 10), tapeMat);
  bGrip.position.y = 0.06;
  bat.add(bShaft, bGrip);
  for (let i = 0; i < 6; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.095, 5), metalMat);
    const angle = (i / 6) * Math.PI * 2;
    spike.position.set(Math.cos(angle) * 0.055, 0.56 + (i % 2) * 0.13, Math.sin(angle) * 0.055);
    spike.rotation.z = -Math.cos(angle) * (Math.PI / 2);
    spike.rotation.x = Math.sin(angle) * (Math.PI / 2);
    bat.add(spike);
  }
  const bCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.05, 0.14, 10), brassMat);
  bCollar.position.y = 0.68;
  bCollar.visible = false;
  meleeReinforcements.push(bCollar);
  bat.add(bCollar);
  bat.rotation.x = Math.PI / 2 - 0.2;

  // 4. 9mm Pistol + Suppressor & Laser Sight attachments!
  const pistol = new THREE.Group();
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 0.062), tapeMat);
  pGrip.position.set(0, 0.02, -0.02);
  pGrip.rotation.x = 0.18;
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.058, 0.24), darkMetal);
  pSlide.position.set(0, 0.1, 0.05);
  const pBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8), metalMat);
  pBarrel.rotation.x = Math.PI / 2;
  pBarrel.position.set(0, 0.1, 0.18);
  const pistolSilencer = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 10), darkMetal);
  pistolSilencer.rotation.x = Math.PI / 2;
  pistolSilencer.position.set(0, 0.11, 0.275);
  pistolSilencer.visible = false;
  const pistolLaser = new THREE.Group();
  const laserPod = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.022, 0.07), darkMetal);
  laserPod.position.set(0, 0.062, 0.12);
  const laserDot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff2b2b }));
  laserDot.position.set(0, 0.062, 0.17);
  pistolLaser.add(laserPod, laserDot);
  pistolLaser.visible = false;
  pistol.add(pGrip, pSlide, pBarrel, pistolSilencer, pistolLaser);
  pistol.rotation.x = -0.04;
  dressGun(pistol, 'beretta', [pGrip, pSlide, pBarrel]);

  // 5. Escopeta Hechiza + Extended Choke/Heat-shield mod!
  const shotgun = new THREE.Group();
  const sStock = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.11, 0.34), woodMat);
  sStock.position.set(0, 0.04, -0.14);
  const sBody = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.24), darkMetal);
  sBody.position.set(0, 0.08, 0.1);
  const sBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.46, 8), metalMat);
  sBarrel.rotation.x = Math.PI / 2;
  sBarrel.position.set(0, 0.1, 0.39);
  const sPump = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.064, 0.16), woodMat);
  sPump.position.set(0, 0.05, 0.33);
  const shotgunChoke = new THREE.Group();
  const chokeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.026, 0.22, 10), darkMetal);
  chokeTube.rotation.x = Math.PI / 2;
  chokeTube.position.set(0, 0.06, 0.78);
  const shellRack = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.048, 0.14), new THREE.MeshStandardMaterial({ color: 0x9e2420, roughness: 0.55 }));
  shellRack.position.set(0.012, 0.045, 0.12);
  shotgunChoke.add(chokeTube, shellRack);
  shotgunChoke.visible = false;
  shotgun.add(sStock, sBody, sBarrel, sPump, shotgunChoke);
  dressGun(shotgun, 'remington', [sStock, sBody, sBarrel, sPump]);

  // 6. Crafted Recurve Bow + Stabilizer & Pin Sight mod!
  const bow = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.58, -0.08),
    new THREE.Vector3(0, -0.32, 0.09),
    new THREE.Vector3(0, 0, 0.04),
    new THREE.Vector3(0, 0.32, 0.09),
    new THREE.Vector3(0, 0.58, -0.08),
  ]);
  const bowLimb = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.024, 6, false), woodMat);
  const bowString = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.14, 4), stringMat);
  bowString.position.set(0, 0, -0.08);
  const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.72, 5), woodMat);
  arrow.rotation.x = Math.PI / 2;
  arrow.position.set(0, 0.02, 0.22);
  arrow.name = 'flecha';
  const bowStabilizer = new THREE.Group();
  const stabRod = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.36, 8), darkMetal);
  stabRod.rotation.x = Math.PI / 2;
  stabRod.position.set(0, -0.1, 0.22);
  const stabWeight = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), brassMat);
  stabWeight.position.set(0, -0.1, 0.4);
  bowStabilizer.add(stabRod, stabWeight);
  bowStabilizer.visible = false;
  bow.add(bowLimb, bowString, arrow, bowStabilizer);
  bow.rotation.z = 0.2;

  // 7. Hacha de bombero (red steel axe head + wooden shaft)
  const hacha = new THREE.Group();
  const hachaShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.78, 7), woodMat);
  hachaShaft.position.set(0, 0.04, 0.26);
  hachaShaft.rotation.x = Math.PI / 2 - 0.12;
  const hachaHeadMat = new THREE.MeshStandardMaterial({ color: 0xa62c22, metalness: 0.45, roughness: 0.42 });
  const hachaHead = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.2, 0.16), hachaHeadMat);
  hachaHead.position.set(0, 0.09, 0.56);
  const hachaEdge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.21, 0.04), metalMat);
  hachaEdge.position.set(0, 0.09, 0.65);
  const hachaSpike = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.12, 5), metalMat);
  hachaSpike.rotation.x = -Math.PI / 2;
  hachaSpike.position.set(0, 0.13, 0.44);
  const hachaReinf = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.05, 0.22), brassMat);
  hachaReinf.position.set(0, 0.05, 0.55);
  hachaReinf.visible = false;
  meleeReinforcements.push(hachaReinf);
  hacha.add(hachaShaft, hachaHead, hachaEdge, hachaSpike, hachaReinf);

  // 8. Ballesta táctica (sleek rail + horizontal bow prod + bolt)
  const ballesta = new THREE.Group();
  const xRail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.58), darkMetal);
  xRail.position.set(0, 0.02, 0.22);
  const xStock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.062, 0.26), woodMat);
  xStock.position.set(0, -0.015, -0.14);
  const xProd = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.028, 0.042), darkMetal);
  xProd.position.set(0, 0.03, 0.46);
  const xStringL = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.36, 4), stringMat);
  xStringL.rotation.z = Math.PI / 2;
  xStringL.rotation.y = 0.28;
  xStringL.position.set(-0.16, 0.03, 0.37);
  const xStringR = xStringL.clone();
  xStringR.rotation.y = -0.28;
  xStringR.position.x = 0.16;
  const xBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.48, 5), brassMat);
  xBolt.rotation.x = Math.PI / 2;
  xBolt.position.set(0, 0.055, 0.3);
  ballesta.add(xRail, xStock, xProd, xStringL, xStringR, xBolt);

  return {
    weapons: { machete, varilla, bat, hacha, pistol, shotgun, bow, ballesta },
    modMeshes: { pistolSilencer, pistolLaser, shotgunChoke, bowStabilizer, meleeReinforcements },
  };
}

export function applyWeaponModVisuals(rig: CharacterRig, mods: WeaponModState, meleeLevel: number) {
  rig.modMeshes.pistolSilencer.visible = mods.pistolSilencer;
  rig.modMeshes.pistolLaser.visible = mods.pistolLaser;
  rig.modMeshes.shotgunChoke.visible = mods.shotgunChoke;
  rig.modMeshes.bowStabilizer.visible = mods.bowStabilizer;
  rig.modMeshes.meleeReinforcements.forEach((m) => {
    m.visible = meleeLevel >= 2;
  });
}

function addHairStyle(
  head: THREE.Group,
  style: CharacterProfile['hairStyle'],
  hairColor: string,
  isElder: boolean
) {
  const baseColor = new THREE.Color(hairColor);
  if (isElder) {
    baseColor.lerp(new THREE.Color('#a6a49d'), 0.45);
  }
  const hairMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.86,
    metalness: 0.04,
  });

  if (style === 'rapado_militar') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.194, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), hairMat);
    cap.position.set(0, 0.055, -0.02);
    cap.rotation.x = -0.32;
    head.add(cap);
    return;
  }

  const baseCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.204, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.44),
    hairMat
  );
  baseCap.position.set(0, 0.064, -0.028);
  baseCap.rotation.x = -0.35;
  head.add(baseCap);

  const backFill = new THREE.Mesh(new THREE.SphereGeometry(0.184, 14, 10), hairMat);
  backFill.scale.set(1.0, 0.96, 0.72);
  backFill.position.set(0, 0.026, -0.1);
  head.add(backFill);

  if (style === 'corto_tactico') {
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 10), hairMat);
    top.scale.set(1.02, 0.48, 1.05);
    top.position.set(0, 0.195, -0.025);
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.046, 0.075), hairMat);
    fringe.position.set(0, 0.168, 0.125);
    fringe.rotation.x = 0.22;
    head.add(top, fringe);
  } else if (style === 'recogido_alto') {
    const tieMat = new THREE.MeshStandardMaterial({ color: 0xc89a38, roughness: 0.7 });
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.017, 6, 12), tieMat);
    tie.position.set(0, 0.16, -0.185);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), hairMat);
    bun.position.set(0, 0.18, -0.215);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.29, 8), hairMat);
    tail.position.set(0, 0.045, -0.27);
    tail.rotation.x = -0.35;
    const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.042, 0.068), hairMat);
    bangs.position.set(0, 0.165, 0.128);
    bangs.rotation.x = 0.2;
    head.add(tie, bun, tail, bangs);
  } else if (style === 'trenzas_afro') {
    const beadMat = new THREE.MeshStandardMaterial({ color: 0xd9a63b, metalness: 0.65, roughness: 0.3 });
    for (let i = -3; i <= 3; i++) {
      const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.019, 0.4, 6), hairMat);
      braid.position.set(i * 0.048, -0.02, -0.145 + Math.abs(i) * 0.018);
      braid.rotation.x = 0.14;
      braid.rotation.z = i * -0.06;
      head.add(braid);
    }
    for (const s of [-1, 1]) {
      const sideBraid = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.019, 0.36, 6), hairMat);
      sideBraid.position.set(s * 0.168, -0.04, 0.02);
      sideBraid.rotation.z = s * -0.12;
      const bead = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.034, 8), beadMat);
      bead.position.set(s * 0.18, -0.16, 0.02);
      head.add(sideBraid, bead);
    }
  } else if (style === 'largo_lacio') {
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.14), hairMat);
    back.position.set(0, -0.06, -0.13);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.36, 0.2), hairMat);
    sideL.position.set(-0.175, -0.04, -0.02);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.36, 0.2), hairMat);
    sideR.position.set(0.175, -0.04, -0.02);
    head.add(back, sideL, sideR);
  } else if (style === 'rizado_volumen') {
    const offsets: Array<[number, number, number, number]> = [
      [0, 0.22, -0.02, 0.135],
      [-0.13, 0.17, -0.04, 0.115],
      [0.13, 0.17, -0.04, 0.115],
      [-0.16, 0.08, -0.08, 0.105],
      [0.16, 0.08, -0.08, 0.105],
      [0, 0.14, -0.15, 0.125],
      [-0.09, 0.02, -0.16, 0.105],
      [0.09, 0.02, -0.16, 0.105],
    ];
    for (const [x, y, z, r] of offsets) {
      const curl = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), hairMat);
      curl.position.set(x, y, z);
      head.add(curl);
    }
  }
}

export function buildPlayerCharacter(profile: CharacterProfile, shadowMap?: THREE.Texture): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const isFemale = profile.sex === 'female';
  const isMale = profile.sex === 'male';
  const isElder = profile.ageGroup === 'elder';
  const isYoung = profile.ageGroup === 'young';

  const shoulderScale = isMale ? 1.12 : isFemale ? 0.94 : 1.02;
  const waistScale = isFemale ? 0.84 : isMale ? 0.96 : 0.9;
  const hipScale = isFemale ? 1.06 : isMale ? 0.95 : 1.0;
  const heightScale = isYoung ? 0.96 : isElder ? 0.95 : 1.0;
  bodyPivot.scale.setScalar(heightScale);

  const skinMat = new THREE.MeshStandardMaterial({
    color: profile.skinTone,
    roughness: 0.62,
    metalness: 0.02,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf0ede7, roughness: 0.22 });
  const irisMat = new THREE.MeshStandardMaterial({ color: profile.eyeColor, roughness: 0.16, metalness: 0.1 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0e0e0e, roughness: 0.08 });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 0.85 });

  const jacketColor = isFemale ? 0x4b5c49 : isMale ? 0x4a453c : 0x47545a;
  const jacketMat = new THREE.MeshStandardMaterial({ color: jacketColor, roughness: 0.82, metalness: 0.06 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x948066, roughness: 0.88 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2c343d, roughness: 0.86, metalness: 0.05 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x38271b, roughness: 0.58, metalness: 0.14 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x1c1b19, roughness: 0.92 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x5c4f38, roughness: 0.92, metalness: 0.05 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x2e251d, roughness: 0.7, metalness: 0.18 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xadb4ba, roughness: 0.3, metalness: 0.82 });

  if (shadowMap) {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.68, 20),
      new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: 0.52, depthWrite: false })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.02;
    root.add(disc);
  }

  // Sculpted Athletic Torso (shoulders -> chest -> tapered waist -> belt -> pelvis)
  const torso = new THREE.Group();
  torso.position.y = 1.01;
  if (isElder) torso.rotation.x = 0.07;
  bodyPivot.add(torso);

  const upperChest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.255 * shoulderScale, 0.2 * waistScale, 0.42, 12),
    jacketMat
  );
  upperChest.scale.set(1.06, 1.0, 0.62);
  upperChest.position.y = 0.24;
  upperChest.castShadow = true;
  upperChest.receiveShadow = true;
  torso.add(upperChest);

  // Rounded shoulder caps blended flush into athletic shoulder line
  for (const s of [-1, 1]) {
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), jacketMat);
    delt.scale.set(1.02, 0.88, 0.92);
    delt.position.set(s * (0.245 * shoulderScale), 0.365, 0);
    delt.castShadow = true;
    torso.add(delt);
  }

  // Shirt front & collar lapels
  const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.4, 0.26), shirtMat);
  shirtFront.position.set(0, 0.22, 0.032);
  torso.add(shirtFront);
  for (const s of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.22, 0.04), jacketMat);
    lapel.position.set(s * 0.095, 0.34, 0.145);
    lapel.rotation.z = s * -0.18;
    torso.add(lapel);
  }

  // Waist, tactical belt & brass buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.195 * waistScale, 0.205 * hipScale, 0.08, 12), strapMat);
  belt.scale.set(1.08, 1.0, 0.64);
  belt.position.y = 0.01;
  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.03), metalMat);
  beltBuckle.position.set(0, 0.01, 0.135);
  torso.add(belt, beltBuckle);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.205 * hipScale, 0.19 * hipScale, 0.22, 12), pantsMat);
  pelvis.scale.set(1.08, 1.0, 0.64);
  pelvis.position.y = -0.12;
  pelvis.castShadow = true;
  torso.add(pelvis);

  // Hip utility pouch
  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.065), packMat);
  pouch.position.set(-0.21 * hipScale, -0.04, 0.05);
  torso.add(pouch);

  // Colombian mustard scarf
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.038, 8, 14), new THREE.MeshStandardMaterial({ color: 0xb68a32, roughness: 0.9 }));
  scarf.position.y = 0.455;
  scarf.rotation.x = Math.PI / 2 + 0.12;
  torso.add(scarf);

  // Signature Survivor Backpack
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.19), packMat);
  backpack.position.set(0, 0.22, -0.215);
  backpack.castShadow = true;
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 0.21), strapMat);
  flap.position.set(0, 0.36, -0.215);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.36, 10), new THREE.MeshStandardMaterial({ color: 0x3b4d3e, roughness: 0.9 }));
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 0.47, -0.215);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.045, 0.025), metalMat);
  buckle.position.set(0, 0.22, -0.32);
  const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.44, 0.28), strapMat);
  strapL.position.set(-0.145 * shoulderScale, 0.22, -0.02);
  const strapR = strapL.clone();
  strapR.position.x = 0.145 * shoulderScale;
  const flashBody = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.11, 8), metalMat);
  flashBody.rotation.x = Math.PI / 2;
  flashBody.position.set(-0.15 * shoulderScale, 0.29, 0.145);
  const flashLens = new THREE.Mesh(new THREE.CircleGeometry(0.018, 8), new THREE.MeshBasicMaterial({ color: 0xffe4a8 }));
  flashLens.position.set(-0.15 * shoulderScale, 0.29, 0.205);
  torso.add(backpack, flap, bedroll, buckle, strapL, strapR, flashBody, flashLens);

  // Sculpted Head & Realistic Face
  const head = new THREE.Group();
  head.position.set(0, 0.61, 0.012);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.084, 0.13, 12), skinMat);
  neck.position.y = -0.135;
  head.add(neck);

  // Cranium + tapered jawline/chin
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.184, 18, 16), skinMat);
  skull.scale.set(0.92, 1.06, 0.98);
  skull.position.y = 0.015;
  skull.castShadow = true;
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.088, 0.12, 12), skinMat);
  jaw.scale.set(1.0, 1.0, 0.96);
  jaw.position.set(0, -0.075, 0.03);
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), skinMat);
  chin.scale.set(1.15, 0.8, 0.9);
  chin.position.set(0, -0.125, 0.082);
  head.add(jaw, chin);

  // Ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), skinMat);
    ear.scale.set(0.45, 1.15, 0.78);
    ear.position.set(s * 0.168, 0.0, -0.01);
    head.add(ear);
  }

  // Sculpted Nose bridge + tip
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.072, 0.045), skinMat);
  noseBridge.position.set(0, 0.008, 0.168);
  noseBridge.rotation.x = -0.22;
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), skinMat);
  noseTip.position.set(0, -0.025, 0.192);
  head.add(noseBridge, noseTip);

  // Expressive layered Eyes (sclera + iris + pupil + specular catchlight + upper eyelid + angled brows)
  const browMat = new THREE.MeshStandardMaterial({ color: isElder ? 0x7b7872 : profile.hairColor, roughness: 0.9 });
  for (const side of [-1, 1]) {
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.031, 10, 8), eyeWhiteMat);
    eyeW.scale.set(1.1, 0.82, 0.75);
    eyeW.position.set(side * 0.064, 0.028, 0.158);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), irisMat);
    iris.position.set(side * 0.064, 0.028, 0.176);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), pupilMat);
    pupil.position.set(side * 0.064, 0.028, 0.188);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0036, 5, 5), catchlightMat);
    glint.position.set(side * 0.064 + 0.005, 0.034, 0.194);
    const eyelid = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.008, 0.024), lashMat);
    eyelid.position.set(side * 0.064, 0.048, 0.17);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.014, 0.024), browMat);
    brow.position.set(side * 0.064, 0.074, 0.17);
    brow.rotation.z = side * -0.08;
    head.add(eyeW, iris, pupil, glint, eyelid, brow);
  }

  // Sculpted Mouth
  const lipColor = new THREE.Color(profile.skinTone).lerp(new THREE.Color('#6b332c'), 0.45);
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.013, 0.02),
    new THREE.MeshStandardMaterial({ color: lipColor, roughness: 0.72 })
  );
  mouth.position.set(0, -0.072, 0.156);
  head.add(mouth);

  addHairStyle(head, profile.hairStyle, profile.hairColor, isElder);

  if (isElder && isMale) {
    const beard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.09, 10), new THREE.MeshStandardMaterial({ color: 0x9e9c96, roughness: 0.92 }));
    beard.position.set(0, -0.105, 0.095);
    head.add(beard);
  }

  // Articulated Arms (upper arm + elbow joint + cuffed forearm + hand)
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (0.268 * shoulderScale), 0.36, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.056, 0.28, 10), jacketMat);
    upper.position.y = -0.13;
    upper.castShadow = true;
    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), jacketMat);
    elbowJoint.position.y = -0.27;
    const forearm = new THREE.Group();
    forearm.position.set(0, -0.27, 0);
    const sleeveCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.06, 10), jacketMat);
    sleeveCuff.position.y = -0.02;
    const fMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.041, 0.26, 10), skinMat);
    fMesh.position.y = -0.15;
    fMesh.castShadow = true;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.09, 0.052), skinMat);
    hand.position.set(0, -0.295, 0.01);
    forearm.add(sleeveCuff, fMesh, hand);
    pivot.add(upper, elbowJoint, forearm);
    torso.add(pivot);
    return { pivot, forearm };
  };
  // El cuerpo mira hacia +Z, así que su lado derecho es -X.
  const leftA = makeArm(1);
  const rightA = makeArm(-1);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.3, 0.055);
  rightA.forearm.add(weaponMount);

  const { weapons, modMeshes } = buildWeaponMeshes();
  (Object.keys(weapons) as WeaponId[]).forEach((wid) => {
    weapons[wid].visible = wid === 'machete';
    weaponMount.add(weapons[wid]);
  });

  // Articulated Legs (thigh + knee pad + shin + boot with sole)
  const makeLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (0.125 * hipScale), 0.85, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.068, 0.42, 10), pantsMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    const shin = new THREE.Group();
    shin.position.set(0, -0.41, 0);
    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.066, 8, 8), strapMat);
    kneePad.position.set(0, 0.0, 0.02);
    const sMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.054, 0.36, 10), pantsMat);
    sMesh.position.y = -0.19;
    sMesh.castShadow = true;
    const bootUpper = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.11, 0.24), bootMat);
    bootUpper.position.set(0, -0.39, 0.045);
    bootUpper.castShadow = true;
    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.136, 0.036, 0.255), soleMat);
    bootSole.position.set(0, -0.44, 0.048);
    shin.add(kneePad, sMesh, bootUpper, bootSole);
    pivot.add(thigh, shin);
    bodyPivot.add(pivot);
    return { pivot, shin };
  };
  const leftL = makeLeg(-1);
  const rightL = makeLeg(1);

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else m.material?.dispose();
      }
    });
  };

  return {
    root,
    bodyPivot,
    torso,
    head,
    leftArm: leftA.pivot,
    rightArm: rightA.pivot,
    leftForearm: leftA.forearm,
    rightForearm: rightA.forearm,
    leftLeg: leftL.pivot,
    rightLeg: rightL.pivot,
    leftShin: leftL.shin,
    rightShin: rightL.shin,
    weaponMount,
    weapons,
    modMeshes,
    dispose,
  };
}

/** Carabina corta de Mateo y de los saqueadores; el origen es el puño y el cañón mira a +Z. */
function buildCarbine(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5d4029, roughness: 0.72 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2f33, metalness: 0.78, roughness: 0.34 });
  const box = (w: number, h: number, d: number, y: number, z: number, mat: THREE.Material, tilt = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(0, y, z);
    mesh.rotation.x = tilt;
    mesh.castShadow = true;
    g.add(mesh);
  };
  box(0.036, 0.085, 0.04, -0.035, -0.03, wood, 0.3);
  box(0.038, 0.06, 0.24, 0.0, -0.17, wood, 0.12);
  box(0.042, 0.062, 0.2, 0.024, 0.05, steel);
  box(0.026, 0.09, 0.045, -0.04, 0.085, steel, -0.15);
  box(0.044, 0.044, 0.2, 0.016, 0.24, wood);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.4, 8), steel);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.034, 0.36);
  g.add(barrel);
  box(0.006, 0.022, 0.008, 0.055, 0.54, steel);
  return g;
}

export interface EnemyRig {
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  telegraphMesh: THREE.Mesh;
  listenBeacon: THREE.Mesh;
  hitMeshes: THREE.Mesh[];
  laserLine?: THREE.Line;
  rifleMesh?: THREE.Object3D;
}

export function buildEnemyMesh(type: EnemyType, shadowMap?: THREE.Texture): EnemyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const scale = type === 'jefe' ? 1.85 : type === 'bruto' ? 1.4 : type === 'chasqueador' ? 1.07 : 1.0;
  body.scale.setScalar(scale);

  if (shadowMap) {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.62 * scale, 16),
      new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: 0.45, depthWrite: false })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.02;
    root.add(disc);
  }

  const hitMeshes: THREE.Mesh[] = [];
  const reg = (m: THREE.Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    hitMeshes.push(m);
    return m;
  };

  const skinColor =
    type === 'jefe'
      ? 0x45493a
      : type === 'errante'
        ? 0x868f78
        : type === 'trepador'
          ? 0x8b8a78
          : type === 'chasqueador'
          ? 0x696050
          : type === 'bruto'
            ? 0x515548
            : 0xb07d57;
  const clothColor =
    type === 'jefe'
      ? 0x26211c
      : type === 'errante'
        ? 0x383d43
        : type === 'chasqueador'
          ? 0x4b382e
          : type === 'bruto'
            ? 0x2c2a27
            : 0x2d2926;

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.85 });
  const clothMat = new THREE.MeshStandardMaterial({ color: clothColor, roughness: 0.92 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x22201d, roughness: 0.88 });
  const eyeColor = type === 'jefe' ? 0xff9d2b : type === 'bruto' ? 0xff4a2b : type === 'chasqueador' ? 0xe08f38 : 0xdcc048;

  // Sculpted hunched torso
  const torso = reg(new THREE.Mesh(new THREE.CylinderGeometry(type === 'bruto' ? 0.32 : 0.23, 0.19, 0.62, 10), clothMat));
  torso.scale.set(1.08, 1.0, 0.68);
  torso.position.y = 1.18;
  if (type !== 'saqueador') torso.rotation.x = 0.14;
  body.add(torso);

  const neck = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.08, 0.12, 8), skinMat));
  neck.position.set(0, 1.52, type === 'saqueador' ? 0 : 0.05);
  body.add(neck);

  const head = reg(new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 12), skinMat));
  head.scale.set(0.92, 1.06, 0.98);
  head.position.set(0, 1.66, type === 'saqueador' ? 0 : 0.09);
  const jaw = reg(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.14), skinMat));
  jaw.position.set(0, 1.56, type === 'saqueador' ? 0.05 : 0.15);
  body.add(head, jaw);

  if (type === 'chasqueador') {
    const fungalMat = new THREE.MeshStandardMaterial({ color: 0xb8763e, roughness: 0.9, emissive: 0x3a1c08, emissiveIntensity: 0.35 });
    for (let i = 0; i < 6; i++) {
      const plate = reg(new THREE.Mesh(new THREE.DodecahedronGeometry(0.105, 0), fungalMat));
      const a = (i / 6) * Math.PI * 2;
      plate.position.set(Math.cos(a) * 0.135, 1.7 + Math.sin(a) * 0.08, 0.17);
      body.add(plate);
    }
  } else if (type === 'bruto' || type === 'jefe') {
    const armorMat = new THREE.MeshStandardMaterial({
      color: type === 'jefe' ? 0x3a2f24 : 0x3d3b32,
      roughness: 0.95,
      emissive: type === 'jefe' ? 0x3d1c06 : 0x000000,
      emissiveIntensity: type === 'jefe' ? 0.35 : 0,
    });
    const shL = reg(new THREE.Mesh(new THREE.DodecahedronGeometry(type === 'jefe' ? 0.3 : 0.24, 0), armorMat));
    shL.position.set(-0.36, 1.44, 0);
    const shR = shL.clone();
    shR.position.x = 0.36;
    const chestPlate = reg(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.44, 0.16), armorMat));
    chestPlate.position.set(0, 1.24, 0.18);
    body.add(shL, shR, chestPlate);
    if (type === 'jefe') {
      const sporeCrown = new THREE.MeshStandardMaterial({
        color: 0xd98a2b,
        emissive: 0xc24914,
        emissiveIntensity: 0.85,
        roughness: 0.6,
      });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const pustule = reg(new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), sporeCrown));
        pustule.position.set(Math.cos(a) * 0.22, 1.72 + (i % 2) * 0.08, Math.sin(a) * 0.18);
        body.add(pustule);
      }
      const bossLight = new THREE.PointLight(0xff6b2b, 3.8, 9);
      bossLight.position.set(0, 1.8, 0.3);
      body.add(bossLight);
    }
  } else if (type === 'saqueador') {
    const bandana = reg(new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.13, 0.23), new THREE.MeshStandardMaterial({ color: 0xa82e2e, roughness: 0.85 })));
    bandana.position.set(0, 1.59, 0.07);
    const cap = reg(new THREE.Mesh(new THREE.SphereGeometry(0.186, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.44), new THREE.MeshStandardMaterial({ color: 0x2a2b29, roughness: 0.9 })));
    cap.position.set(0, 1.7, 0);
    const vest = reg(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.32), new THREE.MeshStandardMaterial({ color: 0x4b4233, roughness: 0.88 })));
    vest.position.set(0, 1.2, 0);
    body.add(bandana, cap, vest);
  } else {
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), new THREE.MeshBasicMaterial({ color: eyeColor }));
      eye.position.set(s * 0.06, 1.68, 0.24);
      body.add(eye);
    }
  }

  let rifleMesh: THREE.Object3D | undefined;
  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (type === 'bruto' ? 0.41 : 0.29), 1.4, 0);
    const upper = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.31, 8), clothMat));
    upper.position.y = -0.14;
    const lower = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.31, 8), skinMat));
    lower.position.y = -0.43;
    const hand = reg(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.055), skinMat));
    hand.position.y = -0.6;
    pivot.add(upper, lower, hand);
    if (type === 'saqueador' && side === 1) {
      rifleMesh = buildCarbine();
      rifleMesh.position.set(0, -0.44, 0.32);
      pivot.add(rifleMesh);
    }
    body.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const makeLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.125, 0.85, 0);
    const thigh = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.064, 0.42, 8), clothMat));
    thigh.position.y = -0.2;
    const shin = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.38, 8), clothMat));
    shin.position.y = -0.58;
    const boot = reg(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.22), bootMat));
    boot.position.set(0, -0.8, 0.04);
    pivot.add(thigh, shin, boot);
    body.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const telegraphMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.55 * scale, 0.92 * scale, 20),
    new THREE.MeshBasicMaterial({
      color: type === 'bruto' ? 0xff3b2f : type === 'saqueador' ? 0xff8c2b : 0xe84838,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  telegraphMesh.rotation.x = -Math.PI / 2;
  telegraphMesh.position.y = 0.05;
  telegraphMesh.visible = false;
  root.add(telegraphMesh);

  let laserLine: THREE.Line | undefined;
  if (type === 'saqueador') {
    const lGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 1.35, 0),
      new THREE.Vector3(0, 1.35, 16),
    ]);
    laserLine = new THREE.Line(
      lGeo,
      new THREE.LineBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0.8 })
    );
    laserLine.visible = false;
    root.add(laserLine);
  }

  const listenBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.55 * scale, 10, 8),
    new THREE.MeshBasicMaterial({
      color: type === 'saqueador' ? 0xe87b4a : 0xdbe6dc,
      transparent: true,
      opacity: 0.36,
      depthTest: false,
      depthWrite: false,
      wireframe: true,
    })
  );
  listenBeacon.position.y = 1.15 * scale;
  listenBeacon.renderOrder = 25;
  listenBeacon.visible = false;
  root.add(listenBeacon);

  return { root, body, leftArm, rightArm, leftLeg, rightLeg, telegraphMesh, listenBeacon, hitMeshes, laserLine, rifleMesh };
}

export interface AllyRig {
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  gun: THREE.Group;
  muzzleFlash: THREE.Sprite;
}

export function buildAllyMesh(shadowMap?: THREE.Texture): AllyRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  if (shadowMap) {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.58, 16),
      new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: 0.45, depthWrite: false })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.02;
    root.add(disc);
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.56, 20),
    new THREE.MeshBasicMaterial({ color: 0x6fcf8a, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  root.add(ring);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb98258, roughness: 0.72 });
  const ponchoMat = new THREE.MeshStandardMaterial({ color: 0x365b63, roughness: 0.88 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2f332e, roughness: 0.88 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.65 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x2d2924, roughness: 0.85 });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.62, 10), ponchoMat);
  torso.scale.set(1.06, 1.0, 0.68);
  torso.position.y = 1.18;
  torso.castShadow = true;
  const scarf = new THREE.Mesh(
    new THREE.TorusGeometry(0.145, 0.036, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0xd9a63b, roughness: 0.85 })
  );
  scarf.position.y = 1.48;
  scarf.rotation.x = Math.PI / 2 + 0.1;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 12), skinMat);
  head.position.y = 1.66;
  head.castShadow = true;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.188, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.44), capMat);
  cap.position.y = 1.71;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.12), capMat);
  visor.position.set(0, 1.72, 0.16);
  body.add(torso, scarf, head, cap, visor);

  const makeArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.27, 1.38, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.3, 8), ponchoMat);
    upper.position.y = -0.14;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.28, 8), skinMat);
    lower.position.y = -0.41;
    pivot.add(upper, lower);
    body.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const gunGroup = buildCarbine();
  gunGroup.position.set(-0.02, -0.48, 0.2);
  gunGroup.rotation.x = 0.25;
  rightArm.add(gunGroup);

  const muzzleFlash = flashSprite(0.7);
  muzzleFlash.position.set(0, 0.03, 0.58);
  muzzleFlash.visible = false;
  gunGroup.add(muzzleFlash);

  const makeLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.125, 0.85, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.056, 0.76, 8), pantsMat);
    leg.position.y = -0.38;
    leg.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.22), bootMat);
    boot.position.set(0, -0.8, 0.04);
    pivot.add(leg, boot);
    body.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return { root, body, leftArm, rightArm, leftLeg, rightLeg, gun: gunGroup, muzzleFlash };
}
