import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { BoxObstacle } from './types';
import { STAIRS } from './stairs';
import { distant } from './distant';
import { stoneMaterials } from './stone';
import { groundAt, type BuildingStyle as Style, type District, type DistrictLook } from './districts';

type Pieces = Map<string, THREE.Mesh[]>;

export interface CityVisual {
  group: THREE.Group;
  /** Segundos: mueve hojas y pasto. */
  wind: { value: number };
  asphalt: THREE.MeshStandardMaterial;
  /** Manchas y raspones para la pintura de buses y taxis. */
  grime: THREE.Texture;
  /** Esconde la maleza que de lejos no se distingue. */
  view(from: THREE.Vector3): void;
  /** Parte del pasto que se dibuja, de 0 a 1. */
  setGrass(share: number): void;
  dispose(): void;
}

/** Junta por material y por manzana: pocas llamadas de dibujo, y lo que queda a la espalda no se dibuja. */
class Batch {
  private parts = new Map<string, { mat: THREE.MeshStandardMaterial; pos: number[]; nor: number[]; uv: number[]; col: number[]; idx: number[] }>();
  constructor(private pieces: Pieces, private stones: Map<string, THREE.MeshStandardMaterial>) {}

  private slot(mat: THREE.MeshStandardMaterial, m: THREE.Matrix4) {
    const key = `${mat.name}_${Math.round(m.elements[12] / 40)}_${Math.round(m.elements[14] / 40)}`;
    let p = this.parts.get(key);
    if (!p) this.parts.set(key, (p = { mat, pos: [], nor: [], uv: [], col: [], idx: [] }));
    return p;
  }

  private push(geo: THREE.BufferGeometry, mat: THREE.MeshStandardMaterial, m: THREE.Matrix4, tint: THREE.Color) {
    const s = this.slot(mat, m);
    const base = s.pos.length / 3;
    const nm = _n3.getNormalMatrix(m);
    const { position, normal, uv } = geo.attributes;
    for (let i = 0; i < position.count; i++) {
      _v.fromBufferAttribute(position, i).applyMatrix4(m);
      s.pos.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(normal, i).applyMatrix3(nm).normalize();
      s.nor.push(_v.x, _v.y, _v.z);
      s.uv.push(uv.getX(i), uv.getY(i));
      s.col.push(tint.r, tint.g, tint.b);
    }
    const idx = geo.index!;
    for (let i = 0; i < idx.count; i++) s.idx.push(base + idx.getX(i));
  }

  /** `lit`: alguien dejó la luz prendida detrás de ese vidrio. */
  add(name: string, m: THREE.Matrix4, tint = WHITE, only?: string, lit = false) {
    for (const mesh of this.pieces.get(name)!) {
      const own = mesh.material as THREE.MeshStandardMaterial;
      const mat = lit && own.name === 'interior' ? this.lamp(own) : own;
      // El color de la fachada solo pinta el ladrillo; molduras y metal conservan el suyo.
      this.push(mesh.geometry, mat, m, !only || mat.name === only ? tint : WHITE);
    }
  }

  lamp(room: THREE.MeshStandardMaterial) {
    let m = this.stones.get('interior_luz');
    if (!m) {
      m = room.clone();
      m.name = 'interior_luz';
      m.emissive.set('#ffa552');
      m.emissiveMap = null;
      m.emissiveIntensity = 1.15;
      this.stones.set(m.name, m);
    }
    return m;
  }

  /** Caja con la textura a escala real, sin estirarse. */
  box(matName: string, x: number, y: number, z: number, w: number, h: number, d: number, tint = WHITE, metres = 3) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const { position, normal, uv } = geo.attributes;
    for (let i = 0; i < position.count; i++) {
      const px = position.getX(i) + x;
      const py = position.getY(i) + y;
      const pz = position.getZ(i) + z;
      if (Math.abs(normal.getY(i)) > 0.5) uv.setXY(i, px / metres, pz / metres);
      else if (Math.abs(normal.getX(i)) > 0.5) uv.setXY(i, pz / metres, py / metres);
      else uv.setXY(i, px / metres, py / metres);
    }
    this.push(geo, this.material(matName), _m.makeTranslation(x, y, z), tint);
    geo.dispose();
  }

  /** Forma suelta de un solo color. */
  shape(geo: THREE.BufferGeometry, m: THREE.Matrix4, tint: THREE.Color, matName = 'liso') {
    if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]);
    this.push(geo, this.material(matName), m, tint);
    geo.dispose();
  }

  material(name: string): THREE.MeshStandardMaterial {
    const stone = this.stones.get(name);
    if (stone) return stone;
    for (const list of this.pieces.values()) for (const m of list) if ((m.material as THREE.Material).name === name) return m.material as THREE.MeshStandardMaterial;
    throw new Error(`Falta el material ${name} en ciudad.glb`);
  }

  build(group: THREE.Group) {
    for (const p of this.parts.values()) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(p.col, 3));
      geo.setIndex(p.mat.name === 'pasto' ? scatter(p.idx, this.pieces.get('Grass_Common_Tall')![0].geometry.index!.count) : p.idx);
      p.mat.vertexColors = true;
      const mesh = new THREE.Mesh(geo, p.mat);
      mesh.name = `ciudad_${p.mat.name}`;
      mesh.castShadow = SOLID.has(p.mat.name);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
}

/** Desordena las matas, para que dibujar solo una parte ralee parejo en vez de pelar una cuadra. */
function scatter(idx: number[], size: number): number[] {
  const rnd = seeded(7);
  const order = Array.from({ length: idx.length / size }, (_, i) => ({ i, k: rnd() })).sort((a, b) => a.k - b.k);
  return order.flatMap(({ i }) => idx.slice(i * size, (i + 1) * size));
}

const EARTH = new THREE.Color(0.5, 0.4, 0.3);
const MOSS = new THREE.Color(0.42, 0.45, 0.26);
const RED = new THREE.Color('#6e1c1a');
const TILE = new THREE.Color('#7a3a2a');
const OCHRE = new THREE.Color('#d3b98a');
const GLASS = new THREE.Color('#15181b');
const PINE = new THREE.Color(0.62, 0.72, 0.55);
const OXIDE = new THREE.Color(1.7, 0.95, 0.6);
const WHITE = new THREE.Color(1, 1, 1);
const ROOF = new THREE.Color(0.8, 0.42, 0.3);
const PLANK = new THREE.Color('#6b4d30');
const BRONZE = new THREE.Color('#2f352b');
const SAND = new THREE.Color(0.92, 0.88, 0.8);
const PALE = new THREE.Color(1.15, 1.1, 1);
const WOOD = new THREE.Color('#3d2718');
/** Paredes de La Candelaria: color de la cal y, con ella, el del zócalo y las maderas. */
const LIME = [['#efe7d6', '#33544a'], ['#c99a4c', '#6b2a24'], ['#f2ead8', '#7a3a2a'], ['#7f9ea3', '#2c363c'], ['#b9694a', '#33483c'], ['#f2ead8', '#35506b']].map((p) => p.map((c) => new THREE.Color(c)));
/** Hacen sombra los cuerpos; las molduras y ventanas van pegadas a ellos y duplicarían el costo. */
const SOLID = new Set(['ladrillo', 'concreto', 'corteza', 'hojas', 'pino', 'roca', 'muro', 'laja', 'cal', 'sillar']);
const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _n3 = new THREE.Matrix3();
const UP = new THREE.Vector3(0, 1, 0);

const place = (x: number, y: number, z: number, yaw: number, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromAxisAngle(UP, yaw), new THREE.Vector3(sx, sy, sz));

/** Azar repetible: la ciudad es la misma en cada partida. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pinta el ladrillo hacia un color sin borrar su dibujo. */
function paint(color: string | undefined, amount = 0.6): THREE.Color {
  const c = new THREE.Color(color ?? '#8a5a48');
  return new THREE.Color(1, 1, 1).lerp(new THREE.Color(c.r / 0.155, c.g / 0.08, c.b / 0.06), amount);
}

