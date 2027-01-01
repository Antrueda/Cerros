import { flight } from './stairs';
import { STORY_NOTES, ZIPLINES, getZoneName } from './rules';
import { car, transmilenio } from './traffic';
import type {
  BoxObstacle,
  DistrictId,
  ElectricHazard,
  EnemyType,
  InteractiveDoorDef,
  InteriorFloorDef,
  StoryNoteDef,
  ToxicZone,
  ZiplineDef,
} from './types';
import { CHAPINERO_GROWN, CHAPINERO_INTERIORS, CHAPINERO_LOOT, CHAPINERO_RESIDENTS, chapineroGrownZone } from './chapineroGrande';
import { MON_FLARES, MON_GAPS, MON_GROWN, MON_INTERIORS, MON_LOOT, MON_NEW_TREES, MON_PAVED, MON_RESIDENTS, MON_WILD, cliff, monGrownZone } from './monserrateGrande';
import { BOLIVAR_CROWD, BOLIVAR_INTERIORS, BOLIVAR_LOOT, BOLIVAR_OBSTACLES, BOLIVAR_RESIDENTS, bolivarZone } from './bolivar';
import * as centro from './worldData';
import { GROWN_DOORS, GROWN_FLARES, GROWN_INTERIORS, GROWN_LOOT, GROWN_OBSTACLES, GROWN_RESIDENTS, grownZone } from './centroGrande';

export type BuildingStyle = 'colonial' | 'comercial' | 'industrial' | 'candelaria';
interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number }

/** Puerta a otro barrio. `yaw` es hacia dónde mira; se usa desde el lado abierto. */
export interface Passage {
  to: DistrictId;
  label: string;
  x: number;
  z: number;
  /** Altura del piso, si no está a ras de calle. */
  y?: number;
  yaw: number;
  /** Donde aparece quien llega por aquí, y hacia dónde queda mirando la cámara. */
  arrive: { x: number; z: number; camYaw: number };
  /** El paso es la cabina de un bus: sin marco ni reja, solo la cortina oscura y el letrero. */
  bus?: boolean;
}

/** Lo que solo se ve: no cambia por dónde se camina. */
export interface DistrictLook {
  styles: Record<string, BuildingStyle>;
  /** Manzanas de fondo: x, z, ancho, fondo, alto, estilo, color. */
  backdrop: Array<[number, number, number, number, number, BuildingStyle, string]>;
  /** x, z, tamaño. */
  trees: Array<[number, number, number]>;
  /** Pinos y maleza de monte en vez de árboles de calle. */
  pines?: boolean;
  /** Color del suelo cuando no es asfalto. */
  ground?: string;
  /** Barrio en ladera: lo que se siembra y se pavimenta sigue la altura del suelo. */
  hill?: boolean;
  /** Piso de piedra o ladrillo sobre el monte: x, z, ancho, fondo. */
  /** Franjas donde crece maleza: x0, x1, z0, z1. */
  wild?: Array<[number, number, number, number]>;
  paved?: Array<[x: number, z: number, w: number, d: number, stone: 'laja' | 'espiga' | 'losa']>;
  /** Fachadas blancas de marcos rojos contra el risco: pared en x, de z a z, y si es de arcos sobre piedra. */
  houses?: Array<[x: number, from: number, to: number, arcade: boolean]>;
  /** Niebla de más al pie del cerro; se abre al subir. */
  mist?: number;
  lamps: Array<[number, number]>;
  /** Canecas con fuego en la calle. */
  fires: Array<[number, number]>;
  sidewalks: Array<[x: number, z: number, yaw: number]>;
  crosswalks: Array<[number, number]>;
  manholes: Array<[number, number]>;
  drains: Array<[number, number]>;
  bollards: Array<[number, number]>;
  laneDashes: Array<[number, number]>;
  /** Cerros lejanos: x, z, radio, alto. */
  peaks: Array<[number, number, number, number]>;
  /** Letrero de cada local: centro, hacia dónde mira, ancho, texto y color. */
  signs: Array<{ x: number; y: number; z: number; yaw: number; w: number; text: string; color: string }>;
}

export interface District {
  id: DistrictId;
  name: string;
  obstacles: BoxObstacle[];
  doors: InteractiveDoorDef[];
  interiors: InteriorFloorDef[];
  electric: ElectricHazard[];
  toxic: ToxicZone[];
  loot: centro.LootNodeSeed[];
  notes: StoryNoteDef[];
  ziplines: ZiplineDef[];
  passages: Passage[];
  /** Quiénes viven ahí antes de que llegue nadie. */
  residents: Array<[EnemyType, number, number]>;
  ambush: Array<[EnemyType, number, number]>;
  /** Los que acuden cuando suena el teleférico; a cada estación, los que queden cerca. */
  crowd?: Array<[EnemyType, number, number]>;
  flares: Array<[number, number]>;
  /** Por dónde llega Mateo cuando se le llama, y por dónde se va. En el centro, su puesto junto al portón. */
  guard: { x: number; z: number };
  /** Mesas de trabajo, además del banco del refugio: el punto desde donde se usan. */
  benches: Array<{ x: number; z: number; y?: number }>;
  tunnel: Bounds | null;
  water: Bounds | null;
  zoneAt: (x: number, z: number, y: number) => string;
  look: DistrictLook;
}

const row = (from: number, to: number, step: number) => {
  const out: number[] = [];
  for (let v = from; step < 0 ? v > to : v < to; v += step) out.push(v);
  return out;
};
const notesOf = (id: DistrictId) => STORY_NOTES.filter((n) => (n.district ?? 'centro') === id);
const zipsOf = (id: DistrictId) => ZIPLINES.filter((z) => (z.district ?? 'centro') === id);
const EAST = Math.PI / 2;
const table = (id: string, x: number, z: number, y = 0, turned = false): BoxObstacle => ({ id, x, z, w: turned ? 1.1 : 2.6, d: turned ? 2.6 : 1.1, h: 0.98, y, kind: 'workbench' });

