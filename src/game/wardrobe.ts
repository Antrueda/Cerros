import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clip, shell, solid, type BodyMetrics, type Soup } from './bodyGeometry';
import type { Outfit } from './types';

type Field = (p: THREE.Vector3) => number;

export interface Garment {
  geometry: THREE.BufferGeometry;
  color: string;
  kind: 'tela' | 'mezclilla' | 'cuero';
  /** Zona que tapa la prenda: la piel de debajo no se dibuja. */
  covers: Field;
}

const fold = (p: THREE.Vector3, f: number) => Math.sin(p.y * f + Math.sin(p.x * 31) * 1.7 + p.z * 23);

/** Corta en el cuello: una esfera alrededor de su base, más todo lo que queda por encima. */
const neckline = (m: BodyMetrics, r: number, lift = 0): Field => (p) =>
  Math.min(Math.hypot(p.x - m.neck[0], p.y - m.neck[1] - lift, p.z - m.neck[2] - 0.01) - m.neckR * r, m.neck[1] + 0.03 + lift - p.y);

/** Contorno del torso por alturas: la tela cae recta entre los puntos salientes en vez de marcar el cuerpo. */
function torsoHull(body: Soup, m: BodyMetrics) {
  const step = 0.02;
  const base = m.crotch - 0.02;
  const rows = Array.from({ length: Math.ceil((m.neck[1] - base) / step) + 1 }, () => ({ x: 0, front: -1, back: 1 }));
  for (const p of body.pos) {
    const i = Math.round((p.y - base) / step);
    if (!rows[i] || Math.abs(p.x) > m.shoulderX - 0.01) continue;
    rows[i].x = Math.max(rows[i].x, Math.abs(p.x));
    rows[i].front = Math.max(rows[i].front, p.z);
    rows[i].back = Math.min(rows[i].back, p.z);
  }
  // La tela no se recoge en la cintura: promedia con las filas vecinas más anchas.
  const wide = rows.map((_, i) => {
    const near = rows.slice(Math.max(0, i - 5), i + 6).filter((r) => r.x > 0);
    const pick = (k: 'x' | 'front' | 'back', f: typeof Math.max, most = 0.35) => f(...near.map((r) => r[k])) * most + (near.reduce((a, r) => a + r[k], 0) / near.length) * (1 - most);
    // Por detrás y bajo la cintura cuelga del punto más salido.
    return { x: pick('x', Math.max), front: pick('front', Math.max), back: pick('back', Math.min, base + i * step < m.waist + 0.04 ? 0.95 : 0.35) };
  });
  return (p: THREE.Vector3, rest: THREE.Vector3, gap: number, amount: number) => {
    const r = wide[Math.round((rest.y - base) / step)];
    if (!r || !(r.x > 0)) return;
    const mix = amount * (1 - THREE.MathUtils.smoothstep(Math.abs(rest.x), m.shoulderX * 0.85, m.shoulderX * 1.1)) * (1 - THREE.MathUtils.smoothstep(rest.y, m.neck[1] - 0.2, m.neck[1] - 0.08));
    if (mix <= 0) return;
    const cz = (r.front + r.back) / 2;
    const a = Math.atan2(p.z - cz, p.x);
    const rx = r.x + gap;
    const rz = (r.front - r.back) / 2 + gap;
    const c = Math.abs(Math.cos(a) / rx) ** 2.3 + Math.abs(Math.sin(a) / rz) ** 2.3;
    const rad = c ** (-1 / 2.3);
    const now = Math.hypot(p.x, p.z - cz);
    const to = now + Math.max(0, rad - now) * mix;
    p.x = Math.cos(a) * to;
    p.z = cz + Math.sin(a) * to;
  };
}