/** Cuántas piezas de 2 m y cuántos pisos de 3 m (más 1 m de cornisa) caben con el menor estiramiento. */
export function facadeGrid(length: number, height: number) {
  const cols = Math.max(1, Math.round(length / 2));
  const floors = Math.max(1, Math.round((height - 1) / 3));
  return { cols, floors, sx: length / (cols * 2), sy: height / (floors * 3 + 1) };
}

const FACES = [
  { yaw: 0, nx: 0, nz: 1 },
  { yaw: Math.PI / 2, nx: 1, nz: 0 },
  { yaw: Math.PI, nx: 0, nz: -1 },
  { yaw: -Math.PI / 2, nx: -1, nz: 0 },
];

const WINDOW = /Window/;
/** `lamps` es otro azar, para que prender ventanas no mueva lo demás de sitio. */
interface FacadeOptions { style: Style; tint: THREE.Color; windows: boolean; door: boolean; rnd: () => number; lamps: () => number }

function facade(b: Batch, ob: { x: number; z: number; w: number; d: number; h: number; y?: number }, face: (typeof FACES)[number], o: FacadeOptions) {
  const length = face.nx ? ob.d : ob.w;
  const { cols, floors, sx, sy } = facadeGrid(length, ob.h);
  const cx = ob.x + (face.nx * ob.w) / 2;
  const cz = ob.z + (face.nz * ob.d) / 2;
  const right = { x: Math.cos(face.yaw), z: -Math.sin(face.yaw) };
  const put = (name: string, col: number, span: number, y: number) => {
    const s = (col + span / 2 - cols / 2) * 2 * sx;
    b.add(name, place(cx + right.x * s, (ob.y ?? 0) + y * sy, cz + right.z * s, face.yaw, sx, sy, 1), o.tint, 'ladrillo', y > 0 && WINDOW.test(name) && o.lamps() < 0.11);
  };
  const doorCol = o.door ? Math.floor(cols / 2) : -1;
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const y = f * 3;
      const open = o.windows && (cols < 3 || (c + f) % 2 === 0 || o.style !== 'colonial');
      if (f === 0 && c === doorCol) {
        put(o.style === 'industrial' ? 'Metal_FirstFloor_Wall' : 'Brick_Plain_3', c, 1, y);
        put('DoorFrame_Wooden', c, 1, y);
        const s = (c + 0.5 - cols / 2) * 2 * sx + 0.62 * sx;
        b.add('Door_1', place(cx + right.x * s, 0, cz + right.z * s, face.yaw, 1.24 * sx, sy, 0.6), OXIDE);
      } else if (o.style === 'comercial') {
        put(f === 0 ? (open ? 'Trim_FirstFloor_Window_001' : 'Trim_FirstFloor_Wall') : open ? 'Trim_Window' : 'Trim_Plain_3', c, 1, y);
      } else if (o.style === 'industrial') {
        if (f === 0) put(open && o.rnd() < 0.7 ? 'Metal_FirstFloor_Window' : 'Metal_FirstFloor_Wall', c, 1, y);
        else if (open && c + 1 < cols) { put('Metal_Window', c, 2, y); c++; }
        else put('Brick_Plain_3', c, 1, y);
      } else {
        put(open ? 'Brick_Window_Trim_Single' : 'Brick_Plain_3', c, 1, y);
      }
      if (open && f > 0 && o.rnd() < 0.16) {
        const s = (c + 0.5 - cols / 2) * 2 * sx;
        b.add('Prop_ACUnit', place(cx + right.x * s + face.nx * 0.05, (ob.y ?? 0) + (y + 0.25) * sy, cz + right.z * s + face.nz * 0.05, face.yaw));
      }
    }
  }
  const cornice = o.style === 'comercial' ? 'Cornice_Trim_Center' : o.style === 'industrial' ? 'Cornice_Metal_Center' : 'Cornice_Brick_Center';
  for (let c = 0; c < cols; c++) put(cornice, c, 1, floors * 3);
}

function building(b: Batch, ob: { x: number; z: number; w: number; d: number; h: number; y?: number; color?: string }, style: Style, faces: number[], door: number, rnd: () => number) {
  const tint = paint(ob.color);
  const y0 = ob.y ?? 0;
  const lamps = seeded(Math.round(ob.x * 71 + ob.z * 131 + ob.h * 7) + 9000);
  // Relleno oscuro detrás de las ventanas y azotea hundida tras la cornisa.
  b.box('concreto', ob.x, y0 + (ob.h - 0.5) / 2, ob.z, ob.w - 0.5, ob.h - 0.5, ob.d - 0.5, new THREE.Color(0.35, 0.34, 0.33));
  // En el borde del mapa, los costados y la espalda son muro liso.
  if (faces.length === 1) {
    // Medio metro atrás de la fachada, para no tapar los vidrios.
    const { nx, nz } = FACES[faces[0]];
    b.box('ladrillo', ob.x - nx * 0.25, y0 + ob.h / 2 - 0.2, ob.z - nz * 0.25, ob.w - 0.02 - Math.abs(nx) * 0.5, ob.h - 0.4, ob.d - 0.02 - Math.abs(nz) * 0.5, tint, 2);
  }
  for (const i of faces) facade(b, ob, FACES[i], { style, tint, windows: true, door: i === door, rnd, lamps });
}

/** Casas del cerro: zócalo de piedra y ventanas de marco rojo por las dos caras. */
function lodgeTrim(b: Batch, ob: BoxObstacle, y: number) {
  const alongX = ob.w > ob.d;
  const long = Math.max(ob.w, ob.d);
  const put = (mat: string, s: number, at: number, tall: number, wide: number, thick: number, tint: THREE.Color) =>
    b.box(mat, ob.x + (alongX ? s : 0), y + at, ob.z + (alongX ? 0 : s), alongX ? wide : thick, tall, alongX ? thick : wide, tint, 2.6);
  put('muro', 0, 0.3, 0.6, long + 0.06, 0.5, new THREE.Color(1.4, 1.35, 1.2));
  const n = Math.floor(long / 3.2);
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) / n - 0.5) * long;
    put('liso', s, 1.75, 1.3, 1.2, 0.48, RED);
    for (const k of [-1, 1]) put('liso', s + k * 0.27, 1.75, 1.1, 0.46, 0.52, GLASS);
  }
}