const CENTRO: District = {
  id: 'centro',
  name: 'Centro',
  obstacles: [...centro.WORLD_OBSTACLES, ...GROWN_OBSTACLES, table('mesa_gal_taller', -37.5, 14.5), table('tea_mesa', 64, 58.5)],
  doors: [...centro.INTERACTIVE_DOORS, ...GROWN_DOORS],
  interiors: [...centro.INTERIOR_FLOORS, ...GROWN_INTERIORS],
  electric: centro.ELECTRIC_HAZARDS,
  toxic: centro.TOXIC_ZONES,
  loot: [...centro.LOOT_SEEDS, ...GROWN_LOOT],
  notes: notesOf('centro'),
  ziplines: zipsOf('centro'),
  passages: [{ to: 'chapinero', label: 'Chapinero', x: -23.42, z: -13.4, yaw: EAST, arrive: { x: -21.6, z: -13.4, camYaw: -EAST } },
    { to: 'monserrate', label: 'Monserrate', x: 0, z: -57.58, y: 6.4, yaw: 0, arrive: { x: 0, z: -54.6, camYaw: Math.PI } },
    // Por la puerta del articulado varado en la Estación San Victorino.
    { to: 'bolivar', label: 'Ciudad Bolívar', x: -57.55, z: 4.8, y: 0.6, yaw: Math.PI, bus: true, arrive: { x: -57.95, z: 2.6, camYaw: 0 } }],
  residents: [['errante', -3.85, -7.4], ['errante', 7.2, -7.5], ['chasqueador', -19, -18.5], ['saqueador', 14, -21.4], ...GROWN_RESIDENTS],
  ambush: [['errante', 10, -8], ['chasqueador', -11, -12]],
  flares: [[2.5, -8], [-7.5, -8], [2.5, -17], [-7.5, -15], ...GROWN_FLARES],
  guard: { x: centro.SHELTER_GATE.x - 2, z: centro.SHELTER_GATE.z + 0.9 },
  benches: [{ x: 21, z: -3 }, { x: -37.5, z: 13.1 }, { x: 64, z: 59.9 }],
  tunnel: centro.TUNNEL_BOUNDS,
  water: centro.FLOODED_PARK_BOUNDS,
  zoneAt: (x, z, y) => grownZone(x, z, y) ?? getZoneName(x, z, y),
  look: {
    styles: {
      ref_house: 'colonial', cand_b1: 'candelaria', cand_b3: 'colonial', cand_b4: 'comercial',
      east_b1: 'industrial', east_b3: 'comercial', plaza_b1: 'comercial', plaza_b2: 'colonial',
      sv_b1: 'industrial', sv_b2: 'comercial', sv_b3: 'industrial', jus_palacio: 'comercial', lie_palacio: 'comercial',
      cap_ala_w: 'comercial', cap_ala_e: 'comercial', bar_colegio: 'colonial', sur_b1: 'comercial',
      lin_wa1: 'industrial', lin_wa2: 'comercial', lin_wa4: 'industrial', lin_wb0: 'comercial', lin_wb3: 'industrial', lin_sb1: 'comercial', lin_sb3: 'industrial', lin_sb6: 'comercial',
      mus_casa: 'candelaria', emb_w: 'candelaria', emb_e: 'candelaria', emb_s: 'candelaria',
      ...Object.fromEntries(['lin_ea0', 'lin_ea1', 'lin_ea2', 'lin_ea3', 'lin_ea4', 'lin_nc0', 'lin_nc1'].map((id) => [id, 'candelaria'])),
      lin_eb0: 'comercial', lin_eb2: 'industrial', lin_na1: 'comercial', lin_na3: 'industrial', lin_nb0: 'comercial',
    },
    backdrop: [],
    trees: [
      [-16, 15, 1.1], [15, 22, 1.3], [19, 10, 1.0], [-12, -42, 1.4], [14, -44, 1.3], [-14, -52, 1.5], [15, -52, 1.5],
      [-30, 8, 1.5], [30, -14, 1.45], [-10, 38, 1.3], [12, 38, 1.2], [-9.8, -8, 0.9], [-28, 1, 1.1], [41, 2, 1.3], [-10, -30, 1.0],
      [-53.6, 34, 1.2], [-70, -20, 1.4], [-24, 50, 1.3], [24, 52, 1.2], [-25, 88, 1.3], [25, 88, 1.2], [56.6, 20.6, 0.8], [65, 48.2, 1], [-36, -20, 1.1], [30, 41, 1.1],
    ],
    paved: [[0, 69.5, 48, 32.4, 'losa'], [45.75, 31, 3.5, 40, 'laja'], [52.5, 29.75, 39, 3.5, 'laja'], [59, 19.5, 10, 9, 'espiga'], [57.6, 41.5, 3.2, 20, 'laja'], [65.6, 48, 12.8, 8, 'laja'], [-63, 25, 17, 18, 'losa']],
    fires: [[-13, -12.4], [13, 0], [2.4, -30], [-64.6, 22], [-54, -31], [-12, 61], [11, 80], [48.6, 55.4], [61.6, 46.4], [31, 23]],
    lamps: [[-8.8, 4], [8.8, 4], [-8.8, -10], [8.8, -10], [-8.8, -22], [8.8, -22], [-17, 53], [17, 53], [-22, 68], [22, 78], [-54, 8], [-64.6, -21], [31.6, 30], [49.4, 76]],
    // Andenes a los dos lados de la Séptima, con el bordillo hacia la calzada.
    sidewalks: row(7.5, -30, -3).flatMap((z): Array<[number, number, number]> =>
      z < -3 && z > -23 ? [[-11.2, z, EAST]] : [[-11.2, z, EAST], [11.2, z, -EAST]]),
    crosswalks: [[0, 8.6], [0, -21.8]],
    manholes: [[2.6, 0.5], [-1.2, -17], [6.8, -8], [0.8, -24]],
    drains: [[-8.9, 1.5], [-8.9, -13.5], [8.9, 3], [-8.9, -25]],
    bollards: [6, 4.4, -26, -27.6].flatMap((z): Array<[number, number]> => [[-9.1, z], [9.1, z]]),
    laneDashes: row(8, -31, -6).map((z): [number, number] => [1.2, z]),
    peaks: [[-52, -96, 38, 30], [0, -112, 48, 34], [46, -96, 40, 32], [112, -52, 42, 30], [122, 20, 44, 34], [118, 80, 40, 28]],
    signs: [
      { x: -15.5, y: 3.05, z: 3.5, yaw: EAST, w: 2.6, text: 'FARMACIA', color: '#2f6b47' },
      { x: -33.7, y: 3.3, z: 9, yaw: EAST, w: 3, text: 'GALERÍA', color: '#8a5c16' },
      { x: 44.3, y: 3.05, z: 36.2, yaw: EAST, w: 2.6, text: 'CHICHERÍA', color: '#7c2f28' },
      { x: 51.7, y: 4.4, z: 66, yaw: -EAST, w: 3.2, text: 'TEATRO COLÓN', color: '#7c2f28' },
      { x: -61, y: 3.3, z: 12.4, yaw: 0, w: 3.4, text: 'SAN VICTORINO', color: '#9e2420' },
      { x: 14.5, y: 3.05, z: -3, yaw: -EAST, w: 2.6, text: 'TALLER EL DORADO', color: '#8a5c16' },
    ],
  },
};

const CREMA = '#b89a6a';
const PIEDRA = '#86725a';