/** `pack`: lleva morral, así que también las correas. */
export function buildOutfit(body: Soup, m: BodyMetrics, o: Outfit, bones: string[], pack = false): Garment[] {
  const out: Garment[] = [];
  const drape = torsoHull(body, m);
  const add = (field: Field, color: string, kind: Garment['kind'], opt: Parameters<typeof shell>[1], loose = false) => {
    const zone = clip(body, field);
    if (loose) zone.skin = zone.skin.map((w, i) => hang(w, THREE.MathUtils.lerp(0.95, 0.8, THREE.MathUtils.smoothstep(zone.pos[i].z, m.headZ - 0.07, m.headZ))));
    out.push({ geometry: shell(zone, opt), color, kind, covers: field });
  };
  // El faldón cuelga de la cadera: si siguiera a cada muslo se metería entre las piernas.
  const pelvis = bones.indexOf('pelvis');
  const hang = (w: Soup['skin'][number], share: number): Soup['skin'][number] => {
    let moved = 0;
    const rest = w.flatMap(([j, v]): Soup['skin'][number] => {
      if (j === pelvis) { moved += v; return []; }
      if (!bones[j].startsWith('thigh')) return [[j, v]];
      moved += v * share;
      return [[j, v * (1 - share)]];
    });
    return moved > 0 ? [[pelvis, moved], ...rest] : w;
  };

  /** Cuánto cae recta la tela: en el faldón, del todo. */
  const fall = (rest: THREE.Vector3, torso: number) => THREE.MathUtils.lerp(1, torso, THREE.MathUtils.smoothstep(rest.y, m.waist - 0.06, m.waist + 0.1));

  /** La espalda del faldón, lisa. */
  const iron = (rest: THREE.Vector3) => (1 - THREE.MathUtils.smoothstep(rest.y, m.waist - 0.02, m.waist + 0.06)) * THREE.MathUtils.smoothstep(-rest.z, -m.neck[2] - 0.02, -m.neck[2] + 0.03);
  /** Dobladillo parejo. */
  const hem = (p: THREE.Vector3, rest: THREE.Vector3, low: number) => { if (rest.y < low + 0.005) p.y = low; };
  const shirt = m.waist - (o.outer === 'chaqueta' ? 0.065 : 0.09);

  // Camisa
  // Bajo la chaqueta la manga sobra y se asomaría al levantar el brazo.
  const sleeve = o.outer === 'chaqueta' ? m.shoulderX - 0.02 : o.top === 'camiseta' ? THREE.MathUtils.lerp(m.shoulderX, m.elbowX, 0.62) : m.wristX - 0.03;
  const collar = neckline(m, 0.92);
  add(
    (p) => Math.min(p.y - shirt, sleeve - Math.abs(p.x), collar(p)),
    o.topColor, 'tela',
    {
      smooth: 5,
      offset: (p) => {
        const arm = THREE.MathUtils.smoothstep(Math.abs(p.x), m.shoulderX, m.elbowX);
        const waist = 1 - THREE.MathUtils.smoothstep(p.y, m.waist - 0.09, m.waist + 0.12);
        return 0.008 + arm * (o.top === 'camiseta' ? 0.012 : 0.004) + waist * 0.014 + fold(p, 52) * 0.0016;
      },
      shape: (p, rest) => {
        drape(p, rest, 0.01 + 0.02 * (1 - THREE.MathUtils.smoothstep(rest.y, m.waist - 0.05, m.waist + 0.08)), fall(rest, 0.6));
        hem(p, rest, shirt);
      },
      iron,
    },
    true,
  );

  // Pantalón
  const cuff = o.legs === 'bermuda' ? m.knee + 0.04 : o.shoes === 'botas' ? 0.13 : 0.075;
  add(
    (p) => Math.min(m.waist - 0.05 - p.y, p.y - cuff),
    o.legsColor, 'mezclilla',
    {
      smooth: 6,
      offset: (p) => {
        const shin = 1 - THREE.MathUtils.smoothstep(p.y, cuff, m.knee + 0.1);
        const knee = Math.max(0, 1 - Math.abs(p.y - m.knee) / 0.1);
        return 0.0055 + (1 - THREE.MathUtils.smoothstep(p.y, m.crotch - 0.05, m.waist - 0.05)) * 0.004 + shin * 0.012 + (o.legs === 'bermuda' ? 0.008 : 0) + (0.0012 + knee * 0.0022 + shin * 0.002) * fold(p, 68);
      },
    },
  );

  // Calzado: horma propia para que no se marquen los dedos.
  const ankle = o.shoes === 'botas' ? 0.2 : 0.075;
  out.push({ geometry: buildShoes(body, m, o.shoes), color: o.shoesColor, kind: 'cuero', covers: (p) => ankle - p.y });

  // Abrigo abierto al frente
  if (o.outer !== 'ninguna') {
    const long = o.outer === 'chaqueta';
    const tail = m.waist - (long ? 0.09 : 0.03);
    const arm = long ? m.wristX - 0.015 : m.shoulderX + 0.012;
    const neck = neckline(m, long ? 0.82 : 1.05, long ? 0.012 : 0);
    const open: Field = (p) => (p.z > m.neck[2] + 0.06 ? Math.abs(p.x) - 0.022 - Math.max(0, p.y - m.waist) * 0.075 : 1);
    add(
      (p) => Math.min(p.y - tail, arm - Math.abs(p.x), neck(p), open(p)),
      o.outerColor, long ? 'tela' : 'cuero',
      {
        smooth: 7,
        offset: (p) => {
          const elbow = Math.max(0, 1 - Math.abs(Math.abs(p.x) - m.elbowX) / 0.09);
          const waist = 1 - THREE.MathUtils.smoothstep(p.y, m.waist - 0.13, m.waist + 0.1);
          const col = Math.max(0, 1 - (Math.hypot(p.x, p.y - m.neck[1], p.z - m.neck[2]) - m.neckR * 0.8) / 0.045);
          const fx = Math.abs(p.x) > m.shoulderX ? Math.sin(p.x * 75 + p.z * 30) : fold(p, 40);
          return 0.021 + waist * 0.012 + col * 0.012 + elbow * 0.004 + fx * (0.0018 + elbow * 0.003);
        },
        shape: (p, rest) => {
          drape(p, rest, 0.022 + 0.018 * (1 - THREE.MathUtils.smoothstep(rest.y, m.waist - 0.05, m.waist + 0.08)), fall(rest, 0.65));
          hem(p, rest, tail);
        },
        iron,
        ironGap: 0.03,
      },
      true,
    );
    // Solo tapa piel que ya cubre la camisa; la abertura no debe borrar nada.
    out[out.length - 1].covers = (p) => (long ? Math.min(arm - Math.abs(p.x), Math.abs(p.x) - sleeve + 0.02) : -1);
  }
  if (pack) {
    // Correas: bajan del hombro y se van bajo el brazo.
    const mid = (m.waist + m.neck[1]) / 2;
    const gap = o.outer === 'ninguna' ? 0.019 : 0.036;
    add(
      (p) => {
        const at = m.shoulderX * 0.66;
        const x = Math.abs(p.x);
        const over = Math.min(0.019 - Math.abs(x - at), p.y - mid - 0.06, m.neck[1] + 0.04 - p.y);
        return Math.max(over, Math.min(0.018 - Math.abs(p.y - mid - 0.07 + (x - at) * 1.3), x - at + 0.019, m.shoulderX + 0.03 - x));
      },
      '#3a2f24', 'cuero',
      { subdivide: 2, smooth: 4, offset: () => gap, shape: (p, rest) => drape(p, rest, gap, 0.62) },
    );
    out[out.length - 1].covers = () => -1;
  }
  return out;
}