function walls(b: Batch, ob: BoxObstacle) {
  const y = ob.y ?? 0;
  if (ob.id.startsWith('tronco_')) return;
  if (ob.id.startsWith('cerro_')) {
    const terrace = !ob.id.startsWith('cerro_borde');
    // Las terrazas se sostienen con muros de piedra; los riscos de los lados son tierra y roca.
    if (terrace) b.box('muro', ob.x, ob.h / 2 - 0.15, ob.z, ob.w, ob.h - 0.3, ob.d, WHITE, 2.6);
    // Junto a la carrilera el corte del cerro se sostiene con muro de piedra.
    else if (/borde_f[we]/.test(ob.id)) b.box('muro', ob.x, ob.h / 2 - 0.15, ob.z, ob.w, ob.h - 0.3, ob.d, new THREE.Color(1.1, 1.05, 0.95), 3.4);
    else b.box('concreto', ob.x, ob.h / 2 - 0.15, ob.z, ob.w, ob.h - 0.3, ob.d, EARTH, 4);
    b.box('concreto', ob.x, ob.h - 0.15, ob.z, ob.w + 0.3, 0.3, ob.d + 0.3, MOSS, 5);
    if (terrace) b.box('laja', ob.x, ob.h - 0.14, ob.z + ob.d / 2 - 0.05, ob.w, 0.32, 0.6, WHITE, 3);
    return;
  }
  if (ob.id.startsWith('ladera_')) {
    // El corte de cada calle: muro de contención de piedra, viga de concreto arriba y placa encima.
    b.box('muro', ob.x, ob.h / 2 - 0.15, ob.z, ob.w, ob.h - 0.3, ob.d, new THREE.Color(0.95, 0.88, 0.78), 2.6);
    b.box('concreto', ob.x, ob.h - 0.15, ob.z, ob.w + 0.1, 0.3, ob.d + 0.1, ob.id === 'ladera_ladrillera' ? CLAY : PAVING, 5);
    return;
  }
  if (ob.id.startsWith('lote_')) return hillHouse(b, ob);
  if (ob.id.startsWith('tanque_')) {
    b.shape(new THREE.CylinderGeometry(0.5, 0.56, ob.h - 0.16, 12), place(ob.x, y + ob.h / 2 - 0.08, ob.z, 0), TANK);
    b.shape(new THREE.CylinderGeometry(0.2, 0.52, 0.16, 12), place(ob.x, y + ob.h - 0.08, ob.z, 0), TANK);
    return;
  }
  if (ob.id.startsWith('ladrillos_')) return b.box('ladrillo', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, paint('#b0552f', 0.5), 1.3);
  if (ob.id === 'chimenea') {
    b.box('ladrillo', ob.x, y + 1.2, ob.z, ob.w, 2.4, ob.d, paint('#a04a2c', 0.5), 2);
    b.shape(new THREE.CylinderGeometry(0.85, 1.4, ob.h - 2.4, 14), place(ob.x, y + 2.4 + (ob.h - 2.4) / 2, ob.z, 0), paint('#a04a2c', 0.5), 'ladrillo');
    b.shape(new THREE.CylinderGeometry(1.02, 1.02, 0.5, 14), place(ob.x, y + ob.h - 0.4, ob.z, 0), paint('#70463a', 0.6), 'ladrillo');
    return;
  }
  if (ob.id === 'cab_caida') return;
  if (ob.id.startsWith('cab_')) return b.box('liso', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, RED);
  if (ob.id.startsWith('grada_')) {
    b.box('muro', ob.x, y + ob.h / 2 - 0.08, ob.z, ob.w, ob.h - 0.16, ob.d, WHITE, 2.6);
    b.box('laja', ob.x, y + ob.h - 0.08, ob.z + 0.04, ob.w + 0.1, 0.16, ob.d + 0.08, WHITE, 3);
    return;
  }
  if (ob.id.startsWith('mon_baranda_')) return railing(b, ob);
  if (ob.id.startsWith('casa_')) {
    if (!ob.id.startsWith('casa_ladrillo')) return plaster(b, ob, [0, 1, 2, 3], true);
    building(b, ob, 'colonial', [0, 1, 2, 3], -1, seeded(Math.round(ob.x * 13 + ob.z * 7)));
    b.box('concreto', ob.x, ob.h - 0.06, ob.z, ob.w - 0.02, 0.12, ob.d - 0.02, ROOF, 3);
    return;
  }
  if (/^bas_ca[pt]_/.test(ob.id) || ob.id === 'cap_friso') {
    b.box('sillar', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, SAND, 4);
    if (ob.h > 6) b.box('sillar', ob.x, y + 0.4, ob.z, ob.w + 0.12, 0.8, ob.d + 0.12, PALE, 4);
    // Molduras corridas arriba, para que el muro no termine en seco.
    for (const [up, out, h] of [[ob.h - 0.1, 0.5, 0.2], [ob.h - 0.35, 0.25, 0.3], [ob.h * 0.62, 0.14, 0.16]]) if (ob.h > 6 || out > 0.2) b.box('sillar', ob.x, y + up, ob.z, ob.w + out, h, ob.d + out, PALE, 4);
    if (ob.id === 'bas_cat_arco') cathedralFront(b, ob);
    return;
  }
  if (ob.id.startsWith('cap_col_')) {
    b.box('sillar', ob.x, y + 0.2, ob.z, 1, 0.4, 1, PALE, 4);
    b.shape(new THREE.CylinderGeometry(0.36, 0.44, ob.h - 0.8, 14), place(ob.x, y + ob.h / 2, ob.z, 0), PALE, 'sillar');
    b.box('sillar', ob.x, y + ob.h - 0.2, ob.z, 1.1, 0.4, 1.1, PALE, 4);
    return;
  }
  if (ob.id.startsWith('apt_')) {
    // Cara de afuera con ventanas; por dentro, pañete.
    const face = EDGE[ob.id[4]];
    if (face === undefined) return b.box('cal', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, WHITE, 5);
    const f = FACES[(face + 2) % 4];
    const rnd = seeded(Math.round(ob.x * 17 + ob.z * 5));
    b.box('cal', ob.x - f.nx * 0.17, y + ob.h / 2, ob.z - f.nz * 0.17, ob.w - Math.abs(f.nx) * 0.34, ob.h, ob.d - Math.abs(f.nz) * 0.34, WHITE, 5);
    facade(b, ob, f, { style: 'colonial', tint: paint(ob.color), windows: true, door: false, rnd, lamps: rnd });
    return;
  }
  if (ob.id.startsWith('piso_')) {
    b.box('concreto', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, new THREE.Color(0.75, 0.72, 0.66));
    return;
  }
  if (ob.id.startsWith('clau_') && ob.kind === 'wall') {
    b.box('cal', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, WHITE, 6);
    b.box('liso', ob.x, y + ob.h + 0.06, ob.z, ob.w + 0.24, 0.14, ob.d + 0.24, TILE);
    if (/^clau_(caseta|ermita|fun|sanisidro|taller)/.test(ob.id) && ob.h > 3) lodgeTrim(b, ob, y);
    return;
  }
  if (ob.id.startsWith('fun_')) {
    // Vagón: lata roja abajo, marco crema y el hueco de las ventanas.
    b.box('liso', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, new THREE.Color('#9e2420'));
    b.box('liso', ob.x, y + ob.h, ob.z, ob.w + 0.06, 0.1, ob.d + 0.06, new THREE.Color('#b8ab8c'));
    for (const s of [-1, 1]) b.box('liso', ob.x + (ob.w > ob.d ? s * (ob.w / 2 - 0.06) : 0), y + 1.9, ob.z + (ob.w > ob.d ? 0 : s * (ob.d / 2 - 0.06)), 0.12, 1.7, 0.12, new THREE.Color('#b8ab8c'));
    return;
  }
  if (ob.id.startsWith('tabla_')) return b.box('liso', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, PLANK);
  if (ob.id.startsWith('est_techo')) return b.box('liso', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, RED);
  if (ob.id.startsWith('toldo_')) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('liso', ob.x + sx * (ob.w / 2 - 0.4), y / 2, ob.z + sz * (ob.d / 2 - 0.4), 0.07, y, 0.07, GLASS);
    b.box('liso', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, new THREE.Color(ob.color));
    const [w, d] = [ob.w / 2, ob.d / 2];
    // Faldón: lo que cuelga del borde.
    for (const s of [-1, 1]) {
      b.box('liso', ob.x, y - 0.1, ob.z + s * d, ob.w, 0.28, 0.03, new THREE.Color(ob.color));
      b.box('liso', ob.x + s * w, y - 0.1, ob.z, 0.03, 0.28, ob.d, new THREE.Color(ob.color));
    }
    return;
  }
  if (ob.id === 'bol_pedestal') return statue(b, ob);
  if (ob.id.startsWith('mon_valla_')) {
    b.box('muro', ob.x, y + ob.h / 2 - 0.06, ob.z, ob.w, ob.h - 0.12, ob.d, WHITE, 2.6);
    b.box('laja', ob.x, y + ob.h - 0.06, ob.z, ob.w + 0.16, 0.12, ob.d + 0.16, WHITE, 3);
    return;
  }
  if (ob.id.startsWith('sant_porche_') && ob.h > 1) return b.box('cal', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, OCHRE, 2);
  if (ob.id.startsWith('sant_')) {
    b.box(ob.kind === 'terrace' ? 'laja' : 'cal', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, WHITE, 4);
    if (ob.id === 'sant_tarima' || ob.w < 0.7 || ob.id === 'sant_dintel') return;
    // Zócalo de piedra clara y remate de teja.
    if (!ob.id.startsWith('sant_porche')) b.box('muro', ob.x, y + 0.35, ob.z, ob.w + 0.08, 0.7, ob.d + 0.08, new THREE.Color(1.5, 1.45, 1.3), 2.6);
    else b.box('liso', ob.x, y + ob.h + 0.1, ob.z + 0.1, ob.w + 0.5, 0.2, ob.d + 0.4, TILE);
    return;
  }
  if (ob.kind === 'terrace') {
    b.box('concreto', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, new THREE.Color(0.45, 0.44, 0.4));
    b.box('concreto', ob.x, y + ob.h - 0.06, ob.z, ob.w + 0.12, 0.14, ob.d + 0.12, new THREE.Color(0.68, 0.65, 0.58));
    return;
  }
  if (ob.kind === 'barrier') {
    // Perfil de separador vial: base ancha y cuerpo más angosto.
    const alongX = ob.w > ob.d;
    const slim = (v: number, k: number, thin: boolean) => (thin ? v * k : v);
    b.box('concreto', ob.x, y + 0.14, ob.z, ob.w, 0.28, ob.d, new THREE.Color(0.5, 0.48, 0.45));
    b.box('concreto', ob.x, y + 0.6, ob.z, slim(ob.w, 0.72, !alongX), 0.72, slim(ob.d, 0.72, alongX), new THREE.Color(0.62, 0.6, 0.56));
    b.box('concreto', ob.x, y + ob.h - 0.09, ob.z, slim(ob.w, 0.8, !alongX), 0.18, slim(ob.d, 0.8, alongX), new THREE.Color(1.15, 0.66, 0.14));
    return;
  }
  const shop = /^(farm|tall|lib|pas|gal|chi|tea)_/.test(ob.id);
  if (ob.id.startsWith('tun_') || ob.kind === 'pillar' || ob.id === 'mons_chapel') {
    b.box('concreto', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, ob.id === 'mons_chapel' ? new THREE.Color(1.9, 1.8, 1.6) : new THREE.Color(0.45, 0.47, 0.46));
    return;
  }
  b.box('ladrillo', ob.x, y + ob.h / 2, ob.z, ob.w, ob.h, ob.d, paint(ob.color, shop || ob.id.startsWith('bas_') ? 0.75 : 0.35), 2);
  if (!shop) {
    b.box('concreto', ob.x, y + ob.h + 0.02, ob.z, ob.w + 0.16, 0.18, ob.d + 0.16);
    b.box('concreto', ob.x, y + 0.2, ob.z, ob.w + 0.1, 0.4, ob.d + 0.1, new THREE.Color(0.7, 0.68, 0.64));
  }
  if (/_front_/.test(ob.id)) {
    // Vitrina del local hacia la calle.
    const out = /^(tall|tea)_/.test(ob.id) ? 3 : 1;
    const f = FACES[out];
    const { sx, sy } = facadeGrid(ob.d, ob.h);
    const cols = Math.max(1, Math.round(ob.d / 2));
    for (let c = 0; c < cols; c++) {
      const z = ob.z + (c + 0.5 - cols / 2) * 2 * sx;
      b.add('Trim_FirstFloor_Wall', place(ob.x + f.nx * (ob.w / 2 + 0.01), 0, z, f.yaw, sx, sy, 1));
      b.add('Cornice_Trim_Center', place(ob.x + f.nx * (ob.w / 2 + 0.01), 3 * sy, z, f.yaw, sx, sy, 1));
    }
  }
}