const CHAPINERO_OBSTACLES: BoxObstacle[] = [
  // Lo que creció, y las cuadras que antes cerraban el barrio.
  ...CHAPINERO_GROWN,
  { id: 'cua_w1', x: -38, z: 27, w: 8, d: 14, h: 13, kind: 'building', color: '#8a4a36' },
  { id: 'cua_w3', x: -38, z: -1, w: 8, d: 14, h: 16, kind: 'building', color: '#6d4a3c' },
  { id: 'cua_w5', x: -38, z: -29.5, w: 8, d: 15, h: 13, kind: 'building', color: '#7d8a78' },
  { id: 'cua_e1', x: 38, z: 27, w: 8, d: 14, h: 10, kind: 'building', color: '#8f4739' },
  { id: 'cua_e3', x: 38, z: -1, w: 8, d: 14, h: 13, kind: 'building', color: '#a87d43' },
  { id: 'cua_e5', x: 38, z: -29.5, w: 8, d: 15, h: 13, kind: 'building', color: '#8a7d62' },
  { id: 'lin_s1', x: -27, z: 38, w: 22, d: 8, h: 10, kind: 'building', color: '#a8643e' },
  { id: 'lin_s2', x: -11, z: 38, w: 10, d: 8, h: 13, kind: 'building', color: '#8a7d62' },
  { id: 'lin_s3', x: 11, z: 38, w: 10, d: 8, h: 10, kind: 'building', color: '#8f4739' },
  { id: 'lin_s4', x: 27, z: 38, w: 22, d: 8, h: 13, kind: 'building', color: '#6d4a3c' },
  { id: 'cua_n1', x: -21.4, z: -41, w: 25.2, d: 8, h: 10, kind: 'building', color: '#8f4739' },
  { id: 'cua_n2', x: 21.4, z: -41, w: 25.2, d: 8, h: 13, kind: 'building', color: '#a87d43' },
  { id: 'tun_boca', x: 0, z: 35, w: 12.2, d: 2, h: 4.4, kind: 'wall', color: '#454844' },

  // Carrera 13, costado occidental: edificio, callejón, librería, edificio.
  { id: 'chap_b1', x: -14, z: 27.2, w: 11, d: 13.6, h: 10, kind: 'building', color: '#a8643e' },
  { id: 'lib_back', x: -18.3, z: 11, w: 0.65, d: 8.6, h: 4, kind: 'wall', color: '#8f4739' },
  { id: 'lib_north', x: -13.5, z: 6.9, w: 10.2, d: 0.65, h: 4, kind: 'wall', color: '#8f4739' },
  { id: 'lib_south', x: -13.5, z: 15.1, w: 10.2, d: 0.65, h: 4, kind: 'wall', color: '#8f4739' },
  { id: 'lib_front_n', x: -8.8, z: 8.4, w: 0.65, d: 3.2, h: 4, kind: 'wall', color: '#8f4739' },
  { id: 'lib_front_s', x: -8.8, z: 13.6, w: 0.65, d: 3.2, h: 4, kind: 'wall', color: '#8f4739' },
  { id: 'lib_shelf_1', x: -14.6, z: 9.4, w: 4.2, d: 0.6, h: 2.1, kind: 'crate' },
  { id: 'lib_shelf_2', x: -14.6, z: 12.6, w: 4.2, d: 0.6, h: 2.1, kind: 'crate' },
  { id: 'chap_b2', x: -14, z: 1.3, w: 11, d: 10.4, h: 13, kind: 'building', color: '#6d4a3c' },

  // Costado oriental: edificio, pasaje comercial cubierto, azoteas, edificio.
  { id: 'chap_b3', x: 14, z: 31.4, w: 11, d: 5.2, h: 13, kind: 'building', color: '#8a7d62' },
  { id: 'pas_north', x: 16.2, z: 21.6, w: 15.4, d: 0.65, h: 4.1, kind: 'wall', color: CREMA },
  { id: 'pas_south', x: 16.2, z: 28.45, w: 15.4, d: 0.65, h: 4.1, kind: 'wall', color: CREMA },
  { id: 'pas_stall_1', x: 12.4, z: 23, w: 2.6, d: 1, h: 1.05, kind: 'crate', vaultable: true },
  { id: 'pas_stall_2', x: 17.4, z: 26.8, w: 2.6, d: 1, h: 1.05, kind: 'crate', vaultable: true },
  { id: 'pas_bench', x: 21, z: 22.6, w: 2.8, d: 1.2, h: 1.05, kind: 'workbench' },
  ...flight('azo_step', 21.9, 16, 'x-', 5.4, 2.6, 0, 2.8),
  { id: 'azo_sur', x: 13, z: 16, w: 7, d: 6, h: 2.8, y: 0, kind: 'terrace', climbable: true },
  { id: 'azo_puente', x: 13, z: 10.4, w: 2.3, d: 5.2, h: 0.25, y: 2.55, kind: 'terrace', climbable: true },
  { id: 'azo_norte', x: 13, z: 4.6, w: 7, d: 6.4, h: 2.8, y: 0, kind: 'terrace', climbable: true },
  ...flight('azo_n', 21.9, 6, 'x-', 5.4, 2.6, 0, 2.8),
  ...flight('azo_alto_paso', 13, 6.8, 'z-', 2.4, 2.6, 2.8, 1.4),
  { id: 'azo_alto', x: 13, z: 2.9, w: 6, d: 3, h: 4.2, y: 0, kind: 'terrace', climbable: true },
  { id: 'chap_b4', x: 15.5, z: -4.05, w: 8, d: 10.9, h: 10, kind: 'building', color: '#8f4739' },

  // Calzada: bus cruzado, taxis y separadores.
  ...transmilenio('chapinero', 'bus', 3.6, 10.5),
  car('chap_taxi_1', 'logan', -4.2, 23.4, 2),
  car('chap_taxi_2', 'i10', -2.4, 0.6, 1),
  car('chap_moto', 'moto', 7.2, 23, 0, '#2c4f8f'),
  { id: 'chap_sep_1', x: 3.4, z: 25.6, w: 3.6, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },
  { id: 'chap_sep_2', x: -4.2, z: 13.4, w: 3.6, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },
  { id: 'chap_sep_3', x: 3.8, z: -6.4, w: 3.8, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },
  { id: 'chap_sep_4', x: -4.6, z: -8.6, w: 3.8, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },
  { id: 'chap_saco_1', x: -10.6, z: 18, w: 0.95, d: 2.8, h: 1.05, kind: 'barricade', vaultable: true },

  // Parqueadero, detrás de la librería.
  car('parq_logan', 'logan', -30.6, 27, 1, '#c9c6bd'),
  car('parq_i10', 'i10', -24, 29.6, 2, '#2f4f78'),
  car('parq_moto', 'moto', -26.6, 30.6, 2, '#2c4f8f'),
  car('parq_rojo', 'i10', -30.8, 1.6, 3, '#7d2a26'),
  { id: 'parq_caja_1', x: -23.4, z: 14.6, w: 2.2, d: 2.2, h: 1.25, kind: 'crate', climbable: true },
  { id: 'parq_caja_2', x: -31.6, z: 17.6, w: 2.4, d: 2.2, h: 1.25, kind: 'crate', climbable: true },
  { id: 'parq_sep_1', x: -26.5, z: 20.8, w: 3.8, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },
  { id: 'parq_sep_2', x: -26, z: -3.4, w: 3.8, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },

  // Parque de los Hippies, detrás de las azoteas.
  { id: 'hip_jardin_1', x: 28.6, z: 6, w: 4, d: 4, h: 0.6, kind: 'terrace', climbable: true },
  { id: 'hip_jardin_2', x: 27.4, z: -4.4, w: 4.4, d: 3, h: 0.6, kind: 'terrace', climbable: true },
  { id: 'hip_banca_1', x: 24.6, z: 1.4, w: 0.9, d: 2.6, h: 0.72, kind: 'crate', vaultable: true },
  { id: 'hip_banca_2', x: 31.8, z: 0.4, w: 0.9, d: 2.6, h: 0.72, kind: 'crate', vaultable: true },
  { id: 'hip_caja', x: 31.4, z: 29.4, w: 2.4, d: 2.4, h: 1.25, kind: 'crate', climbable: true },
  { id: 'hip_sep', x: 28.4, z: 18.4, w: 3.8, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },

  // Plaza de Lourdes.
  { id: 'lou_fuente', x: 0, z: -20, w: 4.4, d: 4.4, h: 0.65, kind: 'terrace', climbable: true },
  { id: 'lou_jardin_1', x: -13, z: -18, w: 5, d: 4, h: 0.6, kind: 'terrace', climbable: true },
  { id: 'lou_jardin_2', x: 13, z: -18, w: 5, d: 4, h: 0.6, kind: 'terrace', climbable: true },
  { id: 'lou_puesto_1', x: -7.4, z: -27, w: 3.4, d: 1.6, h: 1.1, kind: 'crate', vaultable: true },
  { id: 'lou_puesto_2', x: 8, z: -25.6, w: 3.4, d: 1.6, h: 1.1, kind: 'crate', vaultable: true },
  { id: 'lou_puesto_3', x: 23.6, z: -14.4, w: 1.6, d: 3.4, h: 1.1, kind: 'crate', vaultable: true },
  { id: 'lou_puesto_4', x: -23.8, z: -15, w: 1.6, d: 3.4, h: 1.1, kind: 'crate', vaultable: true },
  car('lou_taxi', 'logan', -25.6, -29, 3),
  car('lou_camion', 'camion', -29.6, -15, 0, '#d3cdbd'),

  // Basílica: escalinata, dos torres y nave a la que se entra.
  ...flight('bas_grada', 0, -30.6, 'z-', 1.4, 10.4, 0, 0.7),
  { id: 'bas_piso', x: 0, z: -45, w: 17.8, d: 26, h: 0.7, kind: 'terrace', climbable: true },
  { id: 'bas_torre_w', x: -7.4, z: -34, w: 4, d: 4, h: 17, kind: 'wall', color: PIEDRA },
  { id: 'bas_torre_e', x: 7.4, z: -34, w: 4, d: 4, h: 17, kind: 'wall', color: PIEDRA },
  { id: 'bas_frente_w', x: -3.7, z: -35.2, w: 3.4, d: 1, h: 11, kind: 'wall', color: PIEDRA },
  { id: 'bas_frente_e', x: 3.7, z: -35.2, w: 3.4, d: 1, h: 11, kind: 'wall', color: PIEDRA },
  { id: 'bas_arco', x: 0, z: -35.2, w: 4, d: 1, h: 6.4, y: 4.6, kind: 'wall', color: PIEDRA },
  { id: 'bas_lado_w', x: -8.4, z: -46.8, w: 0.9, d: 21.7, h: 10, kind: 'wall', color: PIEDRA },
  { id: 'bas_lado_e', x: 8.4, z: -46.8, w: 0.9, d: 21.7, h: 10, kind: 'wall', color: PIEDRA },
  { id: 'bas_fondo', x: 0, z: -57.6, w: 17.7, d: 0.9, h: 10, kind: 'wall', color: PIEDRA },
  { id: 'bas_banca_1', x: -3.9, z: -40, w: 4.4, d: 0.7, h: 0.8, y: 0.7, kind: 'crate', vaultable: true },
  { id: 'bas_banca_2', x: 3.9, z: -40, w: 4.4, d: 0.7, h: 0.8, y: 0.7, kind: 'crate', vaultable: true },
  { id: 'bas_banca_3', x: -3.9, z: -43, w: 4.4, d: 0.7, h: 0.8, y: 0.7, kind: 'crate', vaultable: true },
  { id: 'bas_banca_4', x: 3.9, z: -43, w: 4.4, d: 0.7, h: 0.8, y: 0.7, kind: 'crate', vaultable: true },
  { id: 'bas_banca_5', x: 3.9, z: -46, w: 4.4, d: 0.7, h: 0.8, y: 0.7, kind: 'crate', vaultable: true },
  { id: 'bas_altar', x: 0, z: -54.4, w: 9, d: 4, h: 1.3, kind: 'terrace', climbable: true },
];

