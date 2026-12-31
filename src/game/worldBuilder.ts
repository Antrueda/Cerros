import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';
import type { InteractiveDoorDef } from './types';
import { ZIPLINES } from './rules';
import {
  ELECTRIC_HAZARDS,
  FLOODED_PARK_BOUNDS,
  INTERACTIVE_DOORS,
  INTERIOR_FLOORS,
  MONSERRATE_SUMMIT,
  SHELTER_GATE,
  TOXIC_ZONES,
  WORKBENCH_POS,
  WORLD_OBSTACLES,
} from './worldData';

export interface DoorRuntimeVisual {
  def: InteractiveDoorDef;
  pivot: THREE.Group;
  isOpen: boolean;
  angle: number;
}

export interface ElectricVisual {
  id: string;
  sparkLine: THREE.Line;
  glowLight: THREE.PointLight;
  puddle: THREE.Mesh;
}

export interface BuiltWorld {
  group: THREE.Group;
  wallColliders: THREE.Mesh[];
  groundMat: THREE.MeshStandardMaterial;
  gateMesh: THREE.Group;
  turretGroup: THREE.Group;
  turretHead: THREE.Group;
  floodlight: THREE.PointLight;
  floodlightBeam: THREE.Mesh;
  sporeGroups: THREE.Group[];
  foliageSwayers: THREE.Mesh[];
  doorVisuals: DoorRuntimeVisual[];
  electricVisuals: ElectricVisual[];
  tunnelLights: THREE.PointLight[];
  dispose: () => void;
}

function makeTransMilenioBus(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0x9e2420, roughness: 0.62, metalness: 0.28 });
  const darkRedMat = new THREE.MeshStandardMaterial({ color: 0x611715, roughness: 0.78, metalness: 0.2 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xbdb7ad, roughness: 0.72, metalness: 0.18 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x202b30, roughness: 0.18, metalness: 0.55 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e1f1e, roughness: 0.92 });
  const yellowStripe = new THREE.MeshStandardMaterial({ color: 0xd19f2e, roughness: 0.65 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.72, d), redMat);
  chassis.position.y = h * 0.42;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  g.add(chassis);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.12, d + 0.02), yellowStripe);
  stripe.position.y = h * 0.45;
  g.add(stripe);

  const windows = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, h * 0.28, d - 0.4), glassMat);
  windows.position.y = h * 0.8;
  g.add(windows);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(w, 0.18, d), roofMat);
  roof.position.y = h - 0.08;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  const ac = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 1.4), darkRedMat);
  ac.position.set(0, h + 0.05, -d * 0.22);
  g.add(ac);

  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) {
    for (const sz of [-d * 0.33, d * 0.33]) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(sx * (w / 2 - 0.05), 0.36, sz);
      g.add(wheel);
    }
  }
  return g;
}

function makeBogotaTaxi(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xc99c28, roughness: 0.48, metalness: 0.38 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x222c30, roughness: 0.16, metalness: 0.65 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1b1a, roughness: 0.92 });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x5c3622, roughness: 0.88 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.56, d), yellowMat);
  body.position.y = h * 0.38;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, h * 0.44, d * 0.54), yellowMat);
  cab.position.set(0, h * 0.78, -d * 0.04);
  cab.castShadow = true;
  g.add(cab);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, h * 0.28, d * 0.46), glassMat);
  windshield.position.set(0, h * 0.78, -d * 0.04);
  g.add(windshield);

  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.16), new THREE.MeshStandardMaterial({ color: 0xf2f0e6, roughness: 0.4 }));
  sign.position.set(0, h + 0.06, 0);
  g.add(sign);

  const hoodRust = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.04, d * 0.22), rustMat);
  hoodRust.position.set(0.15, h * 0.66, d * 0.25);
  g.add(hoodRust);

  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.28, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const sx of [-1, 1]) {
    for (const sz of [-d * 0.3, d * 0.3]) {
      const wheel = new THREE.Mesh(wheelGeo, tireMat);
      wheel.position.set(sx * (w / 2 - 0.04), 0.3, sz);
      g.add(wheel);
    }
  }
  return g;
}