/** Lejos de obstáculos, interiores y agua. */
function freeSpot(d: District, x: number, z: number, margin: number) {
  for (const ob of d.obstacles) if (!ob.id.startsWith('ladera_') && Math.abs(x - ob.x) < ob.w / 2 + margin && Math.abs(z - ob.z) < ob.d / 2 + margin) return false;
  for (const f of d.interiors) if (Math.abs(x - f.x) < f.w / 2 + 0.6 && Math.abs(z - f.z) < f.d / 2 + 0.6) return false;
  const p = d.water;
  return !(p && x > p.minX && x < p.maxX && z > p.minZ && z < p.maxZ);
}

function plants(b: Batch, district: District, rnd: () => number) {
  if (district.look.pines) hillside(b, district, rnd);
  else for (const [i, [x, z, s]] of district.look.trees.entries()) b.add(i % 2 ? 'CommonTree_3' : 'CommonTree_5', place(x, district.look.hill ? groundAt(district, x, z) : 0, z, rnd() * 6.28, s * 0.95, s * (i % 2 ? 0.8 : 1), s * 0.95), OLIVE, 'hojas');
  // La maleza crece donde nadie pisa: al pie de muros, barreras y edificios.
  for (const ob of district.obstacles) {
    if (((ob.y ?? 0) > 0 && !district.look.hill) || STAIRS.test(ob.id) || /bus|taxi|workbench|wardrobe/.test(ob.kind) || /^(farm_counter|tall_bench|tun_pil|lib_shelf|pas_|bas_|cap_|cat_|est_|mesa_gal|gal_|chi_|tea_|apt_|mueble_|ladera_|tabla_|tanque_|cab_|torre_)/.test(ob.id)) continue;
    const per = 2 * (ob.w + ob.d);
    const count = Math.min(14, Math.round(per * 0.32));
    for (let i = 0; i < count; i++) {
      const side = FACES[Math.floor(rnd() * 4)];
      const along = rnd() - 0.5;
      const off = 0.1 + rnd() * 0.45;
      const x = ob.x + side.nx * (ob.w / 2 + off) + (side.nx ? 0 : along * ob.w);
      const z = ob.z + side.nz * (ob.d / 2 + off) + (side.nz ? 0 : along * ob.d);
      if (!freeSpot(district, x, z, 0.02) || Math.hypot(x, z - 10.6) < 3 || district.passages.some((p) => Math.hypot(x - p.x, z - p.z) < 2.4)) continue;
      const y = district.look.hill ? groundAt(district, x, z) : 0;
      const k = rnd();
      const s = 0.7 + rnd() * 0.6;
      // En el patio del refugio alguien arranca las matas grandes.
      if (district.id === 'centro' && k >= 0.72 && Math.abs(x) < 10.8 && z > 12.8 && z < 31.4) continue;
      if (k < 0.72) b.add('Grass_Common_Tall', place(x, y, z, rnd() * 6.28, s * 0.6, s * 0.27, s * 0.6), DRY, 'pasto');
      else if (k < 0.86) b.add('Fern_1', place(x, y, z, rnd() * 6.28, s * 0.13, s * 0.22, s * 0.13), OLIVE, 'planta');
      else if (k < 0.94) b.add('Plant_1_Big', place(x, y, z, rnd() * 6.28, s * 0.25, s * 0.25, s * 0.25), OLIVE, 'planta');
      else if (freeSpot(district, x, z, 0.35)) b.add('Bush_Common', place(x, y, z, rnd() * 6.28, s * 0.7, s * 0.7, s * 0.7), OLIVE, 'hojas');
    }
  }
}