function chapineroZone(x: number, z: number, y: number): string {
  if (z < -35.7 && Math.abs(x) < 8.9) return 'Basílica de Lourdes';
  if (z < -10) return 'Plaza de Lourdes';
  if (x > 9 && x < 17 && z > 1 && z < 19.5 && y >= 2.2) return 'Azoteas de Chapinero';
  if (x > 8.4 && x < 24 && z > 21.6 && z < 28.5) return 'Pasaje Chapinero';
  if (x < -8.8 && x > -18.4 && z > 6.9 && z < 15.1) return 'Librería El Zaguán';
  if (x < -8.4 && x > -19.6 && z > 15 && z < 20.5) return 'Callejón de los Grafitis';
  if (x < -19) return 'Parqueadero abandonado';
  if (x > 19.6) return 'Parque de los Hippies';
  if (z > 29) return 'Boca del túnel';
  return 'Carrera 13';
}

const CHAPINERO: District = {
  id: 'chapinero',
  name: 'Chapinero',
  obstacles: [...CHAPINERO_OBSTACLES, table('chap_mesa_gal', -56, 11.5, 0, true), table('chap_mesa_clau', -26, -60.5)],
  doors: [
    { id: 'door_libreria', hingeX: -8.8, hingeZ: 10, w: 0.22, d: 2, h: 2.55, orientation: 'ns', openDir: -1, label: 'Puerta de la librería' },
  ],
  interiors: [
    { id: 'floor_libreria', x: -13.5, z: 11, w: 8.9, d: 7.6, y: 0.04, color: 0x5c4b3a, ceilingY: 4, label: 'Librería El Zaguán' },
    { id: 'floor_pasaje', x: 16.2, z: 25, w: 15.4, d: 6.2, y: 0.04, color: 0x66635a, ceilingY: 4.1, label: 'Pasaje Chapinero' },
    { id: 'floor_basilica', x: 0, z: -46.4, w: 15.9, d: 21.4, y: 0.72, color: 0x6b6257, ceilingY: 10, label: 'Basílica de Lourdes' },
    ...CHAPINERO_INTERIORS,
  ],
  electric: [
    { id: 'elec_carrera13', x: -4.6, z: 18, radius: 1.8, poleX: -6, poleZ: 14 },
    { id: 'elec_lourdes', x: 16, z: -11.6, radius: 1.9, poleX: 19.4, poleZ: -12.6 },
  ],
  toxic: [
    { id: 'spore_parqueadero', x: -27, z: 9, radius: 4.6 },
    { id: 'spore_lourdes', x: 18, z: -27, radius: 4.6 },
  ],
  loot: [
    { id: 'chap_1', x: -7.4, z: 28, items: { wood: 2, scrap: 1 } },
    { id: 'chap_2', x: 7.2, z: 19.6, items: { cloth: 2, alcohol: 1 } },
    { id: 'bus_chap_1', x: 3.2, z: 13.4, y: 0.6, items: { herbs: 1, scrap: 2 } },
    { id: 'bus_chap_cola', x: 3.2, z: 6.5, y: 0.6, rare: true, items: { gunpowder: 2, pistolAmmo: 6, cloth: 2 } },
    { id: 'chap_3', x: 0.6, z: 5, items: { pistolAmmo: 6, scrap: 1 } },
    { id: 'chap_4', x: -17.4, z: 18, items: { herbs: 2, cloth: 1 } },
    { id: 'chap_5', x: -21.6, z: 24, items: { scrap: 3, gunpowder: 1 } },
    { id: 'chap_6', x: -32.4, z: -4, items: { alcohol: 2, wood: 2 } },
    { id: 'chap_7', x: 22.6, z: 31.6, items: { gunpowder: 2, arrows: 3 } },
    { id: 'chap_8', x: 32, z: 11.6, items: { herbs: 3, wood: 1 } },
    { id: 'chap_9', x: 13, z: 10.4, items: { shotgunAmmo: 2, cloth: 1 } },
    { id: 'chap_10', x: -17.6, z: -24, items: { scrap: 2, alcohol: 2 } },
    { id: 'chap_11', x: 28.6, z: -20, items: { wood: 3, gunpowder: 1 } },
    { id: 'chap_12', x: 2.6, z: -14.6, items: { pistolAmmo: 6, herbs: 1 } },
    { id: 'chap_libreria', x: -17, z: 11, rare: true, items: { gunpowder: 3, cloth: 3, scrap: 3, arrows: 5 } },
    { id: 'chap_parqueadero', x: -27, z: 9, rare: true, items: { scrap: 5, gunpowder: 3, shotgunAmmo: 4 } },
    { id: 'chap_azotea', x: 14.8, z: 3.2, y: 4.2, rare: true, items: { arrows: 6, pistolAmmo: 10, alcohol: 3 } },
    { id: 'chap_hippies', x: 28.6, z: 6, y: 0.6, rare: true, items: { herbs: 5, alcohol: 3, cloth: 3 } },
    { id: 'chap_basilica', x: 0, z: -54.8, y: 1.3, rare: true, items: { shotgunAmmo: 6, pistolAmmo: 14, scrap: 5, gunpowder: 4, wood: 4 } },
    ...CHAPINERO_LOOT,
  ],
  notes: notesOf('chapinero'),
  ziplines: zipsOf('chapinero'),
  passages: [{ to: 'centro', label: 'Centro · Refugio', x: 0, z: 33.95, yaw: Math.PI, arrive: { x: 0, z: 31, camYaw: 0 } }],
  residents: [
    ['errante', 3.2, 9.4], ['errante', 0, 14], ['errante', 6.6, -2], ['errante', -28, 23], ['saqueador', 14, 25], ['chasqueador', -11, 12.4],
    ['errante', 26, 1], ['saqueador', 28, 13], ['errante', -10, -22], ['errante', 6, -16], ['saqueador', -1, -28], ['chasqueador', 24, -30],
    ['chasqueador', 0, -44], ['bruto', 1.6, -50],
    ...CHAPINERO_RESIDENTS,
  ],
  ambush: [['errante', -22, 18], ['errante', 21.6, 10.4], ['chasqueador', 0, -13]],
  flares: [[0.4, -12.4], [-20.6, -9], [22.8, 9], [-28, -8], [-44.6, 0], [47, 0]],
  guard: { x: 2.6, z: 31 },
  benches: [{ x: 21, z: 24.1 }, { x: -57.4, z: 11.5 }, { x: -26, z: -59.1 }],
  tunnel: null,
  water: null,
  zoneAt: (x, z, y) => chapineroGrownZone(x, z, y) ?? chapineroZone(x, z, y),
  look: {
    styles: {
      cua_w1: 'comercial', cua_w3: 'industrial', cua_w5: 'comercial',
      cua_e1: 'colonial', cua_e3: 'comercial', cua_e5: 'comercial',
      lin_s1: 'colonial', lin_s2: 'comercial', lin_s3: 'colonial', lin_s4: 'industrial', cua_n1: 'colonial', cua_n2: 'comercial',
      chap_b1: 'comercial', chap_b2: 'industrial', chap_b3: 'comercial', chap_b4: 'colonial',
    },
    backdrop: [],
    trees: [
      [-13, -18, 1.3], [13, -18, 1.35], [28.6, 5, 1.2], [27.2, -4.4, 1.4], [31.6, 23, 1.1], [-31.4, 9.6, 1.1], [-29.6, -22, 1.2],
      [30.4, -27, 1.2], [-21, 5.4, 0.9], [23, -7.6, 1], [-11.4, -11.6, 0.9], [11.6, -30.4, 0.9],
      [50, 5, 1.4], [55.6, -7, 1.3], [52, 16, 1.2], [70, -8, 1.3], [44, 6, 1.1], [68, 19, 1.2], [-42.6, 17, 1.1], [-30.6, -52, 1.2], [-15.6, -60, 1.1], [-64, -58, 1.3], [66, -47, 1.2],
    ],
    fires: [[-5, -28], [14, 24], [4, 4], [-50, -15.2], [-66.2, -40], [60.6, 4], [45.6, -30], [28, -46.6], [-48.2, 7.6]],
    paved: [[57, 4, 30, 36, 'losa'], [-23, -55, 21, 12, 'espiga'], [-54, -15.4, 18, 14, 'losa']],
    lamps: [[-6, 28], [6, 21], [-6, 14], [6, 3], [-6, -4], [-19.4, -12.6], [19.4, -12.6], [-11, -30], [11.4, -28], [-44.8, 3], [-65.4, -22], [-44.6, 24], [46, -4], [61, 10.4], [45.6, -16], [22, -46.4], [-23, -46.8]],
    sidewalks: [
      ...row(32.5, -9, -3).flatMap((z): Array<[number, number, number]> => [[-7, z, EAST], [7, z, -EAST]]),
    ],
    crosswalks: [[0, 29.4], [0, -9.6]],
    manholes: [[1.4, 20.6], [-1.6, 5], [0.8, -4.4], [-20, -20], [22, -22]],
    drains: [[-5.3, 25], [5.3, 1], [-5.3, 6.6]],
    bollards: [-10.6, -8, 8, 10.6, 13.2, -13.2].map((x): [number, number] => [x, -10.6]),
    laneDashes: row(26, -8, -6).map((z): [number, number] => [0, z]),
    peaks: [[122, -40, 40, 36], [124, 16, 42, 40], [112, 70, 38, 30], [92, -114, 40, 38], [-128, -60, 34, 16]],
    signs: [
      { x: -45.7, y: 5.6, z: 3, yaw: EAST, w: 7, text: 'GALERÍAS', color: '#28505a' },
      { x: 56, y: 3.3, z: -17.7, yaw: 0, w: 3.4, text: 'EDIFICIO CALLE 60', color: '#3b352c' },
      { x: -8.42, y: 3.25, z: 11, yaw: EAST, w: 5.2, text: 'LIBRERÍA EL ZAGUÁN', color: '#5a2f26' },
      { x: 8.4, y: 3.7, z: 25, yaw: -EAST, w: 6, text: 'PASAJE CHAPINERO', color: '#28505a' },
      { x: 24.02, y: 3.7, z: 25, yaw: EAST, w: 6, text: 'PASAJE CHAPINERO', color: '#28505a' },
      { x: 0, y: 4.05, z: 33.9, yaw: Math.PI, w: 7, text: 'ESTACIÓN CALLE 63', color: '#8f2c27' },
    ],
  },
};

