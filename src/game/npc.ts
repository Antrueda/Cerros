import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clip, shell, type BodyMetrics, type Soup, type Traits } from './bodyGeometry';
import type { CharacterProfile, EnemyType, Outfit } from './types';

/** Aspecto fijo de un personaje que no maneja quien juega. */
export interface NpcLook {
  id: string;
  profile: CharacterProfile;
  infected: boolean;
  fungus?: 'cara' | 'cuerpo' | 'jefe';
  /** Color de la pañoleta que tapa nariz y boca. */
  mask?: string;
  pack?: boolean;
  /** Rasgos propios sobre la forma de cara; 0 es lo normal y ±1, muy marcado. */
  face?: Partial<Traits>;
  /** 0..1: barba y marcas de la edad en la piel. */
  beard?: number;
  age?: number;
  /** Dibujo de la camisa. */
  pattern?: 'rayas' | 'cuadros';
  /** Casco de obra, de este color. */
  helmet?: string;
}

const OUTFIT: Outfit = {
  top: 'camiseta', topColor: '#6d6f6c', outer: 'ninguna', outerColor: '#3d2a1c',
  legs: 'pantalon', legsColor: '#2f3a48', shoes: 'botas', shoesColor: '#2a2019', hat: 'ninguno', hatColor: '#1d1e1f',
};

export function look(id: string, body: 'm' | 'f', rest: Partial<CharacterProfile>, outfit: Partial<Outfit>, extra: Partial<NpcLook> = {}): NpcLook {
  return {
    id,
    infected: true,
    ...extra,
    profile: {
      name: id, sex: body === 'm' ? 'male' : 'female', ageGroup: 'adult', ethnicity: 'mestizo', skinTone: '#74785f',
      eyeColor: '#c9b45a', hairStyle: 'rapado_militar', hairColor: '#2a211a', body, build: 'media', faceShape: 'ovalada', heightCm: 175,
      ...rest,
      outfit: { ...OUTFIT, ...outfit },
    },
  };
}

export const MATEO = look(
  'mateo', 'm',
  { skinTone: '#ad744d', eyeColor: '#4e331f', hairStyle: 'corto_tactico', hairColor: '#181412', faceShape: 'cuadrada', heightCm: 174 },
  { top: 'manga_larga', topColor: '#365b63', outer: 'chaleco', outerColor: '#5c4630', legsColor: '#2f332e', hat: 'gorra', hatColor: '#6a5a34' },
  { infected: false, pack: true, beard: 0.55, face: { nose: 0.5, brow: 0.3 } },
);