/** Casa de La Candelaria: cal de color, zócalo, ventanas de reja, balcones y alero de teja. */
function plaster(b: Batch, ob: { x: number; z: number; w: number; d: number; h: number }, faces: number[], flat = false) {
  const rnd = seeded(Math.round(ob.x * 71 + ob.z * 131) + 77);
  const [lime, trim] = LIME[Math.floor(rnd() * LIME.length)];
  b.box('cal', ob.x, ob.h / 2, ob.z, ob.w - 0.04, ob.h, ob.d - 0.04, lime, 9);
  b.box('cal', ob.x, 0.45, ob.z, ob.w + 0.04, 0.9, ob.d + 0.04, trim, 9);
  const floors = Math.max(1, Math.round(ob.h / 3.4));
  const tall = ob.h / floors;
  for (const i of faces) {
    const { nx, nz, yaw } = FACES[i];
    const length = nx ? ob.d : ob.w;
    const bays = Math.max(1, Math.round(length / 2.9));
    const at = (mat: string, s: number, up: number, out: number, l: number, h: number, t: number, tint: THREE.Color) =>
      b.box(mat, ob.x + nx * (ob.w / 2 + out) + Math.cos(yaw) * s, up, ob.z + nz * (ob.d / 2 + out) - Math.sin(yaw) * s, nx ? t : l, h, nx ? l : t, tint, 3);
    for (let f = 0; f < floors; f++) for (let k = 0; k < bays; k++) {
      const s = ((k + 0.5) / bays - 0.5) * length;
      const y = f * tall;
      const lit = rnd() < 0.1;
      if (lit) b.lamp(b.material('interior'));
      const door = f ? (k + f) % 2 === 0 : k === Math.floor(bays / 2) && length > 4;
      if (door) {
        at('liso', s, y + 1.25, 0.03, 1.5, 2.5, 0.1, trim);
        at(f && lit ? 'interior_luz' : 'liso', s, y + 1.2, 0.05, 1.2, 2.3, 0.1, f && lit ? WHITE : WOOD);
        at('liso', s, y + 1.2, 0.07, 0.06, 2.3, 0.1, trim);
        if (!f) continue;
        at('liso', s, y + 0.02, 0.4, 2.2, 0.12, 0.8, WOOD);
        at('liso', s, y + 0.98, 0.76, 2.2, 0.07, 0.07, trim);
        for (let r = -5; r <= 5; r++) at('liso', s + r * 0.21, y + 0.52, 0.76, 0.035, 0.9, 0.035, trim);
        for (const e of [-1.07, 1.07]) at('liso', s + e, y + 0.98, 0.4, 0.06, 0.07, 0.76, trim);
      } else {
        at('liso', s, y + 1.65, 0.03, 1.25, 1.6, 0.12, trim);
        at(lit ? 'interior_luz' : 'liso', s, y + 1.65, 0.06, 1, 1.36, 0.1, lit ? WHITE : GLASS);
        for (const r of [-0.33, 0, 0.33]) at('liso', s + r, y + 1.65, 0.13, 0.04, 1.4, 0.04, trim);
        at('liso', s, y + 0.82, 0.12, 1.4, 0.1, 0.3, trim);
      }
    }
  }
  const eave = 0.45;
  if (flat) {
    b.box('concreto', ob.x, ob.h - 0.05, ob.z, ob.w, 0.12, ob.d, ROOF, 3);
    for (const { nx, nz } of FACES) b.box('liso', ob.x + (nx * (ob.w + eave)) / 2, ob.h - 0.02, ob.z + (nz * (ob.d + eave)) / 2, nx ? eave : ob.w + 2 * eave, 0.14, nz ? eave : ob.d, TILE);
    return;
  }
  // Tejado de cuatro aguas.
  const roof = new THREE.BoxGeometry(ob.w + 2 * eave, 1.5, ob.d + 2 * eave).toNonIndexed();
  const p = roof.attributes.position;
  const cut = Math.min(ob.w, ob.d) * 0.45;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, Math.sign(p.getX(i)) * (ob.w / 2 - cut), 0.75, Math.sign(p.getZ(i)) * (ob.d / 2 - cut));
  roof.computeVertexNormals();
  b.shape(roof, place(ob.x, ob.h + 0.75, ob.z, 0), TILE);
}

/** Casa de ladera: bloque a la vista o pañete de color, columnas y placa de concreto, y varillas esperando el otro piso. */
function hillHouse(b: Batch, ob: BoxObstacle) {
  const y = ob.y ?? 0;
  const rnd = seeded(Math.round(ob.x * 71 + ob.z * 131) + 311);
  const [lime, trim] = LIME[Math.floor(rnd() * LIME.length)];
  const bare = rnd() < 0.55;
  b.box(bare ? 'ladrillo' : 'cal', ob.x, y + ob.h / 2, ob.z, ob.w - 0.16, ob.h, ob.d - 0.16, bare ? paint(rnd() < 0.5 ? '#b0603a' : '#9c5434', 0.45) : lime, bare ? 2 : 9);
  b.box('concreto', ob.x, y + ob.h - 0.12, ob.z, ob.w, 0.26, ob.d, PAVING, 3);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [x, z] = [ob.x + sx * (ob.w / 2 - 0.14), ob.z + sz * (ob.d / 2 - 0.14)];
    b.box('concreto', x, y + ob.h / 2, z, 0.28, ob.h, 0.28, PAVING, 3);
    if (bare) for (const k of [-0.07, 0.07]) b.box('liso', x + k, y + ob.h + 0.28, z + k * sx, 0.025, 0.56, 0.025, RUST);
  }
  for (const { nx, nz, yaw } of FACES) {
    const length = nx ? ob.d : ob.w;
    const bays = Math.max(1, Math.round(length / 3));
    const at = (mat: string, s: number, high: number, out: number, l: number, h: number, t: number, tint: THREE.Color) =>
      b.box(mat, ob.x + nx * (ob.w / 2 - 0.08 + out) + Math.cos(yaw) * s, y + high, ob.z + nz * (ob.d / 2 - 0.08 + out) - Math.sin(yaw) * s, nx ? t : l, h, nx ? l : t, tint, 3);
    for (let k = 0; k < bays; k++) {
      const s = ((k + 0.5) / bays - 0.5) * length;
      const lit = rnd() < 0.14;
      if (lit) b.lamp(b.material('interior'));
      if (nz > 0 && k === Math.floor(bays / 2)) {
        at('liso', s, 1.08, 0.03, 1.1, 2.16, 0.08, trim);
        at('liso', s, 1.08, 0.06, 0.06, 2.1, 0.06, GLASS);
        // Teja de zinc sobre la puerta.
        at('liso', s, 2.45, 0.42, 1.9, 0.06, 0.9, ZINC);
      } else if (rnd() < 0.8) {
        at('concreto', s, 1.7, 0.02, 1.3, 1.25, 0.08, PAVING);
        at(lit ? 'interior_luz' : 'liso', s, 1.7, 0.05, 1.06, 1, 0.06, lit ? WHITE : GLASS);
        for (const r of [-0.36, -0.12, 0.12, 0.36]) at('liso', s + r, 1.7, 0.1, 0.03, 1, 0.03, trim);
      }
    }
  }
}
const PAVING = new THREE.Color(0.66, 0.64, 0.6);
const CLAY = new THREE.Color(0.85, 0.52, 0.34);
const RUST = new THREE.Color('#5a3322');
const ZINC = new THREE.Color('#7f8484');
const TANK = new THREE.Color('#23323c');