/** El cerro sube en cuatro terrazas; las gradas van de lado a lado y el teleférico pasa por encima. */
const RISE = 3;
const TIERS: Array<[top: number, from: number, to: number]> = [[3, 8, 26], [6, -10, 8], [9, -28, -10], [12, -58, -28]];
/** Gradas pegadas al borde `z`, de una terraza a la siguiente. */
const stairs = (id: string, x: number, z: number, y: number, w = 4) => flight(`grada_${id}`, x, z + 5, 'z-', 5, w, y, RISE);
/** Un pino de los riscos no puede quedar en el paso que se abrió. */
const offGap = ([x, z]: [number, number, number]) => MON_GAPS.every(([x0, x1, z0, z1]) => x < x0 - 1 || x > x1 + 1 || z < z0 - 1.4 || z > z1 + 1.4);
const MONSERRATE_TREES: Array<[number, number, number]> = [
  // Sobre los riscos que cierran el cerro.
  ...[52, 45, 38, 31, 24, 17, 10, 3, -4, -11, -18, -25, -32, -39, -46, -53].flatMap((z, i): Array<[number, number, number]> => [
    [-25 - (i % 3) * 1.6, z, 0.95 + (i % 4) * 0.12], [25 + ((i + 1) % 3) * 1.6, z - 2, 1.05 + (i % 3) * 0.1],
  ]),
  [-15, 59, 1], [-7, 58.4, 0.8], [8, 58.6, 0.85], [17, 59, 1.05], [-12, -61, 1.1], [0, -60.6, 0.9], [18, -61, 1.1],
  // En el sendero, con tronco que estorba y cubre.
  [-19.4, 22, 1], [-6, 13.4, 0.9], [4.6, 19.8, 1.05], [19, 11, 0.95], [-3.4, -1.6, 1.1], [7, 3.4, 0.9], [19.4, -4, 1], [-19.6, -3.8, 1.05],
  [-5.2, -17, 0.95], [-12, -20.6, 0.9], [-19.4, -24, 1.1], [-6.6, 34, 0.95], [6, 30.6, 0.9], [19.6, 51, 1.1], [-19.4, -47, 1], [19.4, -33, 0.95],
];
const MONSERRATE_OBSTACLES: BoxObstacle[] = [
  ...TIERS.map(([h, a, b], i): BoxObstacle => ({ id: `cerro_${i + 1}`, x: 0, z: (a + b) / 2, w: 44, d: b - a, h, kind: 'terrace', climbable: true })),
  ...stairs('1', 15, 26, 0), ...stairs('2', -16, 8, 3), ...stairs('3', 15, -10, 6), ...stairs('4', 8, -28, 9, 14),
  // Riscos: tan altos que ni trepando se salta al otro lado.
  ...cliff('sur', -31, 31, 56, 63, 8),
  ...[-31, 22].flatMap((x) => [...cliff(`b${x}`, x, x + 9, 26, 56, 8), ...TIERS.flatMap(([h, a, b], i) => cliff(`${i}${x}`, x, x + 9, a, b, i === 3 ? 18 : h + RISE + 5))]),
  ...cliff('norte', -31, 31, -65, -58, 18),
  ...MON_GROWN,
  ...MONSERRATE_TREES.filter(([x, z]) => Math.abs(x) < 21 && Math.abs(z) < 56).map(([x, z], i): BoxObstacle => ({ id: `tronco_${i}`, x, z, w: 0.5, d: 0.5, h: 4, y: tierAt(z), kind: 'pillar' })),

  // Estación de abajo.
  ...[[-18.2, 37], [-9.8, 37], [-18.2, 45], [-9.8, 45]].map(([x, z], i): BoxObstacle => ({ id: `est_col_${i}`, x, z, w: 0.5, d: 0.5, h: 4.7, kind: 'pillar' })),
  { id: 'est_fondo', x: -14, z: 45, w: 8, d: 0.4, h: 4.7, kind: 'wall', color: '#c9bfa6' },
  { id: 'est_taquilla', x: -7.6, z: 41, w: 1, d: 3, h: 1.1, kind: 'crate', vaultable: true },
  // Estación de la cima.
  ...[[-18.2, -29], [-9.8, -29], [-18.2, -36], [-9.8, -36]].map(([x, z], i): BoxObstacle => ({ id: `cima_col_${i}`, x, z, w: 0.5, d: 0.5, h: 4.7, y: 12, kind: 'pillar' })),
  { id: 'cima_fondo', x: -14, z: -36, w: 8, d: 0.4, h: 4.7, y: 12, kind: 'wall', color: '#c9bfa6' },
  { id: 'torre_cable_1', x: -14, z: 17, w: 1, d: 1, h: 11, y: 3, kind: 'pillar' },
  { id: 'torre_cable_2', x: -14, z: -19, w: 1, d: 1, h: 8.3, y: 9, kind: 'pillar' },

  // Atajos: una caja al pie de cada risco deja trepar sin pasar por las gradas.
  { id: 'atajo_1', x: -2, z: 27, w: 2, d: 1.6, h: 1.2, kind: 'crate', climbable: true },
  { id: 'atajo_2', x: 10, z: 9, w: 2, d: 1.6, h: 1.2, y: 3, kind: 'crate', climbable: true },
  { id: 'atajo_3', x: -10, z: -9, w: 2, d: 1.6, h: 1.2, y: 6, kind: 'crate', climbable: true },
  { id: 'atajo_4', x: 18, z: -27, w: 2, d: 1.6, h: 1.2, y: 9, kind: 'crate', climbable: true },

  // Plazoleta y puestos de comida.
  car('mon_taxi', 'i10', 11, 46.6, 2),
  car('mon_buseta', 'micruss', -13.4, 51.4, 1, '#c9c2ae'),
  car('mon_moto_1', 'moto', 15.2, 45.4, 0, '#2c4f8f'),
  car('mon_moto_2', 'moto', 16.6, 45.6, 0, '#2c4f8f'),
  { id: 'mon_valla_1', x: 5.4, z: 38.6, w: 3.4, d: 0.7, h: 1, kind: 'barrier', vaultable: true },
  { id: 'mon_valla_2', x: 10.4, z: 34.6, w: 3.4, d: 0.7, h: 1, kind: 'barrier', vaultable: true },
  { id: 'puesto_1', x: 18.4, z: 41, w: 1.1, d: 3, h: 1.05, kind: 'crate', vaultable: true },
  { id: 'puesto_2', x: 9, z: 15.4, w: 3, d: 1.1, h: 1.05, y: 3, kind: 'crate', vaultable: true },
  { id: 'puesto_3', x: -1.6, z: 22.6, w: 3, d: 1.1, h: 1.05, y: 3, kind: 'crate', vaultable: true },
  { id: 'puesto_4', x: 2.6, z: -14.2, w: 3, d: 1.1, h: 1.05, y: 9, kind: 'crate', vaultable: true },
  { id: 'puesto_5', x: -3, z: -22.4, w: 3, d: 1.1, h: 1.05, y: 9, kind: 'crate', vaultable: true },
  { id: 'puesto_6', x: -7.4, z: -17, w: 1.1, d: 3, h: 1.05, y: 9, kind: 'crate', vaultable: true },
  { id: 'mon_banco', x: 11.6, z: -14, w: 2.6, d: 1.1, h: 0.95, y: 9, kind: 'workbench' },
  // Vía crucis entre la niebla.
  ...[[-9, 3], [0.6, -5.6], [11, -2.4]].map(([x, z], i): BoxObstacle => ({ id: `mon_cruz_${i}`, x, z, w: 1.2, d: 0.8, h: 0.9, y: 6, kind: 'pillar', vaultable: true })),
  { id: 'mon_valla_3', x: 6.4, z: -7, w: 3.4, d: 0.7, h: 1, y: 6, kind: 'barrier', vaultable: true },
  { id: 'mon_valla_4', x: -12, z: -4.6, w: 3.4, d: 0.7, h: 1, y: 6, kind: 'barrier', vaultable: true },

  // Mirador: baranda sobre la ciudad, abierta en las gradas.
  { id: 'mon_baranda_1', x: -4.1, z: -28.5, w: 9.4, d: 0.4, h: 1, y: 12, kind: 'barrier', vaultable: true },
  { id: 'mon_baranda_2', x: 18.6, z: -28.5, w: 6.4, d: 0.4, h: 1, y: 12, kind: 'barrier', vaultable: true },
  // Santuario.
  { id: 'sant_oeste', x: 1, z: -46, w: 0.6, d: 18, h: 8, y: 12, kind: 'pillar' },
  { id: 'sant_este', x: 15, z: -46, w: 0.6, d: 18, h: 8, y: 12, kind: 'pillar' },
  { id: 'sant_norte', x: 8, z: -55, w: 14.6, d: 0.6, h: 8, y: 12, kind: 'pillar' },
  { id: 'sant_frente_1', x: 3.6, z: -37, w: 5.2, d: 0.6, h: 8, y: 12, kind: 'pillar' },
  { id: 'sant_frente_2', x: 12.4, z: -37, w: 5.2, d: 0.6, h: 8, y: 12, kind: 'pillar' },
  { id: 'sant_dintel', x: 8, z: -37, w: 3.6, d: 0.6, h: 4.4, y: 15.6, kind: 'pillar' },
  // Pórtico de la entrada: dos columnas, dos machones y la losa del techo.
  ...[5.6, 10.4].map((x, i): BoxObstacle => ({ id: `sant_porche_${i}`, x, z: -33.2, w: 0.8, d: 0.8, h: 4.8, y: 12, kind: 'pillar' })),
  ...[1.7, 14.3].map((x, i): BoxObstacle => ({ id: `sant_machon_${i}`, x, z: -33.2, w: 2, d: 0.8, h: 4.8, y: 12, kind: 'pillar' })),
  { id: 'sant_porche_techo', x: 8, z: -34.8, w: 15.2, d: 4, h: 0.5, y: 16.8, kind: 'pillar' },
  { id: 'sant_torre', x: -0.9, z: -38.4, w: 3, d: 3, h: 13, y: 12, kind: 'pillar' },
  { id: 'sant_tarima', x: 8, z: -52.4, w: 13, d: 4.2, h: 12.5, kind: 'terrace' },
  { id: 'sant_altar', x: 8, z: -53, w: 3.4, d: 1, h: 1, y: 12.5, kind: 'crate', vaultable: true },
  ...[-41, -44, -47].flatMap((z, i) => [4.4, 11.6].map((x, j): BoxObstacle => ({ id: `sant_banca_${i}${j}`, x, z, w: 4, d: 0.7, h: 0.8, y: 12, kind: 'crate', vaultable: true }))),
];