export const ENEMY_LOOKS: Record<EnemyType, NpcLook[]> = {
  errante: [
    look('errante_1', 'm', {}, { topColor: '#6f6a58', shoes: 'tenis' }),
    look('errante_2', 'f', { hairStyle: 'largo_lacio', heightCm: 166, skinTone: '#7c7a66' }, { topColor: '#6b3a35', legs: 'bermuda', legsColor: '#4b4436', shoes: 'tenis' }),
    look('errante_3', 'm', { build: 'robusta', skinTone: '#666c55', faceShape: 'redonda' }, { outer: 'chaqueta', outerColor: '#2f3a38', topColor: '#8a7a62' }),
    look('errante_4', 'f', { hairStyle: 'recogido_alto', heightCm: 170, skinTone: '#69664f' }, { top: 'manga_larga', topColor: '#3f4d5c', legsColor: '#33302b' }),
    look('errante_5', 'm', { build: 'delgada', skinTone: '#7d8068', faceShape: 'alargada', hairStyle: 'corto_tactico', hairColor: '#4a463f', heightCm: 170 }, { top: 'manga_larga', topColor: '#a39a80', legsColor: '#3a3a3c', outer: 'chaleco', outerColor: '#54482f' }, { face: { nose: 0.9, cheek: -0.8 }, pattern: 'cuadros' }),
    look('errante_6', 'f', { build: 'robusta', skinTone: '#6a5b48', faceShape: 'redonda', hairStyle: 'rizado_volumen', hairColor: '#1c1512', heightCm: 162 }, { topColor: '#5a4256', legsColor: '#2f3038', shoes: 'tenis', shoesColor: '#8a8478' }, { face: { nose: 0.5, jaw: 0.5 } }),
    look('errante_7', 'm', { build: 'atletica', skinTone: '#5d5846', faceShape: 'cuadrada', heightCm: 182 }, { topColor: '#8a6d28', legs: 'bermuda', legsColor: '#23282f', shoes: 'tenis', shoesColor: '#b9b4a6' }, { face: { brow: 0.8, nose: 0.6 }, pattern: 'rayas' }),
    look('errante_8', 'm', { skinTone: '#777a61', faceShape: 'ovalada', heightCm: 172 }, { top: 'manga_larga', topColor: '#4a5864', legsColor: '#4a5864', outer: 'chaleco', outerColor: '#b5571f' }, { face: { long: 0.7, nose: 0.3 }, helmet: '#c9a22c' }),
  ],
  chasqueador: [
    look('chasqueador_1', 'm', { build: 'delgada', skinTone: '#5f5240' }, { topColor: '#4b382e', legsColor: '#38332c', shoes: 'tenis' }, { fungus: 'cara' }),
    look('chasqueador_2', 'f', { build: 'delgada', skinTone: '#5b5643', heightCm: 169 }, { top: 'manga_larga', topColor: '#4d4a40', legsColor: '#2d3138' }, { fungus: 'cara' }),
    look('chasqueador_3', 'm', { build: 'media', skinTone: '#655a47', heightCm: 180 }, { top: 'manga_larga', topColor: '#6a6f62', outer: 'chaqueta', outerColor: '#2b2c30', legsColor: '#2a2a2a' }, { fungus: 'cara' }),
  ],
  trepador: [
    look('trepador_1', 'm', { build: 'delgada', skinTone: '#8b8a78', faceShape: 'alargada', hairStyle: 'rapado_militar', heightCm: 166 }, { topColor: '#8c8468', legs: 'bermuda', legsColor: '#2b2d2b', shoes: 'tenis', shoesColor: '#4a4640' }, { face: { cheek: -1, long: 0.9, brow: 0.6 } }),
    look('trepador_2', 'f', { build: 'delgada', skinTone: '#7f7f70', faceShape: 'alargada', hairStyle: 'largo_lacio', hairColor: '#15110f', heightCm: 162 }, { topColor: '#4b2c2a', legs: 'bermuda', legsColor: '#33363a', shoes: 'tenis', shoesColor: '#3a3632' }, { face: { cheek: -1, long: 0.7 } }),
  ],
  bruto: [look('bruto', 'm', { build: 'robusta', skinTone: '#4d513f', faceShape: 'cuadrada', heightCm: 180 }, { topColor: '#2f2c27', legsColor: '#2c2a27' }, { fungus: 'cuerpo' })],
  jefe: [look('jefe', 'm', { build: 'robusta', skinTone: '#3c3e31', faceShape: 'cuadrada', heightCm: 180 }, { topColor: '#26211c', legsColor: '#211e1a' }, { fungus: 'jefe' })],
  saqueador: [
    look('saqueador_1', 'm', { skinTone: '#b07d57', eyeColor: '#2a1c12', build: 'atletica', heightCm: 178 }, { top: 'manga_larga', topColor: '#3b3f3a', outer: 'chaleco', outerColor: '#4b4233', legsColor: '#2d2926', hat: 'gorra' }, { infected: false, mask: '#8a2c2a' }),
    look('saqueador_2', 'f', { skinTone: '#8f5a38', eyeColor: '#2a1c12', build: 'atletica', heightCm: 172, hairStyle: 'recogido_alto' }, { topColor: '#4b4f43', outer: 'chaqueta', outerColor: '#3a3128', legsColor: '#35372f' }, { infected: false, mask: '#2b2f33' }),
    look('saqueador_3', 'm', { skinTone: '#7a4a2e', eyeColor: '#1d130c', build: 'robusta', faceShape: 'cuadrada', hairStyle: 'rapado_militar', hairColor: '#16110e', heightCm: 184 }, { topColor: '#5f6152', outer: 'chaleco', outerColor: '#2c2f2b', legsColor: '#4a4634' }, { infected: false, beard: 1, age: 0.4, face: { nose: 0.9, brow: 0.7, jaw: 0.4 } }),
    look('saqueador_4', 'm', { skinTone: '#c0956f', eyeColor: '#54603a', build: 'delgada', faceShape: 'alargada', hairStyle: 'corto_tactico', hairColor: '#5a3a22', heightCm: 173 }, { top: 'manga_larga', topColor: '#8a3a30', legsColor: '#2b3340', shoes: 'tenis', shoesColor: '#3a3a3a' }, { infected: false, beard: 0.5, pattern: 'cuadros', face: { nose: 0.7, cheek: -0.6, chin: 0.4 } }),
  ],
};

/** Aleatorio con semilla: cada aspecto sale igual en todas las partidas. */
function seeded(n: number) {
  return () => {
    n = (n * 16807 + 11) % 2147483647;
    return n / 2147483647;
  };
}

const RINGS = 5;
const SPOKES = 18;
const _q = new THREE.Quaternion();
const _n = new THREE.Vector3();
const Z = new THREE.Vector3(0, 0, 1);