/** Horma del zapato: secciones del talón a la punta que siguen el ancho real del pie. */
function buildShoes(body: Soup, m: BodyMetrics, kind: Outfit['shoes']): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const RING = 20;
  for (const side of [1, -1]) {
    const foot = body.pos.map((_, i) => i).filter((i) => body.pos[i].y < 0.085 && body.pos[i].x * side > 0);
    let heel = Infinity;
    let toe = -Infinity;
    for (const i of foot) { heel = Math.min(heel, body.pos[i].z); toe = Math.max(toe, body.pos[i].z); }
    heel -= 0.012;
    toe += 0.018;
    const len = toe - heel;
    const top = kind === 'botas' ? 0.105 : 0.088;
    const pos: THREE.Vector3[] = [];
    const skin: Soup['skin'] = [];
    const tris: number[] = [];
    const ROWS = 18;
    // Los huesos se toman del pie: talón rígido y punta que dobla con los dedos.
    const boneAt = (z: number) => {
      let best = foot[0];
      let d = Infinity;
      for (const i of foot) {
        const dd = Math.abs(body.pos[i].z - z) + body.pos[i].y * 0.3;
        if (dd < d) { d = dd; best = i; }
      }
      return body.skin[best].filter(([, w]) => w > 0.02);
    };
    const slice = (z: number) => {
      let lo = Infinity;
      let hi = -Infinity;
      for (const i of foot) if (Math.abs(body.pos[i].z - z) < 0.02) { lo = Math.min(lo, body.pos[i].x); hi = Math.max(hi, body.pos[i].x); }
      return hi > lo ? [(lo + hi) / 2, (hi - lo) / 2] : null;
    };
    const cuts = Array.from({ length: ROWS }, (_, r) => slice(THREE.MathUtils.clamp(heel + (len * r) / (ROWS - 1), heel + 0.026, toe - 0.034))!);
    for (let r = 0; r < ROWS; r++) {
      const t = r / (ROWS - 1);
      const z = heel + len * (t < 0.5 ? 2 * t * t * 0.5 + t * 0.5 : t);
      const near = [cuts[Math.max(0, r - 1)], cuts[r], cuts[Math.min(ROWS - 1, r + 1)]];
      const cx = near.reduce((a, c) => a + c[0], 0) / 3;
      // Punta y talón redondeados.
      const round = Math.sqrt(Math.max(0.0, 1 - Math.max(0, (t - 0.78) / 0.22) ** 2.4)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (0.16 - t) / 0.16) ** 2.4));
      const w = (near.reduce((a, c) => a + c[1], 0) / 3 + 0.009) * Math.max(0.03, round);
      const h = THREE.MathUtils.lerp(top, 0.05, THREE.MathUtils.smoothstep(t, 0.38, 0.8)) * Math.max(0.45, round);
      const bones = boneAt(z);
      for (let k = 0; k < RING; k++) {
        const a = (k / RING) * Math.PI * 2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const x = Math.sign(c) * Math.abs(c) ** 0.62 * w;
        const up = s > 0 ? Math.abs(s) ** 0.8 * h : -0.018;
        // La suela sobresale un poco.
        pos.push(new THREE.Vector3(cx + x * (s <= 0.05 ? 1.07 : 1 - Math.max(0, s) * 0.18), up, z));
        skin.push(bones);
      }
    }
    const mid = pos.length;
    for (const r of [0, ROWS - 1]) {
      const c = new THREE.Vector3();
      for (let k = 0; k < RING; k++) c.add(pos[r * RING + k]);
      pos.push(c.divideScalar(RING));
      skin.push(skin[r * RING]);
    }
    for (let r = 0; r < ROWS - 1; r++) for (let k = 0; k < RING; k++) {
      const a = r * RING + k;
      const b = r * RING + ((k + 1) % RING);
      tris.push(a, a + RING, b, b, a + RING, b + RING);
    }
    for (let k = 0; k < RING; k++) {
      tris.push(mid, k, (k + 1) % RING);
      tris.push(mid + 1, (ROWS - 1) * RING + ((k + 1) % RING), (ROWS - 1) * RING + k);
    }
    // Triángulos hacia afuera: el anillo gira de +X a +Y avanzando en +Z.
    for (let i = 0; i < tris.length; i += 3) [tris[i + 1], tris[i + 2]] = [tris[i + 2], tris[i + 1]];
    parts.push(solid({ pos, nor: [], skin, tris }));
  }
  const cane = kind === 'botas' ? 0.2 : 0.075;
  parts.push(shell(clip(body, (p) => Math.min(cane - p.y, p.y - 0.05)), {
    smooth: 6,
    offset: (p) => (kind === 'botas' ? 0.011 + Math.max(0, p.y - 0.17) * 0.15 : 0.009),
  }));
  return mergeGeometries(parts)!;
}