/** Altura del cerro a lo largo del sendero. */
function tierAt(z: number): number {
  return TIERS.find(([, a, b]) => z >= a && z < b)?.[0] ?? 0;
}

function monserrateZone(x: number, z: number, y: number): string {
  if (y >= 11.4) return x > 0.6 && x < 15.4 && z < -36.6 ? 'Santuario de Monserrate' : z > -37 && x < -9 ? 'Estación de la cima' : 'Mirador de Monserrate';
  if (z < -10) return 'Puestos de la cima';
  if (z < 8) return 'Vía crucis';
  if (z < 26) return 'Sendero de las gradas';
  return x < -6 ? 'Estación del teleférico' : 'Plazoleta de Monserrate';
}

const MONSERRATE: District = {
  id: 'monserrate',
  name: 'Monserrate',
  obstacles: [...MONSERRATE_OBSTACLES, table('mon_mesa_est', -17.5, 46), table('mon_mesa_fun', 41, -21.4, 12, true)],
  doors: [],
  interiors: [
    { id: 'floor_estacion', x: -14, z: 41, w: 9, d: 9, y: 0.04, color: 0x77705f, ceilingY: 4.8, label: 'Estación del teleférico' },
    { id: 'floor_cima', x: -14, z: -32.4, w: 9, d: 8, y: 12.04, color: 0x77705f, ceilingY: 16.8, label: 'Estación de la cima' },
    { id: 'floor_santuario', x: 8, z: -46, w: 13.4, d: 17.4, y: 12.04, color: 0x8a7a62, ceilingY: 20, label: 'Santuario de Monserrate' },
    ...MON_INTERIORS,
  ],
  electric: [],
  toxic: [{ id: 'spore_viacrucis', x: -4.6, z: 2.4, radius: 3.4 }, { id: 'spore_cima', x: -17, z: -52, radius: 3.6 }],
  loot: [
    { id: 'mon_1', x: -17, z: 43, items: { scrap: 3, cloth: 1 } },
    { id: 'mon_2', x: 19.8, z: 41, items: { alcohol: 2, herbs: 1 } },
    { id: 'mon_3', x: 13.2, z: 48.4, items: { scrap: 2, pistolAmmo: 6 } },
    { id: 'mon_4', x: 9, z: 13.8, y: 3, items: { wood: 2, cloth: 2 } },
    { id: 'mon_5', x: -18.6, z: 15, y: 3, items: { herbs: 3 } },
    { id: 'mon_6', x: 18.6, z: 3, y: 6, items: { gunpowder: 2, arrows: 3 } },
    { id: 'mon_7', x: 0.6, z: -8, y: 6, items: { herbs: 2, alcohol: 1 } },
    { id: 'mon_8', x: -3, z: -24, y: 9, items: { shotgunAmmo: 3, scrap: 1 } },
    { id: 'mon_9', x: 2.6, z: -12, y: 9, items: { alcohol: 2, cloth: 2 } },
    { id: 'mon_10', x: 18, z: -40, y: 12, items: { wood: 3, scrap: 2 } },
    { id: 'mon_viacrucis', x: -4.6, z: 2.4, y: 6, rare: true, items: { herbs: 5, alcohol: 3, gunpowder: 2 } },
    { id: 'mon_saqueadores', x: 18.6, z: -20, y: 9, rare: true, items: { shotgunAmmo: 6, pistolAmmo: 10, scrap: 3 } },
    { id: 'mon_cima', x: -17, z: -52, y: 12, rare: true, items: { arrows: 8, wood: 4, cloth: 3 } },
    { id: 'mon_altar', x: 12.6, z: -52.6, y: 12.5, rare: true, items: { pistolAmmo: 14, shotgunAmmo: 6, gunpowder: 5, scrap: 5, alcohol: 3 } },
    ...MON_LOOT,
  ],
  notes: notesOf('monserrate'),
  ziplines: zipsOf('monserrate'),
  passages: [{ to: 'centro', label: 'Centro · Refugio', x: 0, z: 55.95, yaw: Math.PI, arrive: { x: 0, z: 53, camYaw: 0 } }],
  residents: [
    ['errante', 7, 41], ['errante', 16, 33.5],
    ['errante', 3, 12], ['errante', -9, 20], ['chasqueador', 16, 20],
    ['chasqueador', -9, -2], ['errante', 5, 0], ['errante', 14, 5],
    ['saqueador', 5, -21], ['saqueador', 13, -17], ['saqueador', -8, -13.6],
    ['errante', -4, -33], ['errante', 18, -46], ['chasqueador', -8, -46],
    ['chasqueador', 8, -43], ['bruto', 8, -49],
    ...MON_RESIDENTS,
  ],
  ambush: [['errante', 12, 22], ['chasqueador', -8, 11], ['errante', 0, -2]],
  flares: [[0, 44], [12, 12], [-14, 1], [12, -30.6], ...MON_FLARES],
  crowd: [['errante', -4, -39], ['errante', -2, -34.5], ['chasqueador', -8, -47.5], ['errante', -7, -43]],
  guard: { x: 2.6, z: 52.6 },
  benches: [{ x: 11.6, z: -12.7, y: 9 }, { x: -17.5, z: 47.4 }, { x: 42.4, z: -21.4, y: 12 }],
  tunnel: null,
  water: null,
  zoneAt: (x, z, y) => monGrownZone(x, z, y) ?? monserrateZone(x, z, y),
  look: {
    styles: {},
    // La ciudad que se ve desde el mirador.
    backdrop: row(-84, 85, 14).flatMap((x, i) => [76, 94, 114].map((z, j): DistrictLook['backdrop'][number] => {
      const k = (i * 7 + j * 5) % 11;
      return [x + (k % 3) * 2, z + (k % 4), 10, 10, [10, 16, 22, 13, 28, 10, 19, 13, 34, 16, 22][k], k % 3 === 0 ? 'industrial' : 'comercial', ['#6d4a3c', '#8a7d62', '#a8643e', '#70463a'][k % 4]];
    })),
    trees: [...MONSERRATE_TREES.filter(offGap), ...MON_NEW_TREES],
    pines: true,
    ground: '#adb38b',
    paved: [
      [0, 46, 6, 19, 'laja'], [6, 34, 22, 6, 'laja'], [-7.6, 41, 9.2, 4, 'laja'],
      [15, 22.6, 4.6, 6.8, 'laja'], [-0.4, 17.4, 35.4, 3.8, 'laja'], [-16, 14.4, 4.6, 2.8, 'laja'],
      [-16, 5, 4.6, 6, 'laja'], [-0.5, 0.4, 35.6, 3.6, 'laja'], [15, -3.2, 4.6, 3.6, 'laja'],
      [-14, -19, 16, 18, 'espiga'], [8, -19, 28, 18, 'laja'],
      [6.5, -32.5, 31, 9, 'laja'], [-14, -38.6, 10, 3.6, 'laja'], [18.6, -47.4, 6.6, 20.8, 'espiga'],
      ...MON_PAVED,
    ],
    wild: [[-21.5, 21.5, -56, 56], ...MON_WILD],
    houses: [[-22, -27.4, -11, false], [22, -26, -11, true], [22, -55, -38, false], [58, -92, -62, false]],
    mist: 0.013,
    fires: [[-15, 18], [10, -15], [6, -32], [-37, 52], [-20, -82.4], [16, -76.4], [36.4, -58.6]],
    lamps: [[-6.4, 47], [12, 30], [-12, 12], [19, -6.6], [-0.6, -24.6], [-6.6, -30.4], [18.6, -36],
      [-33, 36.4], [-32.4, 21], [-56, 7], [-32.6, -13], [-51.4, -46], [38, 42], [54, 48], [38.6, -30], [35, -45.6], [-4, -76.6], [-27.6, -76.6], [16, -82.6], [27, -84]],
    sidewalks: [], crosswalks: [], manholes: [], drains: [], bollards: [], laneDashes: [],
    peaks: [[-92, -30, 52, 62], [-96, 40, 44, 40], [96, -44, 54, 70], [98, 30, 44, 44], [-34, -134, 56, 74], [40, -136, 56, 82]],
    signs: [
      { x: 45.2, y: 3.5, z: 38.06, yaw: 0, w: 4.6, text: 'FUNICULAR', color: '#8f2c27' },
      { x: 45.2, y: 15.4, z: -28.06, yaw: Math.PI, w: 4.6, text: 'FUNICULAR', color: '#8f2c27' },
      { x: 45, y: 15.3, z: -41.94, yaw: 0, w: 5, text: 'CASA SAN ISIDRO', color: '#6e1c1a' },
      { x: 17.94, y: 15, z: -69.4, yaw: -EAST, w: 3, text: 'TALLER', color: '#2f6b47' },
      { x: -48.94, y: 2.9, z: 51.2, yaw: EAST, w: 3, text: 'GUARDABOSQUES', color: '#2f6b47' },
      { x: -9.4, y: 4.2, z: 41, yaw: EAST, w: 5, text: 'TELEFÉRICO', color: '#8f2c27' },
      { x: 9, y: 5.75, z: 15.98, yaw: 0, w: 2.8, text: 'TAMALES Y CHOCOLATE', color: '#8a5c16' },
      { x: 2.6, y: 11.75, z: -13.62, yaw: 0, w: 2.8, text: 'OBLEAS · FRITANGA', color: '#2f6b47' },
      { x: -9.4, y: 16.2, z: -32.4, yaw: EAST, w: 5, text: 'TELEFÉRICO', color: '#8f2c27' },
    ],
  },
};

