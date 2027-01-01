import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';
import type { InteractiveDoorDef, ZiplineDef } from './types';
import { groundAt, type District, type Passage } from './districts';
import { makeBarrio } from './bolivarMesh';
import { BAR_RADIUS } from './avatar';
import { GATES, ridePoint, ZIP_CABLE } from './rules';
import { beamMaterial } from './particles';
import { buildLampGlow } from './sky';
import { CITY_KINDS } from './city';
import { FLOODED_PARK_BOUNDS, MONSERRATE_SUMMIT, SHELTER_GATE, WORKBENCH_POS } from './worldData';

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
  /** Hojas del portón, izquierda y derecha, con la bisagra en su origen. */
  gateLeaves: THREE.Group[];
  turretGroup: THREE.Group;
  turretHead: THREE.Group;
  floodlight: THREE.PointLight;
  floodlightBeam: THREE.Mesh;
  sporeGroups: THREE.Group[];
  foliageSwayers: THREE.Mesh[];
  doorVisuals: DoorRuntimeVisual[];
  electricVisuals: ElectricVisual[];
  tunnelLights: THREE.PointLight[];
  /** Las dos cabinas de cada tramo de teleférico: cuando una sube, la otra baja. */
  cabins: Record<string, THREE.Group[]>;
  /** Carrito de cada tirolesa. */
  trolleys: Record<string, THREE.Group>;
  lampGlow: ReturnType<typeof buildLampGlow>;
  /** Lo que las piezas del kit reemplazan al terminar de cargar. */
  legacy: THREE.Object3D[];
  /** Carros y buses de cajas, mientras llegan los modelos. */
  cars: THREE.Object3D[];
  dispose: () => void;
}