/** Gorra en reposo, ajustada a la cabeza. */
export function buildHat(m: BodyMetrics): THREE.BufferGeometry {
  const rim = m.chin + (m.top - m.chin) * 0.76;
  const dome = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(0.101, m.top - rim + 0.024, 0.114);
  dome.translate(0, rim, m.headZ + 0.002);
  const visor = new THREE.CylinderGeometry(0.095, 0.095, 0.006, 24, 1, false, -Math.PI / 2, Math.PI);
  visor.scale(0.9, 1, 1);
  const pos = visor.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) - pos.getX(i) ** 2 * 2.2);
  visor.computeVertexNormals();
  visor.rotateX(0.12);
  visor.translate(0, rim + 0.006, m.headZ + 0.1);
  return mergeGeometries([dome, visor])!;
}

/** Casco de obra: copa con nervio y ala corta. */
export function buildHelmet(m: BodyMetrics): THREE.BufferGeometry {
  const rim = m.chin + (m.top - m.chin) * 0.74;
  const tall = m.top - rim + 0.035;
  const dome = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.114, tall, 0.132);
  const ridge = new THREE.TorusGeometry(1, 0.08, 6, 20, Math.PI).rotateY(Math.PI / 2).scale(0.11, tall + 0.002, 0.131);
  const brim = new THREE.CylinderGeometry(0.128, 0.13, 0.008, 28).scale(1, 1, 1.18).translate(0, 0.002, 0.012);
  return mergeGeometries([dome, ridge, brim])!.translate(0, rim, m.headZ + 0.002);
}