/** Portada de la Catedral: puertas, rosetón, campanarios y cúpulas de las torres. */
function cathedralFront(b: Batch, arch: BoxObstacle) {
  const x = arch.x - arch.w / 2;
  const z = arch.z;
  const flat = (geo: THREE.BufferGeometry, out: number, up: number, along: number, tint: THREE.Color, mat = 'liso') => b.shape(geo, place(x - out, up, z + along, -Math.PI / 2), tint, mat);
  // Portal.
  for (const s of [-1, 1]) b.box('sillar', x - 0.15, 2.9, z + s * 2.05, 0.5, 4.4, 0.5, PALE, 4);
  b.box('sillar', x - 0.15, 5.3, z, 0.6, 0.5, 5, PALE, 4);
  flat(new THREE.CircleGeometry(1.5, 28), 0.04, 8.1, 0, PALE, 'sillar');
  flat(new THREE.CircleGeometry(1.2, 28), 0.06, 8.1, 0, GLASS);
  for (let i = 0; i < 6; i++) b.shape(new THREE.BoxGeometry(0.07, 2.4, 0.06), new THREE.Matrix4().makeRotationX((i * Math.PI) / 6).setPosition(x - 0.08, 8.1, z), PALE);
  // Frontón entre las torres.
  for (const [w, h, out, tint] of [[4.5, 1.9, 0, PALE], [3.6, 1.35, 0.06, SAND]] as const) {
    const gable = new THREE.Shape([new THREE.Vector2(-w, 0), new THREE.Vector2(w, 0), new THREE.Vector2(0, h)]);
    b.shape(new THREE.ExtrudeGeometry(gable, { depth: 0.6, bevelEnabled: false }), place(x + 0.6 - out, 11.1 + (1.9 - h) / 3, z, -Math.PI / 2), tint, 'sillar');
  }
  for (const s of [-6.4, 6.4]) {
    const cx = x + 1;
    for (const f of FACES) {
      const face = (geo: THREE.BufferGeometry, up: number, out: number, tint: THREE.Color) => b.shape(geo, place(cx + f.nx * (2 + out), up, z + s + f.nz * (2 + out), f.yaw), tint);
      face(new THREE.PlaneGeometry(1.3, 2.4), 13.4, 0.02, GLASS);
      face(new THREE.CircleGeometry(0.65, 14, 0, Math.PI), 14.6, 0.02, GLASS);
      if (f.nx < 0) { face(new THREE.PlaneGeometry(1, 2.2), 7, 0.02, GLASS); face(new THREE.PlaneGeometry(1.5, 3.2), 2.4, 0.02, WOOD); }
    }
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box('sillar', cx + dx * 1.95, 8.5, z + s + dz * 1.95, 0.4, 17, 0.4, PALE, 4);
    b.shape(new THREE.CylinderGeometry(1.7, 1.9, 1.4, 8), place(cx, 17.7, z + s, 0), SAND, 'sillar');
    b.shape(new THREE.SphereGeometry(1.75, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), place(cx, 18.3, z + s, 0, 1, 1.15, 1), TILE);
    b.shape(new THREE.CylinderGeometry(0.3, 0.35, 0.9, 8), place(cx, 20.6, z + s, 0), PALE, 'sillar');
    b.box('liso', cx, 21.6, z + s, 0.1, 1.3, 0.1, BRONZE);
    b.box('liso', cx, 21.8, z + s, 0.1, 0.1, 0.7, BRONZE);
  }
}

/** Bolívar de bronce, de pie y con capa, sobre su pedestal. */
function statue(b: Batch, ob: BoxObstacle) {
  const y = ob.y ?? 0;
  b.box('sillar', ob.x, y + ob.h / 2, ob.z, ob.w - 0.3, ob.h, ob.d - 0.3, PALE, 4);
  for (const [up, w] of [[0.15, 0], [ob.h - 0.12, 0.05]]) b.box('sillar', ob.x, y + up, ob.z, ob.w + w, 0.3, ob.d + w, SAND, 4);
  const top = y + ob.h;
  const part = (geo: THREE.BufferGeometry, dx: number, up: number, dz: number, tilt = 0) =>
    b.shape(geo, new THREE.Matrix4().makeRotationZ(tilt).setPosition(ob.x + dx, top + up, ob.z + dz), BRONZE);
  for (const s of [-1, 1]) part(new THREE.CylinderGeometry(0.15, 0.12, 1.2, 8), s * 0.17, 0.6, s * 0.1);
  part(new THREE.CylinderGeometry(0.36, 0.27, 0.95, 10), 0, 1.6, 0);
  part(new THREE.CylinderGeometry(0.4, 0.62, 1.75, 10, 1, true, 1.9, 2.5), 0, 1.2, -0.05);
  part(new THREE.SphereGeometry(0.2, 10, 8), 0, 2.36, 0.02);
  part(new THREE.CylinderGeometry(0.09, 0.08, 0.85, 8), 0.4, 1.6, 0.1, 0.35);
  part(new THREE.CylinderGeometry(0.09, 0.08, 0.85, 8), -0.42, 1.65, 0.1, -0.45);
  part(new THREE.BoxGeometry(0.05, 1.3, 0.08), 0.56, 0.72, 0.12);
}

/** Baranda roja de hierro. */
function railing(b: Batch, ob: BoxObstacle) {
  const y = ob.y ?? 0;
  const alongX = ob.w > ob.d;
  const length = Math.max(ob.w, ob.d);
  const bar = (s: number, up: number, l: number, h: number, t: number) => b.box('liso', ob.x + (alongX ? s : 0), y + up, ob.z + (alongX ? 0 : s), alongX ? l : t, h, alongX ? t : l, RED);
  bar(0, ob.h - 0.04, length, 0.08, 0.09);
  bar(0, 0.16, length, 0.05, 0.05);
  const n = Math.round(length / 0.22);
  for (let i = 0; i <= n; i++) bar((i / n - 0.5) * length, ob.h / 2, i % 7 ? 0.025 : 0.08, ob.h, i % 7 ? 0.025 : 0.08);
}

/** Casa blanca contra el risco: ventanas de marco rojo, alero de teja y, si es de arcos, base de piedra. */
function house(b: Batch, y: number, wall: number, from: number, to: number, arcade: boolean) {
  const n = wall < 0 ? 1 : -1;
  const x = wall + n * 0.05;
  const mid = (from + to) / 2;
  const long = to - from;
  const out = (matName: string, up: number, z: number, h: number, l: number, off: number, tint: THREE.Color) => b.box(matName, x + n * off, y + up, z, 0.12, h, l, tint, 4);
  out('cal', 3.1, mid, 6.2, long, 0, WHITE);
  if (arcade) out('muro', 0.8, mid, 1.6, long + 0.1, 0.05, new THREE.Color(1.25, 1.2, 1.1));
  else out('muro', 0.2, mid, 0.4, long + 0.1, 0.04, new THREE.Color(1.4, 1.35, 1.2));
  b.box('liso', x + n * 0.35, y + 6.25, mid, 1, 0.16, long + 0.6, TILE);
  b.box('liso', x + n * 0.86, y + 6.12, mid, 0.1, 0.1, long + 0.6, RED);
  const bays = Math.round(long / 3);
  const yaw = n > 0 ? Math.PI / 2 : -Math.PI / 2;
  const window = (up: number, z: number, h: number, l: number) => {
    out('liso', up, z, h, l, 0.06, RED);
    for (const s of [-1, 0, 1]) for (const t of [-0.25, 0.25]) out('liso', up + t * (h - 0.1), z + s * (l - 0.14) * 0.335, h * 0.5 - 0.13, (l - 0.3) / 3, 0.08, GLASS);
  };
  for (let i = 0; i < bays; i++) {
    const z = from + ((i + 0.5) * long) / bays;
    window(4.7, z, 1.2, 1.3);
    if (arcade) {
      const at = (off: number) => place(x + n * off, y + 2.4, z, yaw, 1, 1, 1);
      b.shape(new THREE.CircleGeometry(1.05, 18, 0, Math.PI), at(0.12), RED);
      b.shape(new THREE.CircleGeometry(0.93, 18, 0, Math.PI), at(0.13), GLASS);
      out('liso', 2.05, z, 0.7, 2.1, 0.06, RED);
      out('liso', 2.08, z, 0.64, 1.86, 0.075, GLASS);
      for (const s of [-0.45, 0, 0.45]) out('liso', 2.45, z + s, 1.4, 0.05, 0.085, RED);
    } else if (i % 3 === 1) {
      out('liso', 1.2, z, 2.4, 1.5, 0.06, OCHRE);
      out('liso', 1.1, z, 2.2, 1.15, 0.075, RED);
    } else window(1.7, z, 1.2, 1.5);
  }
}