function makeBogotaTaxi(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const yellowMat = new THREE.MeshStandardMaterial({ name: 'pintura', color: 0xc99c28, roughness: 0.48, metalness: 0.38 });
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

/** Letrero pintado, con luz propia para que se lea de noche. */
export function makeSign(text: string, w: number, color: string, x: number, y: number, z: number, yaw: number): THREE.Mesh {
  const h = Math.max(0.5, w * 0.16);
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = Math.round((512 * h) / w);
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.strokeStyle = 'rgba(240,226,190,0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, cv.width - 16, cv.height - 16);
  ctx.fillStyle = '#f0e2be';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(cv.height * 0.56)}px "Arial Narrow", Arial, sans-serif`;
  ctx.fillText(text, 256, cv.height * 0.54, 470);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const face = new THREE.MeshStandardMaterial({ name: 'letrero', map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.4, roughness: 0.8 });
  const side = new THREE.MeshStandardMaterial({ color: 0x2a2620, roughness: 0.9 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), [side, side, side, side, face, side]);
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  return mesh;
}

/** Boca de túnel hacia otro barrio: marco, reja abierta, fondo oscuro y luz verde de salida. */
function makePassage(p: Passage): THREE.Group {
  const g = new THREE.Group();
  g.position.set(p.x, p.y ?? 0, p.z);
  g.rotation.y = p.yaw;
  if (p.bus) {
    // Por dentro, el frente del bus a oscuras; el letrero va afuera, sobre el techo, hacia el andén.
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.1), new THREE.MeshBasicMaterial({ color: 0x050706 }));
    dark.position.set(0, 1.1, -0.05);
    const glow = new THREE.PointLight(0x6fe0b0, 4, 6, 1.5);
    glow.position.set(0, 1.8, 0.8);
    g.add(dark, glow, makeSign(`A ${p.label.toUpperCase()}`, 2, '#1f5b45', 0, 1.75, 0, 0), makeSign(`A ${p.label.toUpperCase()}`, 3.2, '#1f5b45', 1.5, 2.9, 1.6, Math.PI / 2));
    return g;
  }
  const steel = new THREE.MeshStandardMaterial({ color: 0x39433f, roughness: 0.6, metalness: 0.4 });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material = steel) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    g.add(m);
  };
  box(2, 2.5, 0.05, 0, 1.25, 0.02, new THREE.MeshBasicMaterial({ color: 0x050706 }));
  for (const s of [-1, 1]) box(0.2, 2.6, 0.3, s * 1.1, 1.3, 0.1);
  box(2.4, 0.2, 0.3, 0, 2.6, 0.1);
  // Peldaños que bajan, insinuados.
  const step = new THREE.MeshStandardMaterial({ color: 0x4a504c, roughness: 0.95 });
  for (let i = 0; i < 3; i++) box(1.9, 0.03, 0.08, 0, 0.5 - i * 0.2, 0.06, step);
  for (let i = 0; i < 5; i++) box(0.04, 2.3, 0.04, 1.25 + i * 0.16, 1.2, 0.24);
  g.add(makeSign(`A ${p.label.toUpperCase()}`, 2.5, '#1f5b45', 0, 3, 0.16, 0));
  const light = new THREE.PointLight(0x6fe0b0, 5, 7, 1.5);
  light.position.set(0, 2.3, 0.9);
  g.add(light);
  return g;
}

/** Agujas, vitrales y velas de la Basílica de Lourdes; los muros son obstáculos del barrio. */
function makeBasilica(): THREE.Group {
  const g = new THREE.Group();
  const slate = new THREE.MeshStandardMaterial({ color: 0x4a4f50, roughness: 0.85 });
  const gold = new THREE.MeshBasicMaterial({ color: 0xe8c878 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  for (const x of [-7.4, 7.4]) {
    add(new THREE.ConeGeometry(2.9, 8, 4).rotateY(Math.PI / 4), slate, x, 21, -34);
    add(new THREE.BoxGeometry(0.14, 1.5, 0.14), gold, x, 25.6, -34);
    add(new THREE.BoxGeometry(0.8, 0.14, 0.14), gold, x, 25.8, -34);
    for (const y of [6.4, 12.4]) for (const dx of [-0.7, 0.7]) add(new THREE.BoxGeometry(0.8, 2.8, 0.1), new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: 0.4 }), x + dx, y, -31.96);
  }
  // Tejado a dos aguas sobre la nave.
  const gable = new THREE.Shape([new THREE.Vector2(-9.2, 0), new THREE.Vector2(9.2, 0), new THREE.Vector2(0, 5)]);
  add(new THREE.ExtrudeGeometry(gable, { depth: 22.4, bevelEnabled: false }), slate, 0, 10.3, -58);
  // Rosetón y vitrales: por dentro alumbran; por fuera se ven encendidos.
  const glass = [0x3f7fd0, 0xc8482f, 0xd9a02e, 0x3c9a63].map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
  const lead = new THREE.MeshStandardMaterial({ color: 0x2a2824, roughness: 0.7 });
  for (const z of [-34.66, -35.74]) {
    add(new THREE.CircleGeometry(1.75, 32), lead, 0, 8, z).material = lead;
    lead.side = THREE.DoubleSide;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const out = z > -35 ? 0.02 : -0.02;
      add(new THREE.CircleGeometry(0.32, 14), glass[i % 4], Math.cos(a) * 1.25, 8 + Math.sin(a) * 1.25, z + out);
      if (i % 2) add(new THREE.CircleGeometry(0.22, 12), glass[(i + 1) % 4], Math.cos(a) * 0.6, 8 + Math.sin(a) * 0.6, z + out);
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < 6; k++) {
        for (const wall of [7.92, 8.88]) {
          add(new THREE.PlaneGeometry(0.62, 0.72).rotateY(Math.PI / 2), glass[(i + k) % 4], side * wall, 4 + Math.floor(k / 2) * 0.8, -40 - i * 4.6 + (k % 2 ? 0.36 : -0.36));
        }
      }
    }
  }
  // Retablo y cruz detrás del altar.
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.8 });
  add(new THREE.BoxGeometry(8.4, 5.2, 0.2), wood, 0, 3.6, -57.06);
  add(new THREE.BoxGeometry(3, 2, 0.2), wood, 0, 7.1, -57.06);
  for (const x of [-3, 3]) add(new THREE.PlaneGeometry(1.5, 3), glass[x < 0 ? 0 : 1], x, 3.8, -56.94);
  add(new THREE.BoxGeometry(0.24, 3.4, 0.16), gold, 0, 5, -56.9);
  add(new THREE.BoxGeometry(1.7, 0.24, 0.16), gold, 0, 5.7, -56.9);
  // Columnas a lo largo de la nave.
  const stone = new THREE.MeshStandardMaterial({ color: 0x9a8c76, roughness: 0.9 });
  for (const x of [-7.6, 7.6]) for (const z of [-37.8, -42.3, -46.9, -51.5]) add(new THREE.CylinderGeometry(0.32, 0.38, 9.3, 10), stone, x, 5.35, z);
  // Velas del altar.
  const wax = new THREE.MeshStandardMaterial({ color: 0xe9dfc4, roughness: 0.7 });
  for (let i = 0; i < 9; i++) {
    const x = -3.6 + i * 0.9;
    const h = 0.25 + ((i * 7) % 4) * 0.08;
    add(new THREE.CylinderGeometry(0.05, 0.06, h, 6), wax, x, 1.3 + h / 2, -56.2);
    add(new THREE.SphereGeometry(0.05, 6, 6), gold, x, 1.36 + h, -56.2);
  }
  const altar = new THREE.PointLight(0xffa04a, 16, 20, 1.5);
  altar.position.set(0, 3.4, -53.4);
  g.add(altar);
  return g;
}

/** Separación de cada cable respecto al centro de la línea; entre los dos queda el andén. */
export const CABLE_SIDE = 2.2;

/** Dos cables con sus torres, y una cabina en cada estación. */
function makeCableCar(line: ZiplineDef, group: THREE.Group): THREE.Group[] {
  const steel = new THREE.MeshStandardMaterial({ color: 0x4a5250, roughness: 0.6, metalness: 0.5 });
  const rope = new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: 0.7 });
  const red = new THREE.MeshStandardMaterial({ name: 'pintura', color: 0x9e2420, roughness: 0.6, metalness: 0.25 });
  const cream = new THREE.MeshStandardMaterial({ name: 'pintura', color: 0xb8ab8c, roughness: 0.7 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x26343a, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.32 });
  const HANG = 3.7;
  const add = (to: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    to.add(m);
    return m;
  };
  for (const s of [-1, 1]) {
    const pts = Array.from({ length: 70 }, (_, i) => {
      const p = ridePoint(line, i / 69);
      return new THREE.Vector3(p.x + s * CABLE_SIDE, p.y + HANG, p.z);
    });
    add(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.05, 5, false), rope, 0, 0, 0);
  }
  for (const [z] of line.cabin!.towers) {
    const p = ridePoint(line, (z - line.startZ) / (line.endZ - line.startZ));
    add(group, new THREE.BoxGeometry(CABLE_SIDE * 2 + 0.8, 0.3, 0.4), steel, p.x, p.y + HANG + 0.25, z);
    for (const s of [-1, 1]) add(group, new THREE.CylinderGeometry(0.28, 0.28, 0.14, 12).rotateZ(Math.PI / 2), steel, p.x + s * CABLE_SIDE, p.y + HANG - 0.02, z);
  }
  // La rueda grande donde el cable da la vuelta en cada estación.
  for (const t of [0, 1]) {
    const p = ridePoint(line, t);
    add(group, new THREE.CylinderGeometry(CABLE_SIDE, CABLE_SIDE, 0.18, 24, 1, true), steel, p.x, p.y + HANG, p.z);
    add(group, new THREE.BoxGeometry(CABLE_SIDE * 2, 0.12, 0.24), steel, p.x, p.y + HANG, p.z);
  }
  return [0, 1].map((t) => {
    const c = new THREE.Group();
    add(c, new THREE.BoxGeometry(2.1, 0.14, 3.2), steel, 0, 0.07, 0);
    add(c, new THREE.BoxGeometry(2.2, 0.16, 3.3), red, 0, 2.6, 0);
    for (const x of [-1.02, 1.02]) {
      add(c, new THREE.BoxGeometry(0.06, 0.95, 3.2), red, x, 0.6, 0);
      add(c, new THREE.BoxGeometry(0.07, 0.12, 3.2), cream, x, 1.1, 0);
      add(c, new THREE.BoxGeometry(0.03, 1.4, 3.1), glass, x, 1.85, 0);
    }
    for (const z of [-1.58, 1.58]) {
      add(c, new THREE.BoxGeometry(2.1, 0.95, 0.06), red, 0, 0.6, z);
      add(c, new THREE.BoxGeometry(2, 1.4, 0.03), glass, 0, 1.85, z);
      for (const x of [-1, 1]) add(c, new THREE.BoxGeometry(0.1, 2.5, 0.1), cream, x, 1.3, z);
    }
    add(c, new THREE.BoxGeometry(0.12, 1.05, 0.12), steel, 0, 3.2, 0);
    add(c, new THREE.BoxGeometry(0.2, 0.18, 1), steel, 0, HANG - 0.02, 0);
    const p = ridePoint(line, t);
    c.position.set(p.x + (t ? 1 : -1) * CABLE_SIDE, p.y, p.z);
    group.add(c);
    return c;
  });
}

/** La quebrada: una sola malla que baja por los cauces y cae en cada terraza hasta la poza. */
function brook(d: District): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  c.fillStyle = 'rgba(38,66,66,0.72)';
  c.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) {
    c.fillStyle = `rgba(214,232,228,${0.08 + ((i * 37) % 10) / 34})`;
    const [x, y, long] = [(i * 53) % 128, (i * 91) % 128, 10 + ((i * 29) % 34)];
    // Repetido arriba para que no se note la costura.
    for (const lift of [0, 128]) c.fillRect(x, y - lift, 1 + (i % 3), long);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let run = 0;
  const strip = (x0: number, x1: number, z0: number, y0: number, z1: number, y1: number) => {
    const n = pos.length / 3;
    const long = Math.hypot(z1 - z0, y1 - y0);
    // En la caída el agua va más estirada y blanca.
    const next = run + long * (y0 - y1 > 0.5 ? 0.16 : 0.34);
    pos.push(x0, y0, z0, x1, y0, z0, x0, y1, z1, x1, y1, z1);
    uv.push(0, -run, 2, -run, 0, -next, 2, -next);
    idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    run = next;
  };
  const beds = d.obstacles.filter((o) => o.id.startsWith('cerro_cauce')).sort((a, b) => a.z - b.z);
  beds.forEach((o, i) => {
    const [x0, x1, lip] = [o.x - o.w / 2, o.x + o.w / 2, i === 1 ? -8 : o.z + o.d / 2];
    const below = beds[i + 1]?.h ?? 0;
    strip(x0, x1, i ? beds[i - 1].z + beds[i - 1].d / 2 + (i === 2 ? 5.4 : 0.4) : o.z - o.d / 2, o.h + 0.1, lip + 0.4, o.h + 0.1);
    strip(x0 + 0.3, x1 - 0.3, lip + 0.4, o.h + 0.1, lip + 0.75, below + 0.08);
  });
  // La poza, redonda.
  const mid = pos.length / 3;
  pos.push(-45.5, 0.05, 29.6);
  uv.push(1, -run);
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 4.3 + Math.sin(i * 2.3) * 0.35 * (i % 18 ? 1 : 0);
    pos.push(-45.5 + Math.cos(a) * r, 0.05, 29.6 - Math.sin(a) * r * 0.85);
    uv.push(1 + Math.cos(a) * 2, -run - Math.sin(a) * 1.4);
    if (i) idx.push(mid, mid + i, mid + i + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const water = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, side: THREE.DoubleSide, depthWrite: false }));
  water.name = 'quebrada';
  water.receiveShadow = true;
  water.onBeforeRender = () => { tex.offset.y = (performance.now() / 1900) % 1; };
  return water;
}

/** Lo que se ve del santuario, los puestos y las cruces; los muros son obstáculos del barrio. */
function makeHilltop(d: District): THREE.Group {
  const g = new THREE.Group();
  const tile = new THREE.MeshStandardMaterial({ color: 0x6b2a20, roughness: 0.86 });
  const white = new THREE.MeshStandardMaterial({ color: 0xddd6c8, roughness: 0.85 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.85 });
  const gold = new THREE.MeshBasicMaterial({ color: 0xe8c878 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x12100e, roughness: 0.9 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  const cross = (x: number, y: number, z: number, k: number, mat: THREE.Material) => {
    add(new THREE.BoxGeometry(0.16 * k, 1.6 * k, 0.16 * k), mat, x, y + 0.8 * k, z);
    add(new THREE.BoxGeometry(0.9 * k, 0.16 * k, 0.16 * k), mat, x, y + 1.1 * k, z);
  };
  // Tejado a dos aguas y frontón.
  const gable = new THREE.Shape([new THREE.Vector2(-7.9, 0), new THREE.Vector2(7.9, 0), new THREE.Vector2(0, 4.2)]);
  add(new THREE.ExtrudeGeometry(gable, { depth: 18.6, bevelEnabled: false }), [white, tile] as unknown as THREE.Material, 8, 20.3, -55.3);
  cross(8, 24.4, -36.8, 1.1, gold);
  // Torre del campanario.
  for (const [y, w, h] of [[25, 3.3, 0.25], [26.2, 2.3, 2.2], [27.4, 2.6, 0.22], [28.3, 1.5, 1.7], [29.2, 1.8, 0.18]]) add(new THREE.BoxGeometry(w, h, w), h < 0.3 ? tile : white, -0.9, y, -38.4);
  add(new THREE.ConeGeometry(1.05, 2.2, 4).rotateY(Math.PI / 4), white, -0.9, 30.4, -38.4);
  cross(-0.9, 31.4, -38.4, 0.9, gold);
  for (const [dx, dz, w, dd] of [[0, 1.16, 0.8, 0.04], [1.16, 0, 0.04, 0.8], [-1.16, 0, 0.04, 0.8]]) add(new THREE.BoxGeometry(w, 1.3, dd), dark, -0.9 + dx, 26.2, -38.4 + dz);
  for (const [dx, dz, w, dd] of [[0, 1.51, 1, 0.06], [-1.51, 0, 0.06, 1], [1.51, 0, 0.06, 1]]) add(new THREE.BoxGeometry(w, 2.2, dd), dark, -0.9 + dx, 22.6, -38.4 + dz);
  add(new THREE.BoxGeometry(3.4, 0.24, 3.4), white, -0.9, 20.6, -38.4);
  // Portada: marco de piedra, rosetón y luz de velas adentro.
  const ochre = new THREE.MeshStandardMaterial({ color: 0xb89a68, roughness: 0.85 });
  for (const x of [6, 10]) add(new THREE.BoxGeometry(0.5, 3.9, 0.3), ochre, x, 13.95, -36.6);
  add(new THREE.BoxGeometry(4.5, 0.4, 0.3), ochre, 8, 15.9, -36.6);
  // Encima del pórtico: hilera de ventanas y óculo en el frontón.
  add(new THREE.BoxGeometry(6.6, 1.7, 0.12), ochre, 8, 18.5, -36.66);
  for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(1, 1.35, 0.06), dark, 8 + i * 1.24, 18.5, -36.58);
  add(new THREE.CircleGeometry(0.55, 20), dark, 8, 22, -36.62);
  add(new THREE.TorusGeometry(0.6, 0.1, 6, 24), tile, 8, 22, -36.62);
  add(new THREE.BoxGeometry(7, 4.6, 0.2), wood, 8, 15.2, -54.6);
  cross(8, 14, -54.4, 1.9, gold);
  const wax = new THREE.MeshStandardMaterial({ color: 0xe9dfc4, roughness: 0.7 });
  for (let i = 0; i < 11; i++) {
    const h = 0.2 + ((i * 7) % 4) * 0.07;
    const x = i < 7 ? 6.6 + i * 0.46 : 3 + (i - 7) * 0.3;
    const [y, z] = i < 7 ? [13.5, -53.2] : [12.5, -53.8];
    add(new THREE.CylinderGeometry(0.05, 0.06, h, 6), wax, x, y + h / 2, z);
    add(new THREE.SphereGeometry(0.05, 6, 6), gold, x, y + h + 0.05, z);
  }
  const altar = new THREE.PointLight(0xffa04a, 14, 18, 1.5);
  altar.position.set(8, 15, -51.6);
  g.add(altar);
  // Toldos de los puestos de comida.
  const poles = new THREE.MeshStandardMaterial({ color: 0x39433f, roughness: 0.7 });
  const cloths = [0x7c2f28, 0xb08430, 0x3f5c47, 0x8a7a62].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide }));
  d.obstacles.filter((o) => o.id.startsWith('puesto_')).forEach((o, i) => {
    const y = o.y ?? 0;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 6), poles, o.x + sx * (o.w / 2), y + 1.25, o.z + sz * (o.d / 2));
    const cloth = add(new THREE.BoxGeometry(o.w + 0.9, 0.06, o.d + 0.9), cloths[i % cloths.length], o.x, y + 2.52, o.z);
    if (o.w > o.d) cloth.rotation.x = 0.1 + (i % 3) * 0.05;
    else cloth.rotation.z = -0.12;
  });
  // Carrilera: dos rieles y sus durmientes, que siguen la pendiente y el descanso.
  const slope: Array<[number, number]> = [[34, 0.06], [22, 0.06], [8, 6.06], [0, 6.06], [-14, 12.06], [-26, 12.06]];
  for (let i = 1; i < slope.length; i++) {
    const [[z0, y0], [z1, y1]] = [slope[i - 1], slope[i]];
    const long = Math.hypot(z1 - z0, y1 - y0);
    const tilt = Math.atan2(y1 - y0, z0 - z1);
    for (const x of [47.1, 48.7]) add(new THREE.BoxGeometry(0.09, 0.14, long).rotateX(tilt), poles, x, (y0 + y1) / 2 + 0.16, (z0 + z1) / 2);
    for (let s = 0.5; s < long; s += 0.9) add(new THREE.BoxGeometry(2.3, 0.1, 0.24), wood, 47.9, y0 + ((y1 - y0) * s) / long + 0.06, z0 + ((z1 - z0) * s) / long);
  }
  // Lo que se quedó sobre los mesones del mercado: ruanas dobladas, sombreros y ollas de barro.
  const goods = [0xa23b2c, 0xd8c39a, 0x2f5d50, 0xc98a2b, 0x5b3a6e].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
  d.obstacles.filter((o) => o.id.startsWith('mesa_art')).forEach((o, k) => {
    const y = (o.y ?? 0) + o.h;
    for (let i = 0; i < 5; i++) {
      const [x, z, mat] = [o.x - 1.3 + i * 0.65, o.z + ((i * 7 + k) % 3) * 0.22 - 0.2, goods[(i + k) % 5]];
      if ((i + k) % 3 === 0) add(new THREE.CylinderGeometry(0.16, 0.11, 0.3, 9), goods[0], x, y + 0.15, z);
      else if ((i + k) % 3 === 1) { add(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 12), goods[1], x, y + 0.02, z); add(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 10), goods[1], x, y + 0.1, z); }
      else for (let n = 0; n < 3; n++) add(new THREE.BoxGeometry(0.46, 0.08, 0.36), goods[(i + k + n) % 5], x, y + 0.04 + n * 0.08, z);
    }
  });
  g.add(brook(d));
  for (const o of d.obstacles) if (o.id.startsWith('mon_cruz_')) cross(o.x, (o.y ?? 0) + o.h, o.z, 1.7, wood);
  return g;
}

export function buildBogotaWorld(textures: ProceduralTexturePack, district: District): BuiltWorld {
  const group = new THREE.Group();
  // Lo propio del centro (refugio, Monserrate, parque inundado): en otro barrio existe pero no se dibuja.
  const home = new THREE.Group();
  if (district.id === 'centro') group.add(home);
  const wallColliders: THREE.Mesh[] = [];
  const sporeGroups: THREE.Group[] = [];
  const foliageSwayers: THREE.Mesh[] = [];
  const doorVisuals: DoorRuntimeVisual[] = [];
  const electricVisuals: ElectricVisual[] = [];
  const tunnelLights: THREE.PointLight[] = [];
  const legacy: THREE.Object3D[] = [];
  const cars: THREE.Object3D[] = [];
  const busMat = new THREE.MeshStandardMaterial({ name: 'pintura', color: 0x9e2420, roughness: 0.62, metalness: 0.28 });

  // 1. Main ground extended far beyond playable radius
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.06,
    roughness: 0.92,
    metalness: 0.02,
  });
  if (district.look.ground) groundMat.color.set(district.look.ground);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(165, 56), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Refugio cobblestone courtyard pad
  const patioMat = new THREE.MeshStandardMaterial({
    color: 0x77705f,
    map: textures.cobbleMap,
    roughness: 0.88,
  });
  const patio = new THREE.Mesh(new THREE.PlaneGeometry(22.4, 19.6), patioMat);
  patio.rotation.x = -Math.PI / 2;
  patio.position.set(0, 0.025, 22);
  patio.receiveShadow = true;
  home.add(patio);
  legacy.push(patio);

  // Faded yellow Colombian road lane markings along Avenida Séptima
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x8a7238,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  for (const [x, z] of district.look.laneDashes) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 3.0), stripeMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.032, z);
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
  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x4d4237, roughness: 0.95 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.82 });
  const doorWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4426, map: textures.woodMap, roughness: 0.78 });

  // 2. Interior Floors, Roofs, Tunnel Arch & Emergency Lighting
  for (const inf of district.interiors) {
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
        inf.isTunnel ? new THREE.MeshStandardMaterial({ color: 0x333734, roughness: 0.94 }) : [roofTileMat, roofTileMat, roofTileMat, ceilingMat, roofTileMat, roofTileMat]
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
      bulb.position.set(inf.x, (inf.ceilingY ?? inf.y + 3) - 0.45, inf.z);
      const bl = new THREE.PointLight(0xffbb5e, 6.5, 12, 1.4);
      bl.position.set(inf.x, (inf.ceilingY ?? inf.y + 3) - 0.85, inf.z);
      group.add(bulb, bl);
    }
  }

  // Interior shelves/props for Farmacia La Candelaria & Taller El Dorado
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0x5c4b37, roughness: 0.85 });
  const shelfF = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.1, 2.4), shelfMat);
  shelfF.position.set(-23.2, 1.05, 5.6);
  const shelfT = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.1, 2.4), trimMat);
  shelfT.position.set(22.2, 1.05, -0.8);
  home.add(shelfF, shelfT);

  // 3. Build all world obstacles
  let before = group.children.length;
  let wasCity = false;
  const mark = () => { if (wasCity) legacy.push(...group.children.slice(before)); before = group.children.length; };
  for (const ob of district.obstacles) {
    mark();
    wasCity = CITY_KINDS.has(ob.kind);
    const baseY = ob.y ?? 0;
    if (ob.id.startsWith('bus_')) {
      wasCity = false;
      const part = new THREE.Mesh(new THREE.BoxGeometry(ob.w, ob.h, ob.d), busMat);
      part.position.set(ob.x, baseY + ob.h / 2, ob.z);
      part.castShadow = part.receiveShadow = true;
      group.add(part);
      cars.push(part);
      continue;
    }
    if (ob.kind === 'taxi') {
      const isRotated = ob.w > ob.d;
      const taxi = makeBogotaTaxi(isRotated ? ob.d : ob.w, isRotated ? ob.w : ob.d, ob.h);
      taxi.position.set(ob.x, baseY, ob.z);
      if (isRotated) taxi.rotation.y = Math.PI / 2;
      group.add(taxi);
      cars.push(taxi);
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
    if (ob.kind === 'wardrobe') {
      // Armario abierto hacia el patio, con ropa colgada.
      const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.position.set(ob.x + x, baseY + y, ob.z + z);
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
      };
      box(0.06, ob.h, ob.d, -ob.w / 2 + 0.03, ob.h / 2, 0, woodMat);
      box(ob.w, 0.08, ob.d, 0, ob.h - 0.04, 0, woodMat);
      box(ob.w, 0.3, ob.d, 0, 0.15, 0, woodMat);
      for (const s of [-1, 1]) {
        box(ob.w, ob.h, 0.06, 0, ob.h / 2, s * (ob.d / 2 - 0.03), woodMat);
        box(0.05, ob.h - 0.1, 0.62, ob.w / 2 + 0.28, ob.h / 2, s * (ob.d / 2 + 0.24), trimMat);
      }
      [0x4b5c49, 0x7c2f28, 0x8a7a62, 0x2f3a48, 0xb08430, 0x6d6f6c].forEach((c, i) => {
        const cloth = new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 });
        box(0.46, 0.95 - (i % 3) * 0.12, 0.11, 0, 1.42 + (i % 3) * 0.06, -0.6 + i * 0.24, cloth);
      });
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
      const lx = ob.w > 2 ? 0.8 : 0.3;
      lantern.position.set(lx, ob.h + 0.21, 0);
      const lLight = new THREE.PointLight(0xffaa44, 5, 10);
      lLight.position.set(lx, ob.h + 0.5, 0);
      wb.add(lantern, lLight);
      // Herramientas: morsa, caja y planos, a lo largo de la mesa.
      const long = ob.w > ob.d;
      const tool = (w: number, h: number, d: number, along: number, across: number, up: number, mat: THREE.Material) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(long ? w : d, h, long ? d : w), mat);
        m.position.set(long ? along : across, ob.h + 0.07 + up + h / 2, long ? across : along);
        m.castShadow = true;
        wb.add(m);
      };
      const red = new THREE.MeshStandardMaterial({ color: 0x8c2f22, roughness: 0.55, metalness: 0.3 });
      const paper = new THREE.MeshStandardMaterial({ color: 0x9fb4bf, roughness: 1 });
      tool(0.52, 0.24, 0.26, -0.82, 0.12, 0, red);
      tool(0.34, 0.05, 0.05, -0.82, 0.12, 0.24, trimMat);
      tool(0.2, 0.16, 0.2, 0.15, -0.3, 0, trimMat);
      tool(0.1, 0.12, 0.3, 0.15, -0.36, 0.16, trimMat);
      tool(0.62, 0.012, 0.42, -0.25, -0.12, 0, paper);
      tool(0.34, 0.04, 0.04, -0.2, -0.1, 0.012, trimMat);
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

  mark();

  // 4. Interactive Hinged Doors (Farmacia & Taller)
  for (const def of district.doors) {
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
  home.add(summitGroup);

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
      home.add(post, glow);
    }
  }

  // 6. Downed Live Electrical Cable Hazards (wet puddles + arcing blue sparks!)
  for (const eh of district.electric) {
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
  const plankMat = new THREE.MeshStandardMaterial({ color: 0x7a5535, map: textures.woodMap, roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x4a4a46, metalness: 0.6, roughness: 0.55 });
  const gateLeaves = [1, -1].map((side) => {
    const leaf = new THREE.Group();
    leaf.position.set(-3.14 * side, 0, 0);
    for (let i = 0; i < 6; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.72 + (i % 3) * 0.06, 0.1), plankMat);
      plank.position.set((0.27 + i * 0.52) * side, 1.42, 0);
      leaf.add(plank);
    }
    for (const y of [0.45, 1.45, 2.4]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.14, 0.2), ironMat);
      bar.position.set(1.56 * side, y, 0);
      leaf.add(bar);
    }
    const brace = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, 0.17), ironMat);
    brace.position.set(1.56 * side, 1.42, 0);
    brace.rotation.z = 0.56 * side;
    leaf.add(brace);
    if (side === 1) {
      // Mirilla por donde dispara Mateo.
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.24), ironMat);
      slot.position.set(1.14, 1.24, 0);
      const hole = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.26), new THREE.MeshBasicMaterial({ color: 0x0a0a0a }));
      hole.position.copy(slot.position);
      leaf.add(slot, hole);
    }
    leaf.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    gateMesh.add(leaf);
    return leaf;
  });
  // La del callejón: una hoja angosta en el muro del oriente, montada de lado.
  const side = GATES[1];
  const alley = new THREE.Group();
  alley.position.set(side.x - SHELTER_GATE.x, 0, side.z - SHELTER_GATE.z);
  alley.rotation.y = -Math.PI / 2;
  const door = new THREE.Group();
  door.position.x = -side.half + 0.06;
  const wide = side.half * 2 - 0.12;
  for (let i = 0; i < 4; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(wide / 4 - 0.02, 2.5 + (i % 2) * 0.05, 0.1), plankMat);
    plank.position.set((wide / 4) * (i + 0.5), 1.3, 0);
    door.add(plank);
  }
  for (const y of [0.4, 1.3, 2.2]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.14, 0.2), ironMat);
    bar.position.set(wide / 2, y, 0);
    door.add(bar);
  }
  const posts = [-1, 1].map((s) => new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.7, 0.3), trimMat).translateX(s * (side.half - 0.02)).translateY(1.35));
  door.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  alley.add(door, ...posts);
  gateMesh.add(alley);
  gateLeaves.push(door);
  home.add(gateMesh);

  // 8. Shelter Floodlight Tower
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 7.2, 8), trimMat);
  pole.position.set(5.4, 3.6, 13.8);
  const lampHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.45, 0.4),
    new THREE.MeshStandardMaterial({ color: 0xffe09c, emissive: 0xffb84a, emissiveIntensity: 3.4 })
  );
  lampHead.position.set(5.4, 7.2, 13.5);
  lampHead.rotation.x = 0.45;
  const floodlight = new THREE.PointLight(0xffcb78, 18, 34, 1.4);
  floodlight.position.set(5.4, 6.8, 12.2);
  const floodlightBeam = new THREE.Mesh(
    new THREE.ConeGeometry(7.2, 11.5, 16, 1, true),
    beamMaterial(0xffd07a, 0.3)
  );
  floodlightBeam.position.set(5.4, 3.5, 9.5);
  floodlightBeam.rotation.x = -0.35;
  home.add(pole, lampHead, floodlight, floodlightBeam);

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
  home.add(turretGroup);

  // 10. Streetlamps along Avenida Séptima
  const lampPostGeo = new THREE.CylinderGeometry(0.09, 0.13, 6.2, 7);
  const lampPositions = district.look.lamps;
  const bulbMat = new THREE.MeshStandardMaterial({ name: 'bombillo', color: 0xffd28c, emissive: 0xffa640, emissiveIntensity: 3.2 });
  for (const [lx, lz] of lampPositions) {
    const ly = groundAt(district, lx, lz);
    const post = new THREE.Mesh(lampPostGeo, trimMat);
    post.position.set(lx, ly + 3.1, lz);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.1), trimMat);
    arm.position.set(lx + (lx < 0 ? 0.6 : -0.6), ly + 6.1, lz);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.22), bulbMat);
    bulb.position.set(lx + (lx < 0 ? 1.15 : -1.15), ly + 6.02, lz);
    group.add(post, arm, bulb);
  }
  const lampGlow = buildLampGlow(lampPositions.map(([lx, lz]) => [lx + (lx < 0 ? 1.15 : -1.15), groundAt(district, lx, lz) + 6.02, lz]));
  group.add(lampGlow.group);

  // 11. Toxic Spore Hazard Zones
  const fungalRockMat = new THREE.MeshStandardMaterial({ color: 0x4b5c34, emissive: 0x263814, emissiveIntensity: 0.45, roughness: 0.9 });
  for (const tz of district.toxic) {
    const sg = new THREE.Group();
    sg.position.set(tz.x, groundAt(district, tz.x, tz.z), tz.z);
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
  for (const [tx, tz, sc] of district.look.trees) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * sc, 0.36 * sc, 3.6 * sc, 7), trunkMat);
    const ty = groundAt(district, tx, tz);
    trunk.position.set(tx, ty + 1.8 * sc, tz);
    trunk.castShadow = true;
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9 * sc, 1), leafMat);
    crown.position.set(tx, ty + 4.1 * sc, tz);
    crown.scale.set(1.2, 0.85, 1.1);
    crown.castShadow = true;
    foliageSwayers.push(crown);
    legacy.push(trunk, crown);
    group.add(trunk, crown);
  }

  // 13. Distant Cerros Orientales & Torre Colpatria skyline behind the real walkable Monserrate
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x2e3932, roughness: 0.96 });
  for (const [hx, hz, hr, hh] of district.look.peaks) {
    // Los cerros del sur son lomas redondas; los orientales, picos.
    const peak = new THREE.Mesh(district.look.hill ? new THREE.SphereGeometry(hr, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, (hh * 0.8) / hr, 1) : new THREE.ConeGeometry(hr, hh, 7), hillMat);
    peak.position.set(hx, district.look.hill ? 0 : hh * 0.4, hz);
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
  home.add(skyscraper, spireTop);

  // Subtle Workbench ring indicator
  const wbRing = new THREE.Mesh(
    new THREE.RingGeometry(1.85, 2.02, 24),
    new THREE.MeshBasicMaterial({ color: 0xe0a63b, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false })
  );
  wbRing.rotation.x = -Math.PI / 2;
  wbRing.position.set(WORKBENCH_POS.x, 0.04, WORKBENCH_POS.z);
  home.add(wbRing);

  // 14. Parque Santander Inundado (reflective shallow water + low cyan-green mist + park lamp)
  const water = FLOODED_PARK_BOUNDS;
  const parkW = water.maxX - water.minX;
  const parkD = water.maxZ - water.minZ;
  const parkCx = (water.minX + water.maxX) * 0.5;
  const parkCz = (water.minZ + water.maxZ) * 0.5;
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
  home.add(waterMesh);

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
  home.add(mistGroup);

  const parkPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 4.2, 7), trimMat);
  parkPost.position.set(parkCx - 4.2, 2.1, parkCz - 3.5);
  const parkLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xb7ebe0 })
  );
  parkLamp.position.set(parkCx - 4.2, 4.25, parkCz - 3.5);
  const parkLight = new THREE.PointLight(0x88ded0, 7.5, 16, 1.4);
  parkLight.position.set(parkCx - 4.2, 3.9, parkCz - 3.5);
  home.add(parkPost, parkLamp, parkLight);

  // 15. Rooftop wooden bridge handrails + Zipline cable & yellow anchor towers
  const railMat = new THREE.MeshStandardMaterial({ color: 0x6b4b2f, map: textures.woodMap, roughness: 0.85 });
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 5.2), railMat);
    rail.position.set(10.6 + side * 1.12, 3.55, -14.7);
    home.add(rail);
    for (const pz of [-12.3, -14.7, -17.1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.9, 0.09), railMat);
      post.position.set(10.6 + side * 1.12, 3.15, pz);
      home.add(post);
    }
  }

  const trolleys: Record<string, THREE.Group> = {};
  for (const zDef of district.ziplines) {
    if (zDef.cabin) continue;
    const startVec = new THREE.Vector3(zDef.startX, zDef.startY + ZIP_CABLE.start, zDef.startZ);
    const endVec = new THREE.Vector3(zDef.endX, zDef.endY + ZIP_CABLE.end, zDef.endZ);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xd99f38, roughness: 0.55, metalness: 0.35 });
    const startPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, ZIP_CABLE.start + 0.15, 8), poleMat);
    startPole.position.set(zDef.startX, zDef.startY + ZIP_CABLE.start / 2 + 0.07, zDef.startZ);
    const endPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, ZIP_CABLE.end + 0.15, 8), poleMat);
    endPole.position.set(zDef.endX, zDef.endY + ZIP_CABLE.end / 2 + 0.07, zDef.endZ);
    const cableCurve = new THREE.LineCurve3(startVec, endVec);
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(cableCurve, 12, 0.016, 5, false),
      new THREE.MeshBasicMaterial({ color: 0xe6e0d4 })
    );
    const zipRing = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.92, 18),
      new THREE.MeshBasicMaterial({ color: 0xf0c05e, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
    );
    zipRing.rotation.x = -Math.PI / 2;
    zipRing.position.set(zDef.startX, zDef.startY + 0.05, zDef.startZ);
    // Carrito con la barra de la que uno se cuelga; su origen es el centro de la barra.
    const trolley = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0x3c4244, roughness: 0.45, metalness: 0.75 });
    const tape = new THREE.MeshStandardMaterial({ color: 0x8c2b22, roughness: 0.85 });
    const part = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      trolley.add(m);
    };
    part(new THREE.CylinderGeometry(BAR_RADIUS, BAR_RADIUS, 0.5, 10).rotateZ(Math.PI / 2), steel, 0, 0, 0);
    for (const s of [-1, 1]) {
      part(new THREE.CylinderGeometry(BAR_RADIUS + 0.002, BAR_RADIUS + 0.002, 0.13, 10).rotateZ(Math.PI / 2), tape, s * 0.15, 0, 0);
      part(new THREE.BoxGeometry(0.012, ZIP_CABLE.bar + 0.09, 0.07), steel, s * 0.032, (ZIP_CABLE.bar + 0.05) / 2, 0);
      part(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 12).rotateZ(Math.PI / 2), steel, 0, ZIP_CABLE.bar + 0.05, s * 0.055);
    }
    part(new THREE.BoxGeometry(0.05, 0.05, 0.17), steel, 0, ZIP_CABLE.bar + 0.05, 0);
    trolley.rotation.y = Math.atan2(zDef.endX - zDef.startX, zDef.endZ - zDef.startZ);
    trolleys[zDef.id] = trolley;
    group.add(startPole, endPole, cable, zipRing, trolley);
  }

  for (const s of district.look.signs) group.add(makeSign(s.text, s.w, s.color, s.x, s.y, s.z, s.yaw));
  for (const p of district.passages) group.add(makePassage(p));
  if (district.id === 'chapinero') group.add(makeBasilica());
  const cabins = Object.fromEntries(district.ziplines.filter((z) => z.cabin && z.endY > z.startY).map((z) => [z.cabin!.rope, makeCableCar(z, group)]));
  if (district.id === 'bolivar') group.add(makeBarrio(district));
  if (district.id === 'monserrate') group.add(makeHilltop(district));

  const dispose = () => {
    lampGlow.dispose();
    // En el centro `home` cuelga de `group`; soltar algo dos veces no hace daño.
    for (const root of [group, home]) root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        for (const mm of [m.material].flat() as THREE.MeshStandardMaterial[]) {
          if (mm?.name === 'letrero') mm.map?.dispose();
          mm?.dispose();
        }
      }
    });
  };

  return {
    group,
    wallColliders,
    groundMat,
    gateMesh,
    gateLeaves,
    turretGroup,
    turretHead,
    floodlight,
    floodlightBeam,
    sporeGroups,
    foliageSwayers,
    doorVisuals,
    electricVisuals,
    tunnelLights,
    lampGlow,
    cabins,
    trolleys,
    legacy,
    cars,
    dispose,
  };
}
