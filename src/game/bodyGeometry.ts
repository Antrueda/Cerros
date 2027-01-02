import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BodyBuild, FaceShape, HairStyle } from './types';

/** Medidas en reposo (metros, pose en T, de frente a +Z) de cada cuerpo base. */
export interface BodyMetrics {
  height: number;
  chin: number;
  top: number;
  headZ: number;
  neck: [number, number, number];
  neckR: number;
  shoulderX: number;
  elbowX: number;
  wristX: number;
  waist: number;
  crotch: number;
  knee: number;
}

export const METRICS: Record<'m' | 'f', BodyMetrics> = {
  m: { height: 1.79, chin: 1.58, top: 1.792, headZ: 0.002, neck: [0, 1.52, -0.045], neckR: 0.095, shoulderX: 0.18, elbowX: 0.47, wristX: 0.74, waist: 1.03, crotch: 0.86, knee: 0.5 },
  f: { height: 1.71, chin: 1.513, top: 1.71, headZ: -0.042, neck: [0, 1.475, -0.07], neckR: 0.075, shoulderX: 0.13, elbowX: 0.37, wristX: 0.58, waist: 1.04, crotch: 0.89, knee: 0.56 },
};

type Weights = Array<[number, number]>;

/** Malla con vértices soldados: las costuras de UV no abren huecos al deformar. */
export interface Soup {
  pos: THREE.Vector3[];
  nor: THREE.Vector3[];
  skin: Weights[];
  tris: number[];
}

export function weld(geo: THREE.BufferGeometry): { soup: Soup; map: Int32Array } {
  const p = geo.attributes.position;
  const si = geo.attributes.skinIndex;
  const sw = geo.attributes.skinWeight;
  const ids = new Map<string, number>();
  const map = new Int32Array(p.count);
  const soup: Soup = { pos: [], nor: [], skin: [], tris: [] };
  for (let i = 0; i < p.count; i++) {
    const key = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = soup.pos.length;
      ids.set(key, id);
      soup.pos.push(new THREE.Vector3().fromBufferAttribute(p, i));
      const w: Weights = [];
      if (si) for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > 0) w.push([si.getComponent(i, k), sw.getComponent(i, k)]);
      soup.skin.push(w);
    }
    map[i] = id;
  }
  const idx = geo.index!;
  for (let i = 0; i < idx.count; i += 3) {
    const [a, b, c] = [map[idx.getX(i)], map[idx.getX(i + 1)], map[idx.getX(i + 2)]];
    if (a !== b && b !== c && a !== c) soup.tris.push(a, b, c);
  }
  computeNormals(soup);
  return { soup, map };
}

function computeNormals(s: Soup) {
  s.nor = s.pos.map(() => new THREE.Vector3());
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  for (let i = 0; i < s.tris.length; i += 3) {
    const [a, b, c] = [s.tris[i], s.tris[i + 1], s.tris[i + 2]];
    ab.subVectors(s.pos[b], s.pos[a]);
    ac.subVectors(s.pos[c], s.pos[a]);
    ab.cross(ac);
    s.nor[a].add(ab);
    s.nor[b].add(ab);
    s.nor[c].add(ab);
  }
  for (const n of s.nor) n.normalize();
}

/** Recorta la malla donde el campo es positivo; los bordes quedan rectos, no en zigzag. */
export function clip(src: Soup, field: (p: THREE.Vector3) => number): Soup {
  const f = src.pos.map(field);
  const out: Soup = { pos: [], nor: [], skin: [], tris: [] };
  const remap = new Map<string, number>();
  const keep = (i: number) => {
    const key = `${i}`;
    let id = remap.get(key);
    if (id === undefined) {
      id = out.pos.push(src.pos[i].clone()) - 1;
      out.nor.push(src.nor[i].clone());
      out.skin.push(src.skin[i]);
      remap.set(key, id);
    }
    return id;
  };
  const cut = (i: number, j: number) => {
    const [a, b] = i < j ? [i, j] : [j, i];
    const key = `${a}-${b}`;
    let id = remap.get(key);
    if (id === undefined) {
      const t = f[a] / (f[a] - f[b]);
      id = out.pos.push(src.pos[a].clone().lerp(src.pos[b], t)) - 1;
      out.nor.push(src.nor[a].clone().lerp(src.nor[b], t).normalize());
      out.skin.push(mixWeights(src.skin[a], src.skin[b], t));
      remap.set(key, id);
    }
    return id;
  };
  for (let i = 0; i < src.tris.length; i += 3) {
    const t = [src.tris[i], src.tris[i + 1], src.tris[i + 2]];
    const poly: number[] = [];
    for (let k = 0; k < 3; k++) {
      const a = t[k];
      const b = t[(k + 1) % 3];
      if (f[a] > 0) poly.push(keep(a));
      if (f[a] > 0 !== f[b] > 0) poly.push(cut(a, b));
    }
    for (let k = 2; k < poly.length; k++) out.tris.push(poly[0], poly[k - 1], poly[k]);
  }
  return out;
}