/** Pinos, rocas al pie de los riscos y maleza regada por las terrazas. */
function hillside(b: Batch, d: District, rnd: () => number) {
  for (const [i, [x, z, s]] of d.look.trees.entries()) b.add(i % 5 === 3 ? 'Pine_4' : 'Pine_5', /* Pine_1 trae tres mil triángulos solo de corteza */ place(x, groundAt(d, x, z), z, rnd() * 6.28, s, s, s), PINE, 'pino');
  const things = d.obstacles.filter((ob) => !/^cerro_(?!cauce)/.test(ob.id));
  const { paved = [], houses = [], wild = [] } = d.look;
  const inside = (x: number, z: number) => wild.some(([x0, x1, z0, z1]) => x > x0 - 0.6 && x < x1 + 0.6 && z > z0 - 2.1 && z < z1 + 2.1);
  for (const [x, from, to, arcade] of houses) house(b, groundAt(d, x * 0.95, (from + to) / 2), x, from, to, arcade);
  const free = (x: number, z: number, m: number) =>
    things.every((ob) => Math.abs(x - ob.x) > ob.w / 2 + m || Math.abs(z - ob.z) > ob.d / 2 + m) &&
    d.interiors.every((f) => Math.abs(x - f.x) > f.w / 2 + m || Math.abs(z - f.z) > f.d / 2 + m) &&
    paved.every(([px, pz, w, dd]) => Math.abs(x - px) > w / 2 + m * 0.5 || Math.abs(z - pz) > dd / 2 + m * 0.5) &&
    houses.every(([hx, from, to]) => Math.abs(x - hx) > 2 || z < from - 1 || z > to + 1) &&
    d.passages.every((p) => Math.hypot(x - p.x, z - p.z) > 2.2 + m);
  for (const ob of d.obstacles) {
    if (!ob.id.startsWith('cerro_borde')) continue;
    for (const f of FACES) {
      const length = f.nx ? ob.d : ob.w;
      // En los costados nuevos, piedras más grandes y más separadas: tapan lo mismo con la mitad.
      const big = Math.abs(ob.x + f.nx * (ob.w / 2)) > 22.5 || Math.abs(ob.z + f.nz * (ob.d / 2)) > 58.5 ? 1.5 : 1;
      for (let s = -length / 2 + 1; s < length / 2; s += (1.7 + rnd() * 1.6) * big) {
        const x = ob.x + (f.nx ? f.nx * (ob.w / 2) : s);
        const z = ob.z + (f.nz ? f.nz * (ob.d / 2) : s);
        const y = groundAt(d, x + f.nx * 0.5, z + f.nz * 0.5);
        // Solo la cara que queda a la vista: hacia adentro del barrio y por encima del piso de al lado.
        if (y >= ob.h - 0.5 || !inside(x + f.nx * 0.5, z + f.nz * 0.5) || !free(x, z, 1.3)) continue;
        for (let up = y; up < Math.min(ob.h - 0.8, y + 7); up += (1.7 + rnd()) * big) {
          const k = (1 + rnd() * 0.7) * big;
          b.add(rnd() < 0.15 ? 'Rock_Medium_1' : 'Rock_Medium_2', place(x - f.nx * (0.55 + rnd() * 0.3), up, z - f.nz * (0.55 + rnd() * 0.3), rnd() * 6.28, k, k, k), STONE);
        }
      }
    }
  }
  // Piedras a los lados de la quebrada.
  for (const ob of d.obstacles) {
    if (!ob.id.startsWith('cerro_cauce')) continue;
    for (const s of [-1, 1]) for (let z = ob.z - ob.d / 2 + 0.6; z < ob.z + ob.d / 2; z += 1.1 + rnd() * 1.5) {
      if (d.obstacles.some((o) => o.id.startsWith('tabla_q') && Math.abs(z - o.z) < 1.6)) continue;
      const k = 0.3 + rnd() * 0.4;
      b.add('Rock_Medium_2', place(ob.x + s * (ob.w / 2 - 0.1), ob.h - 0.1, z, rnd() * 6.28, k, k, k), STONE);
    }
  }
  for (const [x0, x1, z0, z1] of wild) for (let i = 0; i < (x1 - x0) * (z1 - z0) * 0.187; i++) {
    const x = x0 + rnd() * (x1 - x0);
    const z = z0 + rnd() * (z1 - z0);
    if (!free(x, z, 0.3)) continue;
    const y = groundAt(d, x, z);
    const k = rnd();
    const s = 0.7 + rnd() * 0.7;
    const at = (w: number, h: number) => place(x, y, z, rnd() * 6.28, s * w, s * h, s * w);
    if (k < 0.7) b.add('Grass_Common_Tall', at(0.7, 0.32), WILD, 'pasto');
    else if (k < 0.85) b.add('Fern_1', at(0.18, 0.24), OLIVE, 'planta');
    else if (k < 0.93) b.add('Plant_1_Big', at(0.25, 0.25), OLIVE, 'planta');
    else if (free(x, z, 0.8)) b.add('Bush_Common', at(0.7, 0.7), OLIVE, 'hojas');
  }
}
const STONE = new THREE.Color(0.7, 0.66, 0.58);
const WILD = new THREE.Color(0.66, 0.48, 0.3);
const OLIVE = new THREE.Color(0.62, 0.5, 0.42);
const DRY = new THREE.Color(0.72, 0.42, 0.3);

function street(b: Batch, look: DistrictLook, rnd: () => number) {
  for (const [x, z, yaw] of look.sidewalks) {
    b.add('Sidewalk_Straight_3m', place(x, 0.07, z, yaw, 1, 0.5, 1), CURB);
    // Encima del andén del kit: losas y la línea táctil, dejando ver el sardinel.
    const nx = Math.round(Math.sin(yaw));
    const nz = Math.round(Math.cos(yaw));
    const strip = (from: number, to: number, y: number, tint: THREE.Color, metres: number) => {
      const mid = (from + to) / 2;
      b.box('losa', x + nx * mid, y, z + nz * mid, nx ? to - from : 3, 0.012, nz ? to - from : 3, tint, metres);
    };
    strip(-1.5, 1.28, 0.072, WHITE, 3);
    strip(0.35, 0.75, 0.077, TACTILE, 1);
  }
  for (const [x, z] of look.crosswalks) {
    for (const dx of [-5.1, 0, 5.1]) b.add('Decal_Crosswalk', place(x + dx, 0.15 + 0.035, z, Math.PI / 2, 0.75, 1, 0.94), WORN);
  }
  for (const [x, z] of look.manholes) b.add('Prop_ManholeCover', place(x, 0.02, z, rnd() * 6.28));
  for (const [x, z] of look.drains) b.add('Prop_Drain', place(x, 0, z, 0));
  for (const [x, z] of look.bollards) b.add('Prop_Bollard', place(x, 0.05, z, 0, 1.2, 1.1, 1.2));
}
const WORN = new THREE.Color(0.62, 0.6, 0.56);
const CURB = new THREE.Color(0.62, 0.6, 0.56);
const TACTILE = new THREE.Color(1.5, 1.05, 0.3);