/** Por encima de esta línea el pelo queda dentro de la gorra. */
export const hatLine = (m: BodyMetrics): Field => (p) => m.chin + (m.top - m.chin) * 0.8 - p.y;

export function buildPack(m: BodyMetrics, depth: number): THREE.Group {
  const g = new THREE.Group();
  const canvas = new THREE.MeshStandardMaterial({ color: 0x5c4f38, roughness: 0.92 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2e251d, roughness: 0.75 });
  const roll = new THREE.MeshStandardMaterial({ color: 0x6d3a2c, roughness: 0.95 });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, r = 0.03) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  const y = (m.waist + m.neck[1]) / 2 - 0.005;
  const z = -depth - 0.075;
  box(0.27, 0.34, 0.14, 0, y, z, canvas, 0.05);
  box(0.28, 0.13, 0.16, 0, y + 0.14, z - 0.002, dark, 0.05);
  box(0.19, 0.15, 0.06, 0, y - 0.07, z - 0.085, canvas);
  const bed = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.24, 6, 14), roll);
  bed.rotation.z = Math.PI / 2;
  bed.position.set(0, y + 0.215, z);
  bed.castShadow = true;
  g.add(bed);
  return g;
}

/** Funda de cuero para la pistola: el cañón (eje Z) entra hasta el guardamonte, y una lengüeta sube al cinturón. */
export function buildHolster(): THREE.BufferGeometry {
  return mergeGeometries([
    new RoundedBoxGeometry(0.046, 0.066, 0.165, 2, 0.014).translate(0, 0.088, 0.105),
    new RoundedBoxGeometry(0.014, 0.05, 0.13, 2, 0.006).translate(0.024, 0.085, 0),
  ])!;
}

/** Carcaj con flechas, al otro lado del morral; solo se ve cuando se carga el arco. */
export function buildQuiver([x, y, z]: [number, number, number]): THREE.Group {
  const g = new THREE.Group();
  g.name = 'carcaj';
  const leather = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.8, side: THREE.DoubleSide });
  const rim = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.7 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a7a4c, roughness: 0.85 });
  const vane = new THREE.MeshStandardMaterial({ color: 0xb8402c, roughness: 0.9, side: THREE.DoubleSide });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, px: number, py: number, pz: number) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px, py, pz);
    g.add(mesh);
    return mesh;
  };
  add(new THREE.CylinderGeometry(0.052, 0.042, 0.42, 14, 1, true), leather, 0, 0, 0);
  add(new THREE.CylinderGeometry(0.044, 0.04, 0.02, 14), rim, 0, -0.21, 0);
  add(new THREE.TorusGeometry(0.052, 0.006, 6, 18), rim, 0, 0.21, 0).rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(0.047, 0.005, 6, 18), rim, 0, -0.08, 0).rotation.x = Math.PI / 2;
  for (const [ax, az, up] of [[0, 0, 0.03], [0.028, 0.01, 0], [-0.026, 0.014, 0.015], [0.006, -0.028, -0.01], [-0.016, -0.022, 0.02]]) {
    add(new THREE.CylinderGeometry(0.004, 0.004, 0.62, 6), wood, ax, 0.11 + up, az);
    for (const turn of [0, Math.PI / 2]) add(new THREE.PlaneGeometry(0.028, 0.08), vane, ax, 0.36 + up, az).rotation.y = turn;
  }
  g.position.set(x, y, z);
  g.rotation.z = -0.1;
  return g;
}