function mixWeights(a: Weights, b: Weights, t: number): Weights {
  const m = new Map<number, number>();
  for (const [j, w] of a) m.set(j, w * (1 - t));
  for (const [j, w] of b) m.set(j, (m.get(j) ?? 0) + w * t);
  const top = [...m].sort((x, y) => y[1] - x[1]).slice(0, 4);
  const sum = top.reduce((s, [, w]) => s + w, 0) || 1;
  return top.map(([j, w]) => [j, w / sum]);
}

function subdivide(s: Soup): Soup {
  const out: Soup = { pos: [...s.pos], nor: [...s.nor], skin: [...s.skin], tris: [] };
  const mids = new Map<string, number>();
  const mid = (a: number, b: number) => {
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    let id = mids.get(key);
    if (id === undefined) {
      id = out.pos.push(s.pos[a].clone().lerp(s.pos[b], 0.5)) - 1;
      out.nor.push(s.nor[a].clone().add(s.nor[b]).normalize());
      out.skin.push(mixWeights(s.skin[a], s.skin[b], 0.5));
      mids.set(key, id);
    }
    return id;
  };
  for (let i = 0; i < s.tris.length; i += 3) {
    const [a, b, c] = [s.tris[i], s.tris[i + 1], s.tris[i + 2]];
    const [ab, bc, ca] = [mid(a, b), mid(b, c), mid(c, a)];
    out.tris.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
  }
  return out;
}

export interface ShellOptions {
  /** Separación del cuerpo en metros. */
  offset: (p: THREE.Vector3) => number;
  smooth?: number;
  subdivide?: number;
  /** Ajuste final de cada punto ya separado. */
  shape?: (p: THREE.Vector3, rest: THREE.Vector3, n: THREE.Vector3) => void;
  /** Dónde se plancha la tela al final (0..1), para borrar pliegues del cuerpo que la prenda ya no toca. */
  iron?: (rest: THREE.Vector3) => number;
  /** Lo mínimo que queda del cuerpo al plancharla (metros). */
  ironGap?: number;
}

const _gap = new THREE.Vector3();

/** Hace una prenda a partir de una zona del cuerpo: la separa, la alisa y le cierra el borde. */
export function shell(zone: Soup, opt: ShellOptions): THREE.BufferGeometry {
  let s = zone;
  for (let i = 0; i < (opt.subdivide ?? 0); i++) s = subdivide(s);
  const edges = new Map<string, [number, number, number]>();
  for (let i = 0; i < s.tris.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = s.tris[i + k];
      const b = s.tris[i + ((k + 1) % 3)];
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      const e = edges.get(key);
      if (e) e[2]++;
      else edges.set(key, [a, b, 1]);
    }
  }
  const near: number[][] = s.pos.map(() => []);
  const rim: number[][] = s.pos.map(() => []);
  const border: Array<[number, number]> = [];
  for (const [a, b, n] of edges.values()) {
    near[a].push(b);
    near[b].push(a);
    if (n === 1) {
      rim[a].push(b);
      rim[b].push(a);
      border.push([a, b]);
    }
  }
  let pos = s.pos.map((p) => p.clone());
  for (let it = 0; it < (opt.smooth ?? 0); it++) {
    pos = pos.map((p, i) => {
      const around = rim[i].length ? rim[i] : near[i];
      const avg = new THREE.Vector3();
      for (const j of around) avg.add(pos[j]);
      return around.length ? p.clone().lerp(avg.divideScalar(around.length), 0.5) : p;
    });
  }
  // El borde se alisa aparte: el corte pasa por triángulos de tamaños muy distintos.
  for (let it = 0; it < (opt.smooth ? 14 : 0); it++) {
    pos = pos.map((p, i) => (rim[i].length === 2 ? p.clone().lerp(pos[rim[i][0]].clone().add(pos[rim[i][1]]).multiplyScalar(0.5), 0.5) : p));
  }
  pos.forEach((p, i) => {
    const want = opt.offset(s.pos[i]);
    const has = p.clone().sub(s.pos[i]).dot(s.nor[i]);
    // El alisado llena huecos del músculo pero nunca se mete en la piel.
    p.addScaledVector(s.nor[i], Math.max(want - has, want * 0.35));
    opt.shape?.(p, s.pos[i], s.nor[i]);
  });
  if (opt.iron) {
    const press = s.pos.map(opt.iron);
    for (let it = 0; it < 10; it++) {
      pos = pos.map((p, i) => {
        const around = rim[i].length ? rim[i] : near[i];
        if (!(press[i] > 0) || !around.length) return p;
        const avg = new THREE.Vector3();
        for (const j of around) avg.add(pos[j]);
        const flat = p.clone().lerp(avg.divideScalar(around.length), 0.6 * press[i]);
        // Por fuera de lo que lleve debajo.
        return flat.addScaledVector(s.nor[i], Math.max(0, (opt.ironGap ?? 0.017) - _gap.subVectors(flat, s.pos[i]).dot(s.nor[i])));
      });
    }
  }
  const out: Soup = { pos, nor: [], skin: [...s.skin], tris: [...s.tris] };
  // Dobladillo hacia adentro para que la tela tenga grosor.
  const inner = new Map<number, number>();
  const lip = (i: number) => {
    let id = inner.get(i);
    if (id === undefined) {
      id = out.pos.push(pos[i].clone().add(s.pos[i].clone().sub(pos[i]).clampLength(0, 0.012))) - 1;
      out.skin.push(s.skin[i]);
      inner.set(i, id);
    }
    return id;
  };
  for (const [a, b] of border) out.tris.push(b, a, lip(a), b, lip(a), lip(b));
  computeNormals(out);
  return toGeometry(out);
}