export function buildBogotaWorld(textures: ProceduralTexturePack): BuiltWorld {
  const group = new THREE.Group();
  const wallColliders: THREE.Mesh[] = [];
  const sporeGroups: THREE.Group[] = [];
  const foliageSwayers: THREE.Mesh[] = [];
  const doorVisuals: DoorRuntimeVisual[] = [];
  const electricVisuals: ElectricVisual[] = [];
  const tunnelLights: THREE.PointLight[] = [];

  // 1. Main ground extended far beyond playable radius
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.06,
    roughness: 0.92,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(165, 56), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Refugio cobblestone courtyard pad
  const patioMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.cobbleMap,
    roughness: 0.88,
  });
  const patio = new THREE.Mesh(new THREE.PlaneGeometry(22.4, 19.6), patioMat);
  patio.rotation.x = -Math.PI / 2;
  patio.position.set(0, 0.025, 22);
  patio.receiveShadow = true;
  group.add(patio);

  // Faded yellow Colombian road lane markings along Avenida Séptima
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xbf9b3b,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  for (let z = 8; z >= -30; z -= 6.0) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 3.0), stripeMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(1.2, 0.032, z);
    group.add(dash);
  }

  // Materials
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.woodMap, roughness: 0.85 });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x6f6e67,
    map: textures.asphaltMap,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.04,
    roughness: 0.92,
  });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8f8a7d, map: textures.cobbleMap, roughness: 0.92 });
  const sandbagMat = new THREE.MeshStandardMaterial({
    color: 0x8a7957,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.05,
    roughness: 0.95,
  });
  const roofTileMat = new THREE.MeshStandardMaterial({ color: 0x873d28, roughness: 0.84 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.82 });
  const doorWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4426, map: textures.woodMap, roughness: 0.78 });

  // 2. Interior Floors, Roofs, Tunnel Arch & Emergency Lighting
  for (const inf of INTERIOR_FLOORS) {
    const fl = new THREE.Mesh(
      new THREE.PlaneGeometry(inf.w, inf.d),
      new THREE.MeshStandardMaterial({
        color: inf.color,
        map: inf.isTunnel ? textures.asphaltMap : textures.cobbleMap,
        roughness: inf.isTunnel ? 0.65 : 0.82,
      })
    );
    fl.rotation.x = -Math.PI / 2;
    fl.position.set(inf.x, inf.y, inf.z);
    fl.receiveShadow = true;
    group.add(fl);

    if (inf.ceilingY) {
      const ceil = new THREE.Mesh(
        new THREE.BoxGeometry(inf.w + 0.8, 0.42, inf.d + 0.8),
        inf.isTunnel ? new THREE.MeshStandardMaterial({ color: 0x333734, roughness: 0.94 }) : roofTileMat
      );
      ceil.position.set(inf.x, inf.ceilingY + 0.16, inf.z);
      ceil.castShadow = true;
      ceil.receiveShadow = true;
      group.add(ceil);
    }

    if (inf.isTunnel) {
      // Underground station yellow tactile platform line + emergency red/amber lights
      const lineL = new THREE.Mesh(
        new THREE.PlaneGeometry(0.18, inf.d - 1.2),
        new THREE.MeshStandardMaterial({ color: 0xc99c28, roughness: 0.75 })
      );
      lineL.rotation.x = -Math.PI / 2;
      lineL.position.set(inf.x - 2.6, 0.055, inf.z);
      const lineR = lineL.clone();
      lineR.position.x = inf.x + 2.6;
      group.add(lineL, lineR);

      // Station sign header at both entrances
      const signMat = new THREE.MeshStandardMaterial({
        color: 0x1b2426,
        emissive: 0x6b2016,
        emissiveIntensity: 0.65,
      });
      for (const sz of [inf.z - inf.d / 2 + 0.25, inf.z + inf.d / 2 - 0.25]) {
        const header = new THREE.Mesh(new THREE.BoxGeometry(inf.w, 0.68, 0.42), signMat);
        header.position.set(inf.x, 3.6, sz);
        group.add(header);
      }

      // Red emergency point lights inside tunnel
      for (const tz of [inf.z + 5.2, inf.z, inf.z - 5.2]) {
        const tube = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 0.1, 0.18),
          new THREE.MeshBasicMaterial({ color: 0xff5a3d })
        );
        tube.position.set(inf.x, 3.65, tz);
        const tl = new THREE.PointLight(0xff4e32, 7.5, 13, 1.5);
        tl.position.set(inf.x, 3.1, tz);
        tunnelLights.push(tl);
        group.add(tube, tl);
      }
    } else {
      // Warm interior bulb hanging inside Farmacia / Taller
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd585 })
      );
      bulb.position.set(inf.x, (inf.ceilingY ?? 3.8) - 0.45, inf.z);
      const bl = new THREE.PointLight(0xffbb5e, 6.5, 12, 1.4);
      bl.position.set(inf.x, (inf.ceilingY ?? 3.8) - 0.85, inf.z);
      group.add(bulb, bl);
    }
  }

  // Interior shelves/props for Farmacia La Candelaria & Taller El Dorado
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0x5c4b37, roughness: 0.85 });
  const shelfF = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.1, 2.4), shelfMat);
  shelfF.position.set(-23.2, 1.05, 5.6);
  const shelfT = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.1, 2.4), trimMat);
  shelfT.position.set(22.2, 1.05, -0.8);
  group.add(shelfF, shelfT);

  // Subtle green/amber doorframes so players clearly spot enterable interiors!
  const farmSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.55, 2.6),
    new THREE.MeshStandardMaterial({ color: 0x2f6b47, emissive: 0x163824, emissiveIntensity: 0.45 })
  );
  farmSign.position.set(-15.5, 3.05, 3.5);
  const tallerSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.55, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xb87f24, emissive: 0x4f350d, emissiveIntensity: 0.45 })
  );
  tallerSign.position.set(14.5, 3.05, -3.0);
  group.add(farmSign, tallerSign);

  // 3. Build all world obstacles
  for (const ob of WORLD_OBSTACLES) {
    const baseY = ob.y ?? 0;
    if (ob.kind === 'bus') {
      const bus = makeTransMilenioBus(ob.w, ob.d, ob.h);
      bus.position.set(ob.x, baseY, ob.z);
      group.add(bus);
      continue;
    }
    if (ob.kind === 'taxi') {
      const isRotated = ob.w > ob.d;
      const taxi = makeBogotaTaxi(isRotated ? ob.d : ob.w, isRotated ? ob.w : ob.d, ob.h);
      taxi.position.set(ob.x, baseY, ob.z);
      if (isRotated) taxi.rotation.y = Math.PI / 2;
      group.add(taxi);
      continue;
    }
    if (ob.kind === 'barricade') {
      const bg = new THREE.Group();
      for (let row = 0; row < 2; row++) {
        for (let i = -1; i <= 1; i++) {
          const bag = new THREE.Mesh(new THREE.BoxGeometry(ob.w * 0.34, 0.44, ob.d * 0.92), sandbagMat);
          bag.position.set(i * (ob.w * 0.31), 0.24 + row * 0.42, (row % 2) * 0.05);
          bag.rotation.y = i * 0.08;
          bag.castShadow = true;
          bag.receiveShadow = true;
          bg.add(bag);
        }
      }
      bg.position.set(ob.x, baseY, ob.z);
      group.add(bg);
      continue;
    }
    if (ob.kind === 'barrier') {
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(ob.w, ob.h, ob.d), concreteMat);
      barrier.position.set(ob.x, baseY + ob.h / 2, ob.z);
      barrier.castShadow = true;
      barrier.receiveShadow = true;
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(ob.w + 0.04, 0.14, ob.d + 0.04),
        new THREE.MeshStandardMaterial({ color: 0xb88b2e, roughness: 0.78 })
      );
      cap.position.set(ob.x, baseY + ob.h - 0.08, ob.z);
      group.add(barrier, cap);
      wallColliders.push(barrier);
      continue;
    }
    if (ob.kind === 'terrace') {
      // Walkable Monserrate stone terrace & steps with subtle green mossy edges
      const ter = new THREE.Mesh(new THREE.BoxGeometry(ob.w, ob.h, ob.d), stoneMat);
      ter.position.set(ob.x, baseY + ob.h / 2, ob.z);
      ter.castShadow = true;
      ter.receiveShadow = true;
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(ob.w + 0.12, 0.14, ob.d + 0.12),
        new THREE.MeshStandardMaterial({ color: 0xa69d8c, roughness: 0.88 })
      );
      rim.position.set(ob.x, baseY + ob.h - 0.06, ob.z);
      group.add(ter, rim);
      continue;
    }
    if (ob.kind === 'crate') {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(ob.w, ob.h, ob.d), woodMat);
      crate.position.set(ob.x, baseY + ob.h / 2, ob.z);
      crate.castShadow = true;
      crate.receiveShadow = true;
      const strap = new THREE.Mesh(new THREE.BoxGeometry(ob.w + 0.05, 0.12, ob.d + 0.05), trimMat);
      strap.position.set(ob.x, baseY + ob.h * 0.5, ob.z);
      group.add(crate, strap);
      continue;
    }
    if (ob.kind === 'workbench') {
      const wb = new THREE.Group();
      const top = new THREE.Mesh(new THREE.BoxGeometry(ob.w, 0.14, ob.d), woodMat);
      top.position.y = ob.h;
      top.castShadow = true;
      wb.add(top);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, ob.h, 0.14), trimMat);
          leg.position.set(sx * (ob.w / 2 - 0.14), ob.h / 2, sz * (ob.d / 2 - 0.14));
          wb.add(leg);
        }
      }
      const lantern = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.12, 0.28, 8),
        new THREE.MeshStandardMaterial({ color: 0xffc662, emissive: 0xff9f2e, emissiveIntensity: 1.4, roughness: 0.3 })
      );
      lantern.position.set(0.8, ob.h + 0.21, 0);
      const lLight = new THREE.PointLight(0xffaa44, 5, 10);
      lLight.position.set(0.8, ob.h + 0.5, 0);
      wb.add(lantern, lLight);
      wb.position.set(ob.x, baseY, ob.z);
      group.add(wb);
      continue;
    }

    // Walls, Pillars & Colonial Bogotá Buildings
    const bMat = new THREE.MeshStandardMaterial({
      color: ob.color ? new THREE.Color(ob.color) : 0xffffff,
      ...(ob.kind === 'pillar'
        ? { bumpMap: textures.asphaltBump, bumpScale: 0.04 }
        : { map: textures.brickMap, bumpMap: textures.brickBump, bumpScale: 0.08 }),
      roughness: 0.88,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(ob.w, ob.h, ob.d), bMat);
    mesh.position.set(ob.x, baseY + ob.h / 2, ob.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    wallColliders.push(mesh);

    if (ob.kind === 'building') {
      const eave = new THREE.Mesh(new THREE.BoxGeometry(ob.w + 0.65, 0.45, ob.d + 0.65), roofTileMat);
      eave.position.set(ob.x, baseY + ob.h + 0.12, ob.z);
      eave.castShadow = true;
      group.add(eave);

      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 1.15, 10),
        new THREE.MeshStandardMaterial({ color: 0x3a4046, roughness: 0.72, metalness: 0.2 })
      );
      tank.position.set(ob.x + ob.w * 0.22, baseY + ob.h + 0.85, ob.z - ob.d * 0.18);
      group.add(tank);

      if (ob.h >= 7.0) {
        const balcMat = new THREE.MeshStandardMaterial({ color: 0x262624, roughness: 0.55, metalness: 0.65 });
        const balcSlab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.9), trimMat);
        balcSlab.position.set(ob.x, baseY + 4.15, ob.z + ob.d / 2 + 0.42);
        const balcRail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 0.08), balcMat);
        balcRail.position.set(ob.x, baseY + 4.5, ob.z + ob.d / 2 + 0.82);
        group.add(balcSlab, balcRail);
      }

      const winMat = new THREE.MeshStandardMaterial({ color: 0x202221, roughness: 0.3, metalness: 0.35 });
      const countX = Math.max(1, Math.floor(ob.w / 3.2));
      for (let i = 0; i < countX; i++) {
        const wx = ob.x - ob.w / 2 + (i + 0.5) * (ob.w / countX);
        const winF = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.5, 0.18), winMat);
        winF.position.set(wx, baseY + Math.min(ob.h - 1.5, 3.2), ob.z + ob.d / 2 + 0.02);
        const winB = winF.clone();
        winB.position.z = ob.z - ob.d / 2 - 0.02;
        group.add(winF, winB);
      }
    }
  }

  // 4. Interactive Hinged Doors (Farmacia & Taller)
  for (const def of INTERACTIVE_DOORS) {
    const pivot = new THREE.Group();
    pivot.position.set(def.hingeX, 0, def.hingeZ);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(def.w, def.h, def.d), doorWoodMat);
    panel.position.set(0, def.h / 2, def.d / 2);
    panel.castShadow = true;
    panel.receiveShadow = true;
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xd9a63b, metalness: 0.8, roughness: 0.3 })
    );
    knob.position.set(def.openDir > 0 ? 0.14 : -0.14, 1.12, def.d - 0.25);
    pivot.add(panel, knob);
    group.add(pivot);
    doorVisuals.push({ def, pivot, isOpen: false, angle: 0 });
  }

  // 5. Walkable Monserrate Summit Sanctuary Chapel + Bell Tower + Panoramic Glow
  const summitGroup = new THREE.Group();
  summitGroup.position.set(MONSERRATE_SUMMIT.x, MONSERRATE_SUMMIT.y, -59.2);
  const chapelRoof = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.55, 3.8), roofTileMat);
  chapelRoof.position.set(0, 5.5, 0);
  const tower = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 4.4, 2.0),
    new THREE.MeshStandardMaterial({ color: 0xe6e0d2, roughness: 0.72, emissive: 0x5c4724, emissiveIntensity: 0.35 })
  );
  tower.position.set(-2.0, 7.6, 0);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.6, 0.24), new THREE.MeshBasicMaterial({ color: 0xffe4a8 }));
  crossV.position.set(-2.0, 10.6, 0);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.24), new THREE.MeshBasicMaterial({ color: 0xffe4a8 }));
  crossH.position.set(-2.0, 10.85, 0);
  const summitLight = new THREE.PointLight(0xffdca0, 12, 26, 1.2);
  summitLight.position.set(0, 4.2, 4.5);
  summitGroup.add(chapelRoof, tower, crossV, crossH, summitLight);
  group.add(summitGroup);

  // Trail warm stone lanterns guiding the climb up Monserrate!
  for (let i = 0; i < 4; i++) {
    const lz = -33 - i * 4.5;
    const ly = 0.65 + i * 1.3;
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.4, 0.28), trimMat);
      post.position.set(sx * 3.7, ly + 0.7, lz);
      const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffd082 })
      );
      glow.position.set(sx * 3.7, ly + 1.5, lz);
      group.add(post, glow);
    }
  }

  // 6. Downed Live Electrical Cable Hazards (wet puddles + arcing blue sparks!)
  for (const eh of ELECTRIC_HAZARDS) {
    const puddle = new THREE.Mesh(
      new THREE.CircleGeometry(eh.radius, 18),
      new THREE.MeshStandardMaterial({ color: 0x1e2c35, roughness: 0.14, metalness: 0.65, transparent: true, opacity: 0.78 })
    );
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(eh.x, 0.036, eh.z);
    group.add(puddle);

    // Subtle live hazard ring around wet puddle
    const warnRing = new THREE.Mesh(
      new THREE.RingGeometry(eh.radius - 0.14, eh.radius + 0.04, 24),
      new THREE.MeshBasicMaterial({ color: 0x5cc7ff, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false })
    );
    warnRing.rotation.x = -Math.PI / 2;
    warnRing.position.set(eh.x, 0.042, eh.z);
    group.add(warnRing);

    // Sagging downed power cable from street pole into puddle
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(eh.poleX, 5.2, eh.poleZ),
      new THREE.Vector3(eh.poleX * 0.72 + eh.x * 0.28, 2.1, eh.poleZ * 0.72 + eh.z * 0.28),
      new THREE.Vector3(eh.poleX * 0.28 + eh.x * 0.72, 0.42, eh.poleZ * 0.28 + eh.z * 0.72),
      new THREE.Vector3(eh.x, 0.08, eh.z),
    ]);
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(cableCurve, 16, 0.048, 6, false),
      new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.78 })
    );
    group.add(cable);

    // Flickering blue electric spark line
    const sparkPts = [
      new THREE.Vector3(eh.x - 0.52, 0.12, eh.z),
      new THREE.Vector3(eh.x - 0.1, 0.62, eh.z + 0.16),
      new THREE.Vector3(eh.x + 0.24, 0.18, eh.z - 0.2),
      new THREE.Vector3(eh.x + 0.58, 0.65, eh.z + 0.1),
    ];
    const sparkLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(sparkPts),
      new THREE.LineBasicMaterial({ color: 0x72dbff })
    );
    const glowLight = new THREE.PointLight(0x4fc8ff, 5.2, 8, 1.5);
    glowLight.position.set(eh.x, 0.55, eh.z);
    group.add(sparkLine, glowLight);
    electricVisuals.push({ id: eh.id, sparkLine, glowLight, puddle });
  }

  // 7. Shelter Gate
  const gateMesh = new THREE.Group();
  gateMesh.position.set(SHELTER_GATE.x, 0, SHELTER_GATE.z);
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.2, 0.32), trimMat);
  frameL.position.set(-3.3, 1.6, 0);
  const frameR = frameL.clone();
  frameR.position.x = 3.3;
  const beamTop = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.36, 0.42), trimMat);
  beamTop.position.set(0, 3.2, 0);
  gateMesh.add(frameL, frameR, beamTop);
  const flagY = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.04), new THREE.MeshStandardMaterial({ color: 0xc29a32, roughness: 0.9 }));
  flagY.position.set(-1.6, 3.0, 0.25);
  const flagB = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.04), new THREE.MeshStandardMaterial({ color: 0x264173, roughness: 0.9 }));
  flagB.position.set(-1.6, 2.87, 0.25);
  const flagR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.04), new THREE.MeshStandardMaterial({ color: 0x8f2c27, roughness: 0.9 }));
  flagR.position.set(-1.6, 2.77, 0.25);
  gateMesh.add(flagY, flagB, flagR);
  group.add(gateMesh);

  // 8. Shelter Floodlight Tower
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7.2, 8), trimMat);
  pole.position.set(5.4, 3.6, 13.8);
  const lampHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.45, 0.4),
    new THREE.MeshStandardMaterial({ color: 0xffe09c, emissive: 0xffb84a, emissiveIntensity: 1.5 })
  );
  lampHead.position.set(5.4, 7.2, 13.5);
  lampHead.rotation.x = 0.45;
  const floodlight = new THREE.PointLight(0xffcb78, 18, 34, 1.4);
  floodlight.position.set(5.4, 6.8, 12.2);
  const floodlightBeam = new THREE.Mesh(
    new THREE.ConeGeometry(7.2, 11.5, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd07a, transparent: true, opacity: 0.055, side: THREE.DoubleSide, depthWrite: false })
  );
  floodlightBeam.position.set(5.4, 3.5, 9.5);
  floodlightBeam.rotation.x = -0.35;
  group.add(pole, lampHead, floodlight, floodlightBeam);

  // 9. Shelter Sentry Turret (fixed gate turret, hidden until crafted!)
  const turretGroup = new THREE.Group();
  turretGroup.position.set(3.2, 2.55, 12.2);
  turretGroup.visible = false;
  const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 0.45, 10), trimMat);
  const turretHead = new THREE.Group();
  turretHead.position.y = 0.42;
  const tBody = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.68), new THREE.MeshStandardMaterial({ color: 0x4b5349, metalness: 0.65, roughness: 0.4 }));
  const tBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), new THREE.MeshStandardMaterial({ color: 0x202224, metalness: 0.85, roughness: 0.25 }));
  tBarrel.rotation.x = Math.PI / 2;
  tBarrel.position.set(0, 0.04, -0.58);
  const tLens = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff9e2c }));
  tLens.position.set(0.22, 0.08, -0.34);
  turretHead.add(tBody, tBarrel, tLens);
  turretGroup.add(tBase, turretHead);
  group.add(turretGroup);

  // 10. Streetlamps along Avenida Séptima
  const lampPostGeo = new THREE.CylinderGeometry(0.09, 0.13, 6.2, 7);
  const lampPositions: Array<[number, number]> = [
    [-8.8, 4.0], [8.8, 4.0], [-8.8, -10.0], [8.8, -10.0], [-8.8, -22.0], [8.8, -22.0],
  ];
  for (const [lx, lz] of lampPositions) {
    const post = new THREE.Mesh(lampPostGeo, trimMat);
    post.position.set(lx, 3.1, lz);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.1), trimMat);
    arm.position.set(lx + (lx < 0 ? 0.6 : -0.6), 6.1, lz);
    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.1, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xffd28c, emissive: 0xd98a2b, emissiveIntensity: 0.7 })
    );
    bulb.position.set(lx + (lx < 0 ? 1.15 : -1.15), 6.02, lz);
    group.add(post, arm, bulb);
  }

  // 11. Toxic Spore Hazard Zones
  const fungalRockMat = new THREE.MeshStandardMaterial({ color: 0x4b5c34, emissive: 0x263814, emissiveIntensity: 0.45, roughness: 0.9 });
  for (const tz of TOXIC_ZONES) {
    const sg = new THREE.Group();
    sg.position.set(tz.x, 0, tz.z);
    const mist = new THREE.Mesh(
      new THREE.CircleGeometry(tz.radius, 24),
      new THREE.MeshBasicMaterial({ color: 0x8ea842, transparent: true, opacity: tz.id === 'spore_tunnel' ? 0.28 : 0.2, depthWrite: false })
    );
    mist.rotation.x = -Math.PI / 2;
    mist.position.y = 0.05;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(tz.radius - 0.18, tz.radius, 28),
      new THREE.MeshBasicMaterial({ color: 0x99b842, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    sg.add(mist, ring);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + tz.x;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42 + (i % 2) * 0.2, 0), fungalRockMat);
      puff.position.set(Math.cos(a) * (tz.radius * 0.45), 0.25, Math.sin(a) * (tz.radius * 0.45));
      sg.add(puff);
    }
    sporeGroups.push(sg);
    group.add(sg);
  }

  // 12. Overgrown Andean shrubs / trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x47382b, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x495c3c, roughness: 0.9 });
  const treeCoords: Array<[number, number, number]> = [
    [-16, 15, 1.1], [15, 22, 1.3], [19, 10, 1.0],
    [-12, -40, 1.4], [14, -44, 1.3], [-14, -52, 1.5], [15, -52, 1.5],
    [-30, 8, 1.5], [30, -8, 1.45], [-10, 34, 1.3], [12, 34, 1.2],
  ];
  for (const [tx, tz, sc] of treeCoords) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * sc, 0.36 * sc, 3.6 * sc, 7), trunkMat);
    trunk.position.set(tx, 1.8 * sc, tz);
    trunk.castShadow = true;
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9 * sc, 1), leafMat);
    crown.position.set(tx, 4.1 * sc, tz);
    crown.scale.set(1.2, 0.85, 1.1);
    crown.castShadow = true;
    foliageSwayers.push(crown);
    group.add(trunk, crown);
  }

  // 13. Distant Cerros Orientales & Torre Colpatria skyline behind the real walkable Monserrate
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x2e3932, roughness: 0.96 });
  const peakDefs: Array<[number, number, number, number]> = [
    [-52, -84, 38, 30],
    [0, -88, 48, 34],
    [46, -82, 40, 32],
    [82, -52, 38, 26],
    [-82, -42, 38, 24],
    [84, -8, 34, 22],
    [-84, 12, 34, 22],
  ];
  for (const [hx, hz, hr, hh] of peakDefs) {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 7), hillMat);
    peak.position.set(hx, hh * 0.4, hz);
    peak.rotation.y = hx * 0.1;
    group.add(peak);
  }

  const skyscraper = new THREE.Mesh(
    new THREE.BoxGeometry(7.5, 30, 7.5),
    new THREE.MeshStandardMaterial({ color: 0x3b403f, roughness: 0.88 })
  );
  skyscraper.position.set(28, 15, -62);
  const spireTop = new THREE.Mesh(
    new THREE.BoxGeometry(7.7, 1.2, 7.7),
    new THREE.MeshBasicMaterial({ color: 0xd99f38, transparent: true, opacity: 0.8 })
  );
  spireTop.position.set(28, 28.8, -62);
  group.add(skyscraper, spireTop);

  // Subtle Workbench ring indicator
  const wbRing = new THREE.Mesh(
    new THREE.RingGeometry(1.85, 2.02, 24),
    new THREE.MeshBasicMaterial({ color: 0xe0a63b, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false })
  );
  wbRing.rotation.x = -Math.PI / 2;
  wbRing.position.set(WORKBENCH_POS.x, 0.04, WORKBENCH_POS.z);
  group.add(wbRing);

  // 14. Parque Santander Inundado (reflective shallow water + low cyan-green mist + park lamp)
  const parkW = FLOODED_PARK_BOUNDS.maxX - FLOODED_PARK_BOUNDS.minX;
  const parkD = FLOODED_PARK_BOUNDS.maxZ - FLOODED_PARK_BOUNDS.minZ;
  const parkCx = (FLOODED_PARK_BOUNDS.minX + FLOODED_PARK_BOUNDS.maxX) * 0.5;
  const parkCz = (FLOODED_PARK_BOUNDS.minZ + FLOODED_PARK_BOUNDS.maxZ) * 0.5;
  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(parkW, parkD),
    new THREE.MeshStandardMaterial({
      color: 0x264b4b,
      roughness: 0.16,
      metalness: 0.58,
      transparent: true,
      opacity: 0.82,
    })
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(parkCx, 0.055, parkCz);
  group.add(waterMesh);

  const mistMat = new THREE.MeshBasicMaterial({
    color: 0x89b3ac,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const mistGroup = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(2.6 + (i % 3) * 0.7, 9, 7), mistMat);
    p.scale.set(1.5, 0.28, 1.3);
    p.position.set(parkCx + Math.sin(i * 1.4) * 3.8, 0.75 + (i % 2) * 0.3, parkCz + Math.cos(i * 1.1) * 4.5);
    mistGroup.add(p);
  }
  group.add(mistGroup);

  const parkPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.2, 7), trimMat);
  parkPost.position.set(parkCx - 4.2, 2.1, parkCz - 3.5);
  const parkLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xb7ebe0 })
  );
  parkLamp.position.set(parkCx - 4.2, 4.25, parkCz - 3.5);
  const parkLight = new THREE.PointLight(0x88ded0, 7.5, 16, 1.4);
  parkLight.position.set(parkCx - 4.2, 3.9, parkCz - 3.5);
  group.add(parkPost, parkLamp, parkLight);

  // 15. Rooftop wooden bridge handrails + Zipline cable & yellow anchor towers
  const railMat = new THREE.MeshStandardMaterial({ color: 0x6b4b2f, map: textures.woodMap, roughness: 0.85 });
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 5.2), railMat);
    rail.position.set(10.6 + side * 1.12, 3.55, -14.7);
    group.add(rail);
    for (const pz of [-12.3, -14.7, -17.1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.9, 0.09), railMat);
      post.position.set(10.6 + side * 1.12, 3.15, pz);
      group.add(post);
    }
  }

  for (const zDef of ZIPLINES) {
    const startVec = new THREE.Vector3(zDef.startX, zDef.startY + 2.15, zDef.startZ);
    const endVec = new THREE.Vector3(zDef.endX, zDef.endY + 1.65, zDef.endZ);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xd99f38, roughness: 0.55, metalness: 0.35 });
    const startPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.35, 8), poleMat);
    startPole.position.set(zDef.startX, zDef.startY + 1.15, zDef.startZ);
    const endPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.9, 8), poleMat);
    endPole.position.set(zDef.endX, zDef.endY + 0.9, zDef.endZ);
    const cableCurve = new THREE.LineCurve3(startVec, endVec);
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(cableCurve, 12, 0.036, 5, false),
      new THREE.MeshBasicMaterial({ color: 0xe6e0d4 })
    );
    const zipRing = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.92, 18),
      new THREE.MeshBasicMaterial({ color: 0xf0c05e, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
    );
    zipRing.rotation.x = -Math.PI / 2;
    zipRing.position.set(zDef.startX, zDef.startY + 0.05, zDef.startZ);
    group.add(startPole, endPole, cable, zipRing);
  }

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else m.material?.dispose();
      }
    });
  };

  return {
    group,
    wallColliders,
    groundMat,
    gateMesh,
    turretGroup,
    turretHead,
    floodlight,
    floodlightBeam,
    sporeGroups,
    foliageSwayers,
    doorVisuals,
    electricVisuals,
    tunnelLights,
    dispose,
  };
}