const NOISE = `float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

const FABRIC = {
  tela: { rough: 0.94, scale: 900, grain: 0.1 },
  mezclilla: { rough: 0.88, scale: 700, grain: 0.2 },
  cuero: { rough: 0.62, scale: 240, grain: 0.12 },
};

/** Sangre seca a manchones, más cerca del pecho. */
const BLOOD = `float gore = smoothstep(.6,.78, n3(vRest*7.+3.)*.7 + n3(vRest*26.)*.3 + smoothstep(.45,.0,abs(vRest.y-1.35))*.16);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03,.005,.004), gore*.8);`;

/** Piel de infectado: manchas, venas oscuras y sangre en la boca y las manos. */
export function addGrime(mat: THREE.MeshStandardMaterial, m: BodyMetrics) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRest;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float patch1 = n3(vRest*13.)*.6 + n3(vRest*41.)*.4;
diffuseColor.rgb *= .62 + patch1*.62;
float vein = 1. - smoothstep(.0,.03,abs(n3(vRest*24.+7.)-.5));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.045,.03,.05), vein*.4*smoothstep(.4,.7,n3(vRest*6.)));
float mouth = 1. - smoothstep(.02,.075, length((vRest - vec3(0.,${(m.chin + (m.top - m.chin) * 0.2).toFixed(3)},${(m.headZ + 0.1).toFixed(3)}))*vec3(1.,.8,.8)));
float hands = smoothstep(${(m.wristX - 0.08).toFixed(3)},${(m.wristX + 0.08).toFixed(3)},abs(vRest.x));
float gore = clamp(mouth*1.1 + hands*.8 + .25, 0., 1.) * smoothstep(.36,.62, patch1 + mouth*.18);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.045,.006,.005), gore*.85);`);
  };
  mat.customProgramCacheKey = () => `infectado-${m.height}`;
}