/** Placas de hongo: nacen de puntos del cuerpo y siguen sus huesos. */
export function buildFungus(body: Soup, m: BodyMetrics, kind: NonNullable<NpcLook['fungus']>, bones: string[]): THREE.BufferGeometry {
  const rand = seeded(kind.length * 977);
  const face = m.chin + (m.top - m.chin) * 0.42;
  const shoulders = new Set(['clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'spine_03'].map((b) => bones.indexOf(b)));
  const crown: number[] = [];
  const trunk: number[] = [];
  body.pos.forEach((p, i) => {
    if (p.y > face && Math.abs(p.x) < 0.12 && (p.z > m.headZ - 0.02 || p.y > m.top - 0.05)) crown.push(i);
    else if (shoulders.has(body.skin[i][0][0]) && Math.abs(p.x) < m.elbowX && (p.z < m.neck[2] + 0.03 || Math.abs(p.x) > m.shoulderX * 0.8) && p.y > m.waist + 0.12) trunk.push(i);
  });
  const parts: THREE.BufferGeometry[] = [];
  const frill = (src: number, r: number) => {
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const waves = 3 + Math.floor(rand() * 3);
    const phase = rand() * 7;
    const stretch = 0.75 + rand() * 0.5;
    const dark = new THREE.Color('#2a120a');
    const mid = new THREE.Color(kind === 'jefe' ? '#8f3f12' : '#7a4322');
    const edge = new THREE.Color(kind === 'jefe' ? '#d98c3a' : '#b08a58');
    const c = new THREE.Color();
    for (let k = 0; k <= RINGS; k++) {
      const t = k / RINGS;
      for (let a = 0; a < SPOKES; a++) {
        const th = (a / SPOKES) * Math.PI * 2;
        const wave = Math.sin(th * waves + phase) * t * t;
        const rr = r * t * (1 + 0.16 * wave);
        pos.push(Math.cos(th) * rr * stretch, Math.sin(th) * rr, r * (0.1 + 0.5 * t * t + 0.26 * wave));
        if (t < 0.6) c.copy(dark).lerp(mid, t / 0.6);
        else c.copy(mid).lerp(edge, (t - 0.6) / 0.4);
        c.multiplyScalar(0.8 + 0.25 * Math.sin(th * 9 + k * 2));
        col.push(c.r, c.g, c.b);
        if (k < RINGS) {
          const n = k * SPOKES + a;
          const e = k * SPOKES + ((a + 1) % SPOKES);
          idx.push(n, n + SPOKES, e, e, n + SPOKES, e + SPOKES);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    const n = pos.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) body.skin[src].slice(0, 4).forEach(([j, w], q) => { si[i * 4 + q] = j; sw[i * 4 + q] = w; });
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.setIndex(idx);
    _n.copy(body.nor[src]).add(new THREE.Vector3(rand() - 0.5, rand() - 0.3, rand() - 0.5).multiplyScalar(0.7)).normalize();
    g.applyQuaternion(_q.setFromUnitVectors(Z, _n));
    g.translate(body.pos[src].x - _n.x * r * 0.12, body.pos[src].y - _n.y * r * 0.12, body.pos[src].z - _n.z * r * 0.12);
    g.computeVertexNormals();
    parts.push(g);
  };
  const grow = (from: number[], count: number, min: number, max: number) => {
    const used: THREE.Vector3[] = [];
    for (let i = 0, tries = 0; i < count && tries < count * 12; tries++) {
      const src = from[Math.floor(rand() * from.length)];
      const r = min + rand() * rand() * (max - min);
      if (used.some((p) => p.distanceTo(body.pos[src]) < r * 0.42)) continue;
      used.push(body.pos[src]);
      frill(src, r);
      i++;
    }
  };
  if (kind === 'cara') {
    grow(crown, 40, 0.035, 0.1);
    grow(trunk, 7, 0.03, 0.07);
  } else {
    grow(crown.filter((i) => body.pos[i].y > m.top - 0.09), kind === 'jefe' ? 16 : 7, 0.03, kind === 'jefe' ? 0.11 : 0.06);
    grow(trunk, kind === 'jefe' ? 60 : 42, 0.045, kind === 'jefe' ? 0.16 : 0.13);
  }
  return mergeGeometries(parts)!;
}

/** Pañoleta: tapa desde el puente de la nariz hasta el cuello. */
export function buildMask(body: Soup, m: BodyMetrics): THREE.BufferGeometry {
  const h = m.top - m.chin;
  const nose = m.chin + h * 0.36;
  return shell(
    clip(body, (p) => Math.min(nose + (p.z - m.headZ) * 0.25 - p.y, p.y - (m.chin - 0.07), 0.13 - Math.abs(p.x))),
    { smooth: 22, offset: (p) => 0.009 + Math.sin(p.y * 90 + p.x * 40) * 0.0014 },
  );
}