/** Sombra de contacto: oscurece el piso al pie de cada cosa, para que nada parezca flotar. */
function contactShadows(d: District): THREE.Mesh {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (const ob of d.obstacles) {
    const base0 = d.look.hill ? (ob.foot ?? ob.y ?? 0) : 0;
    if ((ob.y ?? 0) > base0 + 0.1 || (base0 && ob.foot === undefined && Math.abs(base0 - groundAt(d, ob.x, ob.z)) > 0.1) || STAIRS.test(ob.id) || /^azo_|^cerro|^ladera/.test(ob.id)) continue;
    const y = (d.look.hill ? base0 : groundAt(d, ob.x, ob.z)) + 0.034;
    const reach = Math.min(1.1, 0.35 + (ob.h - (ob.foot ?? 0)) * 0.14);
    const [w, l] = [ob.w / 2 - 0.05, ob.d / 2 - 0.05];
    const base = pos.length / 3;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(ob.x + sx * w, y, ob.z + sz * l, ob.x + sx * (w + reach), y, ob.z + sz * (l + reach));
      col.push(0, 0, 0, 0.62, 0, 0, 0, 0);
    }
    for (let i = 0; i < 4; i++) {
      const a = base + i * 2;
      const c = base + ((i + 1) % 4) * 2;
      idx.push(a, c, a + 1, c, c + 1, a + 1);
    }
    // Debajo de carros y buses, que no llegan al piso.
    if (ob.car || ob.kind === 'workbench') idx.push(base, base + 4, base + 2, base, base + 6, base + 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ name: 'contacto', vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  mesh.name = 'contacto';
  return mesh;
}

/** Hojas y pasto se mecen en la tarjeta gráfica, más cuanto más altos. */
function sway(mat: THREE.MeshStandardMaterial, wind: { value: number }, amount: string) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = wind;
    sh.vertexShader = `uniform float uWind;\n${sh.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float gust = sin(uWind * 1.3 + position.x * 0.35 + position.z * 0.27) + 0.45 * sin(uWind * 3.1 + position.x * 1.7 + position.z);
       transformed.xz += vec2(0.8, 0.5) * gust * ${amount} * max(0.0, position.y);`,
    );
  };
}

/** Hacia dónde da la cara cada borde, según la letra de su nombre. */
const EDGE: Record<string, number> = { n: 0, w: 1, s: 2, e: 3 };

export async function loadCity(district: District, maxAnisotropy: number): Promise<CityVisual> {
  const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/ciudad.glb`);
  const pieces: Pieces = new Map();
  for (const node of gltf.scene.children) {
    const list: THREE.Mesh[] = [];
    node.traverse((o) => { if ((o as THREE.Mesh).isMesh) list.push(o as THREE.Mesh); });
    pieces.set(node.name, list);
  }
  const rnd = seeded(1538);
  const stones = stoneMaterials(district.look.pines ? ['laja', 'muro', 'espiga', 'cal'] : ['losa', 'espiga', 'laja', 'muro', 'cal', 'sillar']);
  const b = new Batch(pieces, stones);
  // Cara que mira al mapa: en el borde es la única que se ve.
  const inner = (x: number, z: number) => (Math.abs(x) > Math.abs(z) ? (x < 0 ? 1 : 3) : z > 0 ? 2 : 0);
  for (const whole of district.obstacles) {
    // Lo que se asienta en la ladera solo se dibuja de su piso para arriba.
    const ob = whole.foot === undefined ? whole : { ...whole, y: whole.foot, h: whole.h - whole.foot };
    const edge = ob.id.startsWith('lin_');
    if (district.look.styles[ob.id] === 'candelaria') plaster(b, ob, edge ? [EDGE[ob.id[4]]] : [0, 1, 2, 3]);
    else if (ob.kind === 'building') building(b, ob, district.look.styles[ob.id] ?? 'colonial', edge ? [EDGE[ob.id[4]]] : [0, 1, 2, 3], edge ? EDGE[ob.id[4]] : ob.id === 'ref_house' ? 2 : ob.x < 0 ? 1 : 3, rnd);
    else if (CITY_KINDS.has(ob.kind) && !ob.id.startsWith('bus_')) walls(b, ob);
  }
  // Dintel: tapa el hueco entre la puerta y el techo.
  for (const door of district.doors) b.box('concreto', door.hingeX, (door.h + 4) / 2, door.hingeZ + door.d / 2, 0.5, 4 - door.h, door.d + 0.1, new THREE.Color(0.62, 0.55, 0.42));
  for (const [x, z, w, d, h, style, color] of district.look.backdrop) {
    building(b, { x, z, w, d, h, color }, style, [inner(x, z)], -1, rnd);
  }
  street(b, district.look, rnd);
  if (district.id === 'centro') b.box('espiga', 0, 0.02, 22, 21.6, 0.04, 18.6, new THREE.Color(0.6, 0.62, 0.6), 2.4);
  for (const [x, z, w, d, stone] of district.look.paved ?? []) b.box(stone, x, (district.look.pines || district.look.hill ? groundAt(district, x, z) : 0) + 0.02, z, w, 0.04, d, WHITE, stone === 'laja' ? 3.4 : stone === 'losa' ? 3 : 2.6);
  plants(b, district, rnd);

  const group = new THREE.Group();
  b.build(group);
  group.add(contactShadows(district));
  const wind = { value: 0 };
  sway(b.material('hojas'), wind, '0.008');
  sway(b.material('pino'), wind, '0.005');
  sway(b.material('planta'), wind, '0.03');
  sway(b.material('pasto'), wind, '0.05');
  const interior = b.material('interior');
  interior.emissive.set(0xffffff);
  interior.emissiveMap = interior.map;
  interior.emissiveIntensity = 0.25;
  interior.roughness = 0.12;
  b.material('moldura').color.set('#cfc8ba');
  b.material('corteza').color.set('#8f8378');
  const decal = b.material('marcas');
  decal.transparent = true;
  decal.depthWrite = false;
  decal.polygonOffset = true;
  decal.polygonOffsetFactor = -2;
  const all = new Set<THREE.MeshStandardMaterial>();
  for (const list of pieces.values()) for (const m of list) all.add(m.material as THREE.MeshStandardMaterial);
  for (const m of stones.values()) all.add(m);
  // De lejos, un pino con la tercera parte de los triángulos se ve igual.
  const pines = (group.children as THREE.Mesh[]).filter((m) => m.name === 'ciudad_pino').map((mesh) => ({ mesh, near: mesh.geometry, far: mesh.geometry }));
  await Promise.all(pines.map(async (p) => { p.near.computeBoundingSphere(); p.near.computeBoundingBox(); p.far = await distant(p.near, 0.35, 0.3); }));
  const textures = new Set<THREE.Texture>();
  for (const m of all) for (const t of [m.map, m.normalMap]) if (t) { t.anisotropy = Math.min(8, maxAnisotropy); textures.add(t); }
  return {
    group,
    wind,
    asphalt: b.material('asfalto'),
    grime: b.material('concreto').map!,
    view(from) {
      for (const m of group.children as THREE.Mesh[]) if ((district.look.pines ? /pasto|planta|adorno|hojas/ : /pasto|planta|adorno/).test(m.name)) m.visible = m.geometry.boundingSphere ? m.geometry.boundingSphere.distanceToPoint(from) < (district.look.pines ? 20 : 32) : true;
      for (const p of pines) p.mesh.geometry = p.near.boundingBox!.distanceToPoint(from) > 24 ? p.far : p.near;
    },
    setGrass(share) {
      const size = pieces.get('Grass_Common_Tall')![0].geometry.index!.count;
      for (const m of group.children as THREE.Mesh[]) if (m.name === 'ciudad_pasto') m.geometry.setDrawRange(0, Math.round((m.geometry.index!.count / size) * share) * size);
    },
    dispose() {
      for (const p of pines) { p.near.dispose(); p.far.dispose(); }
      group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); if (m.name === 'contacto') (m.material as THREE.Material).dispose(); });
      for (const list of pieces.values()) for (const m of list) m.geometry.dispose();
      all.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      group.removeFromParent();
    },
  };
}

/** Obstáculos cuyo cuerpo de cajas se reemplaza por piezas del kit. */
export const CITY_KINDS = new Set(['wall', 'pillar', 'terrace', 'barrier', 'building']);