/** Piel de gente viva: tono desparejo, barba y líneas de la edad. */
export function addLife(mat: THREE.MeshStandardMaterial, m: BodyMetrics, beard: number, age: number, hair: string) {
  const size = m.top - m.chin;
  const c = new THREE.Color(hair);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uLife = { value: new THREE.Vector4(beard, age, 0, 0) };
    sh.uniforms.uHair = { value: c };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec4 uLife; uniform vec3 uHair;\nvarying vec3 vRest;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= .9 + n3(vRest*17.)*.2;
float fh = (vRest.y - ${m.chin.toFixed(4)})/${size.toFixed(4)};
float ahead = smoothstep(.0,.045, vRest.z - ${m.headZ.toFixed(4)});
float ax = abs(vRest.x);
// Mejillas y nariz con más color.
diffuseColor.rgb *= mix(vec3(1.), vec3(1.1,.93,.9), ahead*(1. - smoothstep(.05,.16,abs(fh-.4)))*(1. - smoothstep(.02,.07,ax)));
float low = (1. - smoothstep(.27,.33, fh - smoothstep(.045,.07,ax)*.2)) * smoothstep(-.16,-.06,fh) * smoothstep(-.03,.02, vRest.z - ${m.headZ.toFixed(4)});
float lips = 1. - smoothstep(.8,1.15, length(vec2(vRest.x/.027, (fh-.2)/.05)));
float hairs = low*(1.-lips)*uLife.x*(.45 + .75*n3(vRest*vec3(520.,260.,520.)));
diffuseColor.rgb = mix(diffuseColor.rgb, uHair*.55, clamp(hairs,0.,.92));
float brow = smoothstep(.72,.76,fh)*(1.-smoothstep(.86,.92,fh))*smoothstep(.6,1.,sin(fh*150.+ax*14.));
float fold1 = 1. - smoothstep(.0,.0035, abs(ax - .018 - (.33-fh)*.1));
float smile = fold1*smoothstep(.16,.2,fh)*(1.-smoothstep(.32,.36,fh));
float bags = (1.-smoothstep(.0,.02,abs(fh-.5)))*smoothstep(.012,.02,ax)*(1.-smoothstep(.042,.05,ax));
diffuseColor.rgb *= 1. - ahead*uLife.y*(brow*.3 + smile*.4 + bags*.25);`);
  };
  mat.customProgramCacheKey = () => `vivo-${m.height}`;
}

/** Tela sin texturas: la trama y la mugre salen de la posición en reposo, así no hay costuras. */
export function fabricMaterial(bloody = false): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aFabric;\nvarying vec3 vRest;\nvarying vec4 vFabric;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;\nvFabric = aFabric;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vRest;
varying vec4 vFabric;
${NOISE}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vFabric.z;')
      .replace('#include <color_fragment>', `#include <color_fragment>
float weave = sin((vRest.x+vRest.z)*vFabric.x+vRest.y*vFabric.x*.6)*sin((vRest.y-vRest.z)*vFabric.x);
weave *= 1. - smoothstep(.2, .9, fwidth(vRest.y)*vFabric.x);
float wear = n3(vRest*9.)*.6 + n3(vRest*31.)*.4;
diffuseColor.rgb *= 1. + weave*vFabric.y + (wear-.5)*.42;
float mud = smoothstep(.5,.0,vRest.y)*n3(vRest*22.);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075,.055,.036), clamp(mud*.75 + smoothstep(.7,.95,wear)*.25,0.,.7));
diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.018), diffuseColor.rgb, smoothstep(.006,.022,vRest.y)), max(vFabric.w, 0.));
if (vFabric.w < -.5) {
  float band = smoothstep(-.15,.15, sin(vRest.y*92.));
  if (vFabric.w < -1.5) band = (band + smoothstep(-.15,.15, sin((vRest.x + vRest.z)*92.)))*.5;
  diffuseColor.rgb *= mix(.42, 1.3, band);
}
${bloody ? BLOOD : ''}`);
  };
  mat.customProgramCacheKey = () => `tela-${bloody}`;
  return mat;
}

/** Pelo con mechones: líneas finas que corren de la frente a la nuca. */
export function hairMaterial(color: string, roughness: number): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vRest;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float lock = n3(vec3(vRest.x*420., vRest.y*36., vRest.z*36.))*.6 + n3(vec3(vRest.x*150., vRest.y*16., vRest.z*16.))*.6;
diffuseColor.rgb = diffuseColor.rgb*(.45 + lock) + smoothstep(.55,.95,lock)*.012;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (.6 - lock)*.5, .35, 1.);');
  };
  mat.customProgramCacheKey = () => 'pelo';
  return mat;
}

export const WOUNDS = 8;

/** Heridas frescas sobre piel o tela: cada una es un punto del cuerpo en reposo y su tamaño. */
export function woundable(mat: THREE.Material, src: THREE.Material, wounds: { value: THREE.Vector4[] }) {
  mat.onBeforeCompile = (sh, renderer) => {
    src.onBeforeCompile(sh, renderer);
    sh.uniforms.uWound = wounds;
    if (!sh.vertexShader.includes('vRest')) {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;\n${NOISE}`);
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec4 uWound[${WOUNDS}];`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
if (uWound[0].w > 0.) {
  float ragged = .55 + .5*n3(vRest*30.) + .4*n3(vRest*85.);
  float wet = 0., cut = 0.;
  for (int i = 0; i < ${WOUNDS}; i++) {
    vec4 w = uWound[i];
    if (w.w <= 0.) break;
    vec3 q = vRest - w.xyz;
    // La sangre escurre hacia abajo.
    float d = length(q*vec3(1., q.y < 0. ? .5 : 1., 1.));
    wet = max(wet, 1. - smoothstep(w.w*ragged*.78, w.w*ragged, d));
    cut = max(cut, 1. - smoothstep(w.w*.2, w.w*.3, d*(1.5 - ragged*.5)));
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.07,.003,.003), wet*.93);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.025,.001,.001), cut);
  roughnessFactor = mix(roughnessFactor, .5, wet);
}`);
  };
  mat.customProgramCacheKey = () => `${src.customProgramCacheKey()}-herida`;
}

/** Une todas las prendas en una malla: color y tela van en cada vértice. */
export function sewOutfit(parts: { geometry: THREE.BufferGeometry; color: string; kind: Garment['kind']; pattern?: 'rayas' | 'cuadros' }[]): THREE.BufferGeometry {
  for (const { geometry, color, kind, pattern } of parts) {
    const f = FABRIC[kind];
    const c = new THREE.Color(color);
    const n = geometry.attributes.position.count;
    const each = (v: number[]) => new THREE.Float32BufferAttribute(Array.from({ length: n * v.length }, (_, i) => v[i % v.length]), v.length);
    geometry.setAttribute('color', each([c.r, c.g, c.b]));
    geometry.setAttribute('aFabric', each([f.scale, f.grain, f.rough, pattern === 'rayas' ? -1 : pattern === 'cuadros' ? -2 : kind === 'cuero' ? 1 : 0]));
  }
  const one = mergeGeometries(parts.map((p) => p.geometry))!;
  for (const p of parts) p.geometry.dispose();
  return one;
}