export function solid(s: Soup): THREE.BufferGeometry {
  computeNormals(s);
  return toGeometry(s);
}

export function toGeometry(s: Soup): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const n = s.pos.length;
  const p = new Float32Array(n * 3);
  const nn = new Float32Array(n * 3);
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    s.pos[i].toArray(p, i * 3);
    s.nor[i].toArray(nn, i * 3);
    s.skin[i].slice(0, 4).forEach(([j, w], k) => { si[i * 4 + k] = j; sw[i * 4 + k] = w; });
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(s.tris);
  return g;
}

const bump = (x: number, c: number, w: number) => Math.max(0, 1 - ((x - c) / w) ** 2) ** 2;

const FACES: Record<FaceShape, { jaw: number; cheek: number; brow: number; chin: number; long: number }> = {
  ovalada: { jaw: 0, cheek: 0, brow: 0, chin: 0, long: 0 },
  redonda: { jaw: 0.1, cheek: 0.13, brow: 0.02, chin: 0.05, long: -0.05 },
  cuadrada: { jaw: 0.2, cheek: 0.03, brow: 0.02, chin: 0.25, long: 0 },
  alargada: { jaw: -0.05, cheek: -0.05, brow: -0.02, chin: 0, long: 0.09 },
  corazon: { jaw: -0.12, cheek: 0.07, brow: 0.05, chin: -0.22, long: 0.01 },
};

export interface Traits { jaw: number; cheek: number; brow: number; chin: number; long: number; nose: number }

/** Forma de cara, con rasgos propios encima. Sirve igual para piel, ojos, cejas y pestañas. */
export function shapeFace(p: THREE.Vector3, m: BodyMetrics, face: FaceShape, own: Partial<Traits> = {}) {
  const base = FACES[face];
  const f = {
    jaw: base.jaw + (own.jaw ?? 0) * 0.12, cheek: base.cheek + (own.cheek ?? 0) * 0.1, brow: base.brow + (own.brow ?? 0) * 0.05,
    chin: base.chin + (own.chin ?? 0) * 0.16, long: base.long + (own.long ?? 0) * 0.06,
  };
  const size = m.top - m.chin;
  const h = (p.y - m.chin) / size;
  if (h < -0.35 || h > 1.05 || Math.abs(p.x) > 0.12) return;
  if (own.nose) {
    const w = Math.max(0, 1 - (p.x / 0.026) ** 2) * bump(h, 0.39, 0.15) * THREE.MathUtils.smoothstep(p.z - m.headZ, 0.075, 0.105);
    p.z += own.nose * 0.013 * w;
    p.x *= 1 + own.nose * 0.3 * w;
  }
  const front = THREE.MathUtils.smoothstep(p.z - m.headZ, -0.07, 0.03);
  p.x *= 1 + front * (f.jaw * bump(h, 0.16, 0.3) + f.cheek * bump(h, 0.36, 0.28) + f.brow * bump(h, 0.72, 0.3) + f.chin * bump(h, 0.02, 0.16));
  if (h < 0.5) p.y -= f.long * size * front * (h > 0 ? 0.5 - h : Math.max(0, 0.5 + h * 1.4)) * 1.6;
}