const BOLIVAR: District = {
  id: 'bolivar',
  name: 'Ciudad Bolívar',
  obstacles: [...BOLIVAR_OBSTACLES, table('cbo_mesa_portal', -4, 92), table('cbo_mesa_manitas', 26, 32.4, 7)],
  doors: [],
  interiors: BOLIVAR_INTERIORS,
  electric: [],
  toxic: [{ id: 'spore_horno', x: 78.6, z: -13, radius: 3 }],
  loot: BOLIVAR_LOOT,
  notes: notesOf('bolivar'),
  ziplines: zipsOf('bolivar'),
  passages: [{ to: 'centro', label: 'Centro · Refugio', x: 26, z: 97.95, yaw: Math.PI, arrive: { x: 26, z: 95, camYaw: 0 } }],
  residents: BOLIVAR_RESIDENTS,
  ambush: [['errante', 2, 58], ['chasqueador', -6, 30], ['errante', 14, -2]],
  flares: [[20, 92], [26, 58], [20, 30], [14, -20], [30, -48], [0, -64], [76, 16]],
  crowd: BOLIVAR_CROWD,
  guard: { x: 29, z: 94.6 },
  benches: [{ x: -4, z: 90.6 }, { x: 26, z: 31, y: 7 }],
  tunnel: null,
  water: null,
  zoneAt: bolivarZone,
  look: {
    styles: {},
    hill: true,
    // La sabana que se ve desde el mirador, al norte y abajo.
    backdrop: row(-84, 85, 14).map((x, i): DistrictLook['backdrop'][number] => [x + (i % 3) * 2, 118 + (i % 4) * 3, 10, 10, [10, 16, 13, 22, 10, 19, 13, 28, 16][i % 9], i % 3 ? 'comercial' : 'industrial', ['#6d4a3c', '#8a7d62', '#a8643e', '#70463a'][i % 4]]),
    trees: [[-54, 86, 1.1], [3, 95, 1], [-56, 50, 0.9], [30, 60.4, 0.8], [56, 31, 0.9], [57, -2, 0.8], [3, -50, 0.8], [-54, -66, 1.1], [56, -66, 1.1], [-44, -90, 1.3], [2, -92, 1.1], [54, -90, 1.2], [70, 31.4, 1]],
    paved: [
      [0, 73, 118, 4, 'losa'], [-17, 91, 26, 9, 'losa'], [0, 58, 118, 5, 'losa'], [0, 29.4, 118, 5, 'losa'], [0, 0, 118, 5, 'losa'], [0, -31, 118, 5, 'losa'],
      [0, -61, 82, 7, 'losa'], [-17, -65, 16, 7, 'espiga'], [21, -72, 34, 6, 'espiga'], [64, 18, 9, 6, 'losa'],
    ],
    fires: [[-27, 89], [20.6, 55], [-3, 27], [12, -15], [-20, -32], [-26, -64], [70, 14]],
    lamps: [[-28, 74], [4, 84], [32, 86], [-26, 58], [14, 59], [27, 47], [-28, 28], [14, 15], [46, 24], [-26, 0], [30, 1], [-28, -31], [20, -33], [44, -30], [-30, -63], [6, -70], [36, -71], [70, 4]],
    sidewalks: [], crosswalks: [], manholes: [[2, 73], [-46, 88]], drains: [], bollards: [], laneDashes: [],
    peaks: [[-112, -40, 44, 46], [-60, -138, 56, 58], [20, -142, 60, 66], [112, -96, 50, 52], [-116, 40, 40, 30], [138, 10, 44, 38]],
    signs: [
      { x: -17, y: 4.2, z: 86.25, yaw: 0, w: 5.4, text: 'PORTAL TUNAL', color: '#9e2420' },
      { x: -17, y: 12.7, z: 27.5, yaw: 0, w: 4.4, text: 'MANITAS', color: '#9e2420' },
      { x: -17, y: 23.2, z: -67.9, yaw: 0, w: 6.4, text: 'MIRADOR DEL PARAÍSO', color: '#9e2420' },
      { x: 0.6, y: 6.5, z: 55.06, yaw: 0, w: 2.4, text: 'LA ESQUINA', color: '#2f6b47' },
      { x: 35, y: 10.2, z: 28.06, yaw: 0, w: 4, text: 'SUPERCADE', color: '#35506b' },
      { x: 21, y: 21, z: -74.94, yaw: 0, w: 7.4, text: 'MUSEO DE LA CIUDAD AUTOCONSTRUIDA', color: '#8a5c16' },
      { x: 83.7, y: 10.6, z: -9.94, yaw: 0, w: 4, text: 'LADRILLERA', color: '#7c2f28' },
    ],
  },
};

export const DISTRICTS: Record<DistrictId, District> = { centro: CENTRO, chapinero: CHAPINERO, monserrate: MONSERRATE, bolivar: BOLIVAR };

/** Altura del suelo firme en un punto: la terraza más alta que lo cubre. */
export function groundAt(d: District, x: number, z: number): number {
  return d.obstacles.reduce((top, ob) => (ob.kind === 'terrace' && !ob.y && Math.abs(x - ob.x) <= ob.w / 2 && Math.abs(z - ob.z) <= ob.d / 2 ? Math.max(top, ob.h) : top), 0);
}