const BUILDS: Record<BodyBuild, { torso: number; belly: number; hips: number; shoulders: number; arms: number; legs: number; neck: number }> = {
  delgada: { torso: -0.01, belly: -0.006, hips: -0.008, shoulders: -0.007, arms: -0.007, legs: -0.01, neck: -0.004 },
  media: { torso: 0, belly: 0, hips: 0, shoulders: 0, arms: 0, legs: 0, neck: 0 },
  atletica: { torso: 0.012, belly: 0, hips: 0.002, shoulders: 0.016, arms: 0.011, legs: 0.009, neck: 0.008 },
  robusta: { torso: 0.022, belly: 0.055, hips: 0.026, shoulders: 0.012, arms: 0.014, legs: 0.018, neck: 0.01 },
};

/** Cuánto engorda o adelgaza un punto, según los huesos que lo mueven. */
export function buildOffset(skin: Weights, names: string[], n: THREE.Vector3, build: BodyBuild): number {
  const b = BUILDS[build];
  let d = 0;
  for (const [j, w] of skin) {
    const name = names[j];
    if (/^(spine_01|spine_02)/.test(name)) d += w * (b.torso * 0.7 + b.belly * Math.max(0, n.z));
    else if (name === 'spine_03') d += w * b.torso;
    else if (name === 'pelvis') d += w * (b.hips + b.belly * 0.5 * Math.max(0, n.z));
    else if (name.startsWith('clavicle')) d += w * b.shoulders;
    else if (/^(upperarm|lowerarm)/.test(name)) d += w * b.arms * (name.startsWith('lower') ? 0.55 : 1);
    else if (/^(thigh|calf)/.test(name)) d += w * b.legs * (name.startsWith('calf') ? 0.55 : 1);
    else if (name === 'neck_01') d += w * b.neck;
  }
  return d;
}

/** Perfil del tórax al centro, de la cintura al cuello: altura y profundidad. */
const RIBS: Array<[number, number]> = [[1.06, 0.063], [1.14, 0.064], [1.2, 0.067], [1.26, 0.069], [1.32, 0.064], [1.37, 0.049], [1.41, 0.03], [1.45, -0.004]];

/** Frente del torso de mujer. Reemplaza el del pack, que trae pectorales altos con un pliegue debajo. */
function bustFront(x: number, y: number): number {
  const i = Math.min(RIBS.length - 1, Math.max(1, RIBS.findIndex(([h]) => h >= y)));
  const [[y0, z0], [y1, z1]] = [RIBS[i - 1], RIBS[i]];
  const ribs = THREE.MathUtils.lerp(z0, z1, THREE.MathUtils.clamp((y - y0) / (y1 - y0), 0, 1)) - 0.078 * (x / 0.15) ** 2.3;
  // Un solo volumen por lado: cae suave desde arriba, redondea abajo y la tela une los dos.
  const dx = (x - 0.06) / (x < 0.06 ? 0.12 : 0.068);
  const dy = (y - 1.297) / (y > 1.297 ? 0.11 : 0.078);
  return ribs + 0.045 * Math.max(0, 1 - dx * dx - dy * dy) ** 1.4;
}

/** Dónde manda ese frente; hacia los lados y la espalda queda el cuerpo del pack. */
function bustZone(p: THREE.Vector3): number {
  const s = THREE.MathUtils.smoothstep;
  return s(p.y, 1.08, 1.16) * (1 - s(p.y, 1.39, 1.44)) * (1 - s(Math.abs(p.x), 0.105, 0.14)) * s(p.z, -0.05, 0);
}

/** Figura propia de cada cuerpo: el pack trae a los dos con torso de héroe, muy ancho y hondo. */
export function shapeFigure(p: THREE.Vector3, n: THREE.Vector3, skin: Weights, names: string[], m: BodyMetrics) {
  let w = 0;
  let arm = 0;
  for (const [j, k] of skin) {
    if (/^(spine|pelvis)/.test(names[j])) w += k;
    else if (/^(clavicle|upperarm)/.test(names[j])) arm += k;
  }
  p.addScaledVector(n, -arm * (m === METRICS.f ? 0.004 : 0.012));
  if (w <= 0) return;
  const y = p.y;
  const chest = bump(y, m.neck[1] - 0.2, 0.24);
  const waist = bump(y, m.waist + 0.08, 0.2);
  const z = p.z - m.neck[2];
  if (m === METRICS.f) {
    p.x *= 1 + w * (0.04 * bump(y, m.crotch + 0.05, 0.16) - 0.05 * chest - 0.075 * waist);
    p.z -= w * z * 0.06 * waist;
    p.z = THREE.MathUtils.lerp(p.z, bustFront(Math.abs(p.x), y), w * bustZone(p));
  } else {
    p.x *= 1 - w * (0.09 * chest - 0.02 * waist);
    p.z -= w * z * 0.14 * chest;
  }
}

/** Positivo donde nace el pelo. */
export function scalpField(p: THREE.Vector3, m: BodyMetrics): number {
  const h = (p.y - m.chin) / (m.top - m.chin);
  const z = (p.z - m.headZ) / 0.09;
  // Frente alta, patilla delante de la oreja y nuca baja.
  const line = z > 0.55 ? 0.82 - (1.05 - z) * 0.1 : z > 0.2 ? THREE.MathUtils.lerp(0.5, 0.77, (z - 0.2) / 0.35) : THREE.MathUtils.lerp(0.08, 0.5, THREE.MathUtils.clamp((z + 0.9) / 1.1, 0, 1));
  const ear = Math.hypot((p.y - m.chin) / (m.top - m.chin) - 0.42, (z + 0.02) * 0.55) - 0.17;
  return Math.min(h - line, Math.abs(p.x) > 0.066 ? ear : 1) * 0.2;
}

const noise = (p: THREE.Vector3, f: number) => Math.sin(p.x * f + 1.3) * Math.sin(p.y * f * 1.13 + 4.1) * Math.sin(p.z * f * 0.91 + 2.2);

/** Peinados hechos sobre el cuero cabelludo. Los dos del pack (pelo_m, pelo_f) usan solo la base al ras. */
export function buildHair(body: Soup, m: BodyMetrics, style: HairStyle): THREE.BufferGeometry {
  const scalp = clip(body, (p) => (p.y > m.chin - 0.01 ? scalpField(p, m) : -1));
  const edge = (p: THREE.Vector3) => THREE.MathUtils.smoothstep(scalpField(p, m), 0, 0.03);
  const rigid = (g: THREE.BufferGeometry) => {
    const head = scalp.skin.find((w) => w.length > 0)!.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    const out = g.index ? g : g.clone();
    out.deleteAttribute('uv');
    const n = out.attributes.position.count;
    out.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 ? 0 : head)), 4));
    out.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
    return out;
  };
  const crown = new THREE.Vector3(0, m.top, m.headZ);
  if (style === 'rizado_volumen') {
    return shell(scalp, {
      subdivide: 2, smooth: 2,
      offset: (p) => 0.006 + edge(p) * (0.036 + noise(p, 330) * 0.007 + noise(p, 120) * 0.009),
    });
  }
  const parts = [shell(scalp, { subdivide: 1, offset: (p) => (style === 'rapado_militar' || style === 'corto_tactico' || style === 'largo_lacio' ? 0.0025 : 0.003 + edge(p) * 0.006 + (style === 'trenzas_afro' ? Math.sin(p.x * 330) * 0.0018 : 0)) })];
  if (style === 'recogido_alto') {
    // Con vértices compartidos el moño queda liso y no en facetas.
    const ball = new THREE.IcosahedronGeometry(0.047, 7);
    ball.deleteAttribute('uv').deleteAttribute('normal');
    const bun = mergeVertices(ball, 1e-5);
    const v = new THREE.Vector3();
    const pos = bun.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      v.multiplyScalar(1 + Math.sin(Math.atan2(v.x, v.y) * 5 + v.z * 90) * 0.05);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    bun.computeVertexNormals();
    bun.translate(crown.x, crown.y - 0.005, crown.z - 0.075);
    parts.push(rigid(bun));
  }
  if (style === 'trenzas_afro') {
    const size = m.top - m.chin;
    for (let i = 0; i < 17; i++) {
      const a = THREE.MathUtils.lerp(-2.05, 2.05, i / 16);
      const dx = Math.sin(a);
      const dz = -Math.cos(a);
      for (let k = 0; k < 15; k++) {
        const down = k / 14;
        const r = 0.088 + Math.sin(down * 2) * 0.014;
        const bead = new THREE.SphereGeometry(0.0085 - down * 0.002, 6, 5);
        bead.scale(1, 1.25, 1);
        bead.translate(dx * r * 0.95 + (k % 2 ? 0.0022 : -0.0022), m.chin + size * 0.62 - down * 0.2, m.headZ - 0.005 + dz * r);
        parts.push(rigid(bead));
      }
    }
  }
  return mergeGeometries(parts)!;
}
