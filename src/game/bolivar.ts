import { edge, stall, wall } from './manzanas';
import { lodge } from './monserrateGrande';
import { flight } from './stairs';
import { car, transmilenio } from './traffic';
import type { BoxObstacle, EnemyType, InteriorFloorDef, ZiplineDef } from './types';
import type { LootNodeSeed } from './worldData';

/**
 * Ciudad Bolívar: seis calles escalonadas, cada una 3,5 m más alta que la de abajo.
 * Una casa mide lo mismo que ese desnivel, así que el techo de la hilera pegada al corte es la orilla de la calle de arriba.
 */
export const STEP = 3.5;
/** Altura, borde de arriba (z menor) y borde de abajo de cada calle. */
const STREETS: Array<[top: number, from: number, to: number]> = [[3.5, 34, 62], [7, 4, 34], [10.5, -26, 4], [14, -56, -26], [17.5, -96, -56]];
const [JUAN, MANITAS, ESCALERAS, PARAISO, MIRADOR] = STREETS.map(([h]) => h);
/** Por aquí pasa el cable: las hileras de casas le dejan el corredor libre. */
const CABLE_X = -17;

const box = (id: string, x0: number, x1: number, z0: number, z1: number, h: number, extra: Partial<BoxObstacle> = {}): BoxObstacle =>
  ({ id, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h, kind: 'terrace', ...extra });
const up = (y: number, list: BoxObstacle[]) => list.map((o) => ({ ...o, y: (o.y ?? 0) + y }));
/** Casa de ladrillo maciza, con azotea por la que se camina. */
const house = (id: string, x0: number, x1: number, z0: number, z1: number, foot: number): BoxObstacle => box(`lote_${id}`, x0, x1, z0, z1, foot + STEP, { foot, climbable: true });
/** Cuadras que cierran el barrio, asentadas en la calle que les toca. */
const rim = (side: 'n' | 's' | 'e' | 'w', id: string, face: number, from: number, to: number, foot: number, heights: number[]) =>
  edge(side, id, face, from, to, heights).map((o) => ({ ...o, foot, h: o.h + foot }));
const tank = (id: string, x: number, z: number, roof: number): BoxObstacle => ({ id: `tanque_${id}`, x, z, w: 1.1, d: 1.1, y: roof, h: 1.25, kind: 'pillar', vaultable: true });
const crate = (id: string, x: number, z: number, y: number, h = 1.25): BoxObstacle => ({ id, x, z, w: 1.7, d: 1.7, y, h, kind: 'crate', climbable: true });
const bricks = (id: string, x: number, z: number, turned = false): BoxObstacle => ({ id: `ladrillos_${id}`, x, z, w: turned ? 1 : 2.6, d: turned ? 2.6 : 1, y: MANITAS, h: 1.05, kind: 'barrier', vaultable: true });

/** Hileras pegadas al corte: borde de la calle de arriba, piso y tramos en x. Los huecos son para escaleras, cable y tirolesas. */
const ROWS: Array<[z: number, foot: number, spans: Array<[number, number]>]> = [
  [62, 0, [[-58, -50], [-49, -41], [-40, -32], [-8, 0], [1, 9], [10, 17], [27, 35], [36, 44], [45, 52], [53, 59]]],
  [34, JUAN, [[-58, -53], [-52, -44], [-43, -36], [-34.6, -26], [-8, 3], [13, 20], [21.4, 29], [30, 37], [38, 44], [51, 59]]],
  [4, MANITAS, [[-58, -53], [-52, -44], [-43, -36], [-34.6, -26], [-8, 0], [1.4, 9], [10, 17], [27, 35], [36, 43], [51, 59]]],
  [-26, ESCALERAS, [[-52, -44], [-43, -36], [-34.6, -26], [-8, 3], [13, 21], [22, 30], [31.4, 38], [39, 47], [48, 59]]],
  [-56, PARAISO, [[-58, -53], [-52, -44], [-43, -36], [-34.6, -26], [-8, -1], [0.4, 9], [10, 17], [27, 35], [36, 43], [44, 51], [52, 59]]],
];
/** Segunda hilera del occidente, la ruta de los techos: se trepa por la caja y se cruza por la tabla. */
const BLOCKS: Array<[number, number]> = [[-50, -43], [-41, -34], [-32, -26]];
const ROOFTOPS: Array<[z: number, foot: number, crateX: number, planks: number[]]> = [
  [34, JUAN, -47, [-30, -47.4]], [4, MANITAS, -29, [-47.4]], [-26, ESCALERAS, -47, [-30]], [-56, PARAISO, -29, [-47.4, -38.4]],
];

/** Andén alto de TransMilenio con su techo, a lo largo de z. */
const platform = (k: string, x: number, z0: number, z1: number): BoxObstacle[] => [
  box(`est_anden_${k}`, x - 2, x + 2, z0, z1, 0.875, { climbable: true }),
  ...flight(`gr_port${k}`, x, z1 + 1.2, 'z-', 1.2, 3.6, 0, 0.875),
  box(`est_techo_${k}`, x - 2.5, x + 2.5, z0 + 1, z1 - 1, 0.25, { y: 3.6 }),
  ...[z0 + 2, (z0 + z1) / 2, z1 - 2].map((z, i): BoxObstacle => ({ id: `est_col_${k}${i}`, x: x - 1.6, z, w: 0.3, d: 0.3, y: 0.875, h: 2.75, kind: 'pillar' })),
];

/** Estación del cable: cuatro columnas y, donde la línea termina, el muro del fondo. */
const station = (id: string, z0: number, z1: number, y: number, back?: number): BoxObstacle[] => [
  ...[CABLE_X - 6.4, CABLE_X + 6.4].flatMap((x, i) => [z0 + 0.5, z1 - 0.5].map((z, k): BoxObstacle => ({ id: `cab_col_${id}${i}${k}`, x, z, w: 0.6, d: 0.6, y, h: 4.9, kind: 'pillar' }))),
  ...(back === undefined ? [] : [wall(`cab_fondo_${id}`, CABLE_X - 6.4, CABLE_X + 6.4, back - 0.2, back + 0.2, 4.9, '#9e2420', y)]),
];
/** Torres del cable: z, suelo y altura a la que pasa el piso de la cabina. */
const LOW: Array<[number, number]> = [[60, 8], [36, 10.5]];
const HIGH: Array<[number, number]> = [[2, 13.5], [-26.6, 18], [-54, 21.5]];
const streetAt = (z: number) => STREETS.find(([, a, b]) => z >= a && z < b)?.[0] ?? 0;

const ROOM = 3.6;
export const MUSEUM_ROOF = MIRADOR + 4.2;

export const BOLIVAR_OBSTACLES: BoxObstacle[] = [
  ...STREETS.map(([h, a, b], i) => box(`ladera_${i}`, -60, 60, a, b, h)),
  ...ROWS.flatMap(([z, foot, spans], r) => spans.map(([a, b], i) => house(`${r}${i}`, a, b, z, z + 9, foot))),
  // Escaleras del barrio, una por calle, alternadas.
  ...flight('gr_lada', 22, 69, 'z-', 7, 8, 0, STEP),
  ...flight('gr_ladb', 8, 41, 'z-', 7, 8, JUAN, STEP),
  ...flight('gr_ladc', 22, 11, 'z-', 7, 8, MANITAS, STEP),
  ...flight('gr_ladd', 8, -19, 'z-', 7, 8, ESCALERAS, STEP),
  ...flight('gr_lade', 22, -49, 'z-', 7, 8, PARAISO, STEP),

  // Los techos.
  ...ROOFTOPS.flatMap(([z, foot, crateX, planks], r) => [
    ...BLOCKS.map(([a, b], i) => house(`t${r}${i}`, a, b, z + 13, z + 20, foot)),
    crate(`techo_caja_${r}`, crateX, z + 20.95, foot),
    ...planks.map((x, i) => box(`tabla_l${r}${i}`, x - 0.6, x + 0.6, z + 8.7, z + 13.3, 0.2, { y: foot + STEP - 0.2, climbable: true })),
    tank(`${r}a`, -36, z + 18.4, foot + STEP), tank(`${r}b`, -41.2, z + 2, foot + STEP),
  ]),

  // Bordes.
  ...rim('s', 'p', 98, -60, 60, 0, [10, 13, 10, 7, 10, 13, 10]),
  ...rim('w', 'p', -60, 62, 98, 0, [10, 13]), ...rim('e', 'p', 60, 62, 98, 0, [13, 10]),
  ...STREETS.flatMap(([h, a, b], i) => rim('w', `l${i}`, -60, a, b, h, i === 4 ? [6, 9, 6] : [9, 6])),
  ...rim('e', 'j', 60, 34, 62, JUAN, [9, 6]),
  ...rim('e', 'm', 60, 4, 14, MANITAS, [7]), ...rim('e', 'n', 60, 22, 34, MANITAS, [9]),
  ...rim('e', 'q', 60, -26, -13.5, ESCALERAS, [7]), ...rim('e', 'r', 60, -6.5, 4, ESCALERAS, [6]),
  ...rim('e', 's', 60, -56, -26, PARAISO, [6, 9]), ...rim('e', 't', 60, -96, -56, MIRADOR, [6, 9, 6]),
  ...rim('n', 'm', -96, -60, 60, MIRADOR, [6, 9, 6, 6, 9, 6, 9]),

  // === PORTAL TUNAL ===
  ...platform('a', 36, 74, 92), ...platform('b', 11, 74, 92),
  ...transmilenio('tunal_a', 'dual', 39.45, 83), ...transmilenio('tunal_b', 'bus', 14.45, 83),
  ...transmilenio('tunal_c', 'bus', 50, 84, true),
  ...station('tunal', 74, 86, 0, 86),
  car('por_buseta', 'micruss', -37, 88, 1, '#3c6e4e'), car('por_taxi', 'logan', -50, 80, 0), car('por_moto', 'moto', -29, 78, 0, '#2c4f8f'),
  { id: 'por_valla_1', x: 24, z: 86, w: 3.6, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },
  { id: 'por_valla_2', x: 2, z: 79, w: 0.9, d: 3.6, h: 1.05, kind: 'barrier', vaultable: true },
  { id: 'por_valla_3', x: -42, z: 76, w: 3.6, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },

  // === JUAN PABLO II ===
  // La estación que se cayó: columnas partidas y los fierros del techo.
  ...up(JUAN, [
    ...[[-23.4, 44, 3], [-10.6, 44, 1.4], [-23.4, 52, 0.9], [-10.6, 52, 3.4]].map(([x, z, h], i): BoxObstacle => ({ id: `cab_rota_${i}`, x, z, w: 0.6, d: 0.6, h, kind: 'pillar' })),
    { id: 'cab_caida', x: -17.6, z: 47.4, w: 3.2, d: 2.1, h: 1.9, kind: 'pillar', climbable: true },
    ...stall('jua_1', 6.6, 46.6, '#b08430'), ...stall('jua_2', 12.4, 46.6, '#7c2f28'), ...stall('jua_3', 18.2, 46.6, '#3f5c47'),
    car('jua_camion', 'camion', 23.6, 52, 0, '#6d7f8a'), car('jua_i10', 'i10', -4, 58.6, 1, '#c9c6bd'),
    { id: 'jua_valla', x: 10.6, z: 57, w: 0.9, d: 3.6, h: 1.05, kind: 'barrier', vaultable: true },
  ]),
  ...lodge('tienda', [-7, 2, 47, 55], JUAN, ROOM, [['s', -4, -1.2], ['e', 49.5, 52]]),
  { id: 'mueble_tienda', x: -3.4, z: 49.2, w: 4.4, d: 0.8, y: JUAN, h: 1.05, kind: 'crate', vaultable: true },

  // === MANITAS ===
  ...station('manitas', 13, 27, MANITAS),
  ...lodge('supercade', [28, 42, 17, 28], MANITAS, ROOM, [['s', 33.4, 36.6], ['w', 20, 23]]),
  ...up(MANITAS, [
    ...[[32, 21], [38, 21], [32, 24.8], [38.4, 24.8]].map(([x, z], i): BoxObstacle => ({ id: `mueble_cade_${i}`, x, z, w: 3, d: 0.9, h: 1, kind: 'crate', vaultable: true })),
    car('man_logan', 'logan', 4, 29.6, 1, '#2f4f78'), car('man_taxi', 'i10', 52.6, 26, 0), car('man_moto', 'moto', 24.6, 21, 0, '#7d2a26'),
    { id: 'man_valla_1', x: 13.4, z: 24, w: 0.9, d: 3.6, h: 1.05, kind: 'barrier', vaultable: true },
    { id: 'man_valla_2', x: -2, z: 19, w: 3.6, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },
  ]),

  // === LAS ESCALERAS ===
  ...lodge('casa', [-7, 2, -14, -6], ESCALERAS, ROOM, [['s', -4, -1.2], ['e', -11.4, -9]]),
  { id: 'mueble_casa', x: -5.2, z: -12.4, w: 2.2, d: 1.1, y: ESCALERAS, h: 0.85, kind: 'crate', vaultable: true },
  ...([[13, 19], [24, 30], [39.6, 44], [52, 58]] as Array<[number, number]>).map(([a, b], i) => house(`e${i}`, a, b, -12, -5.6, ESCALERAS)),
  // La casa sin puerta ni plancha: se entra por el techo de al lado y se sale trepando la caja.
  house('rojas_n', 31.6, 38, -12, -11.2, ESCALERAS), house('rojas_s', 31.6, 38, -6.4, -5.6, ESCALERAS),
  house('rojas_w', 31.6, 32.4, -11.2, -6.4, ESCALERAS), house('rojas_e', 37.2, 38, -11.2, -6.4, ESCALERAS),
  crate('rojas_caja', 33.3, -10.3, ESCALERAS),
  ...up(ESCALERAS, [
    car('esc_moto', 'moto', 10.4, -4, 1, '#4b5c49'),
    { id: 'esc_valla_1', x: 21.4, z: -9, w: 3.2, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },
    { id: 'esc_valla_2', x: 6, z: -1, w: 0.9, d: 3.6, h: 1.05, kind: 'barrier', vaultable: true },
  ]),
  crate('esc_caja', 27, -4.7, ESCALERAS),

  // === EL PARAÍSO ===
  ...([[-7, 1], [3, 10], [12, 18], [27, 34], [36, 43], [51.4, 58]] as Array<[number, number]>).map(([a, b], i) => house(`p${i}`, a, b, -43, -36.4, PARAISO)),
  ...up(PARAISO, [
    car('par_buseta', 'micruss', 38, -31, 1, '#8a5c16'), car('par_logan', 'logan', 1, -31, 1, '#7d2a26'),
    { id: 'par_valla_1', x: 22.6, z: -38, w: 3.6, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },
    { id: 'par_valla_2', x: 24, z: -30, w: 0.9, d: 3.6, h: 1.05, kind: 'barrier', vaultable: true },
  ]),
  crate('par_caja', 6, -35.5, PARAISO),

  // === MIRADOR ===
  ...station('mirador', -76.4, -68.4, MIRADOR, -76),
  ...lodge('museo', [8, 34, -90, -75], MIRADOR, 3.83, [['s', 19, 23], ['w', -84, -81]]),
  ...flight('gr_museo', 42.4, -82, 'x-', 8, 2.4, MIRADOR, 4.2),
  // Plataforma del mirador, de donde sale la tirolesa larga.
  box('mir_plataforma', 42, 52, -70, -59, MIRADOR + STEP, { foot: MIRADOR, climbable: true }),
  ...flight('gr_mir', 35, -65, 'x+', 7, 3, MIRADOR, STEP),
  ...up(MIRADOR, [
    ...[14, 20, 28].map((x, i): BoxObstacle => ({ id: `mueble_museo_${i}`, x, z: -86, w: 2, d: 1, h: 1, kind: 'crate', vaultable: true })),
    { id: 'mueble_museo_3', x: 28, z: -79, w: 1, d: 3, h: 1, kind: 'crate', vaultable: true },
    ...stall('mir_1', -32, -68, '#35506b'), ...stall('mir_2', -39, -68, '#b05a2c'), ...stall('mir_3', -46, -68, '#4f7a3f'),
    { id: 'mir_valla_1', x: 4, z: -66, w: 3.6, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },
    { id: 'mir_valla_2', x: 14, z: -61, w: 3.6, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },
  ]),

  // === LA LADRILLERA ===
  box('ladera_ladrillera', 60, 96, -26, 34, MANITAS),
  ...rim('n', 'x', -26, 60, 104, MANITAS, [7, 6, 9]), ...rim('s', 'x', 34, 60, 104, MANITAS, [6, 9, 7]), ...rim('e', 'x', 96, -26, 34, MANITAS, [6, 9, 6, 7]),
  ...flight('gr_ladf', 67, -10, 'x-', 7, 6, MANITAS, STEP),
  ...lodge('horno', [75, 93, -21, -10], MANITAS, 4, [['s', 82, 85.4], ['w', -17, -14]]),
  { id: 'chimenea', x: 85, z: 2, w: 3, d: 3, y: MANITAS, h: 19, kind: 'pillar' },
  ...[[80, -17.6], [87.6, -17.6]].map(([x, z], i) => bricks(`h${i}`, x, z)),
  bricks('1', 73, 8), bricks('2', 78, 13), bricks('3', 90, 10, true), bricks('4', 74, 21, true), bricks('5', 84, 24), bricks('6', 91, 22), bricks('7', 78, -4),
  ...up(MANITAS, [car('lad_camion', 'camion', 72.4, 28, 1, '#8a5c16')]),
  crate('lad_caja', 90.6, 28.6, MANITAS),

  // Torres del cable.
  ...[...LOW, ...HIGH].map(([z, floor], i): BoxObstacle => ({ id: `torre_cable_${i}`, x: CABLE_X, z, w: 1, d: 1, y: streetAt(z), h: floor + 3.9 - streetAt(z), kind: 'pillar' })),
];

const room = (id: string, [x0, x1, z0, z1]: number[], y: number, tall: number, color: number, label: string): InteriorFloorDef =>
  ({ id: `floor_${id}`, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, y: y + 0.04, color, ceilingY: y + tall, label });
export const BOLIVAR_INTERIORS: InteriorFloorDef[] = [
  room('cab_tunal', [-24, -10, 74, 86], 0, 4.9, 0x77705f, 'Portal Tunal · TransMiCable'),
  room('cab_manitas', [-24, -10, 13, 27], MANITAS, 4.9, 0x77705f, 'Estación Manitas'),
  room('cab_mirador', [-24, -10, -76.4, -68.4], MIRADOR, 4.9, 0x77705f, 'Estación Mirador del Paraíso'),
  room('tienda', [-7, 2, 47, 55], JUAN, ROOM, 0x8a7a62, 'Tienda La Esquina'),
  room('supercade', [28, 42, 17, 28], MANITAS, ROOM, 0x8a8a84, 'SuperCADE Manitas'),
  room('casa', [-7, 2, -14, -6], ESCALERAS, ROOM, 0x8a5a3c, 'Casa de la familia Rojas'),
  room('museo', [8, 34, -90, -75], MIRADOR, 3.83, 0x8a8a84, 'Museo de la Ciudad Autoconstruida'),
  room('horno', [75, 93, -21, -10], MANITAS, 4, 0x6b4a3a, 'Horno de La Ladrillera'),
];

const leg = (rope: string, name: string, from: { z: number; y: number }, to: { z: number; y: number }, towers: Array<[number, number]>, needs: number[], seconds: number, where: [string, string]): ZiplineDef[] =>
  ([[from, to, towers, where[1]], [to, from, [...towers].reverse(), where[0]]] as const).map(([a, b, t, label], i) => ({
    id: `cable_${name}_${i ? 'baja' : 'sube'}`, district: 'bolivar', label: `TransMiCable a ${label}${i ? '' : ' (el ruido atrae infectados)'}`,
    startX: CABLE_X, startY: a.y, startZ: a.z, endX: CABLE_X, endY: b.y, endZ: b.z,
    cabin: { rope, towers: t, seconds, needs },
  }));
export const BOLIVAR_LINES: ZiplineDef[] = [
  ...leg('bajo', 'bajo', { z: 80, y: 0 }, { z: 24, y: MANITAS }, LOW, [0, 1], 11, ['Portal Tunal', 'Manitas']),
  ...leg('alto', 'alto', { z: 16, y: MANITAS }, { z: -70, y: MIRADOR }, HIGH, [2], 15, ['Manitas', 'Mirador del Paraíso']),
  { id: 'zip_mirador', district: 'bolivar', label: 'Tirolesa a la cancha', startX: 47, startY: MIRADOR + STEP, startZ: -60, endX: 47, endY: JUAN, endZ: 59 },
  { id: 'zip_techos', district: 'bolivar', label: 'Tirolesa a Las Escaleras', startX: -55.4, startY: MIRADOR, startZ: -48, endX: -55.4, endY: ESCALERAS, endZ: -2 },
];

export const BOLIVAR_LOOT: LootNodeSeed[] = [
  { id: 'cbo_portal_bus', x: 38.9, z: 80, y: 0.6, items: { scrap: 3, cloth: 2 } },
  { id: 'cbo_portal_patio', x: -54, z: 92, items: { scrap: 2, pistolAmmo: 6 } },
  { id: 'cbo_tienda', x: 0.2, z: 48.6, y: JUAN, items: { alcohol: 3, herbs: 2 } },
  { id: 'cbo_cancha', x: 54, z: 46, y: JUAN, items: { cloth: 3, wood: 1 } },
  { id: 'cbo_cade', x: 40.4, z: 18.6, y: MANITAS, items: { pistolAmmo: 8, scrap: 2 } },
  { id: 'cbo_techo_manitas', x: -38, z: 20, y: MANITAS + STEP, items: { arrows: 5, wood: 2 } },
  { id: 'cbo_casa', x: 0.6, z: -12.6, y: ESCALERAS, items: { cloth: 2, herbs: 2, alcohol: 1 } },
  { id: 'cbo_techo_paraiso', x: -38, z: -40, y: PARAISO + STEP, items: { arrows: 4, scrap: 2 } },
  { id: 'cbo_paraiso', x: 46, z: -31, y: PARAISO, items: { wood: 3, shotgunAmmo: 2 } },
  { id: 'ropa_obra', x: 36, z: -7.8, y: ESCALERAS, rare: true, garment: 'obra', items: {} },
  { id: 'cbo_horno', x: 90.8, z: -19, y: MANITAS, rare: true, items: { gunpowder: 7, shotgunAmmo: 8, scrap: 3 } },
  { id: 'cbo_museo', x: 12, z: -80, y: MIRADOR, items: { cloth: 2, alcohol: 2 } },
  { id: 'cbo_terraza', x: 12, z: -86, y: MUSEUM_ROOF, rare: true, items: { pistolAmmo: 18, shotgunAmmo: 6, arrows: 6, gunpowder: 4 } },
];

export const BOLIVAR_RESIDENTS: Array<[EnemyType, number, number]> = [
  ['errante', 6, 88], ['errante', 30, 74], ['errante', -34, 80],
  ['errante', -14, 45.4], ['errante', 34, 50], ['chasqueador', -4, 52], ['errante', -20.6, 55], ['chasqueador', -12.6, 54.6],
  ['errante', 16, 29], ['chasqueador', 36, 23], ['errante', 46, 20], ['saqueador', 22, 16],
  ['errante', 21, -2], ['errante', 8, -10], ['chasqueador', -2, -10],
  ['errante', 14, -31], ['errante', 30, -32], ['saqueador', 24, -45],
  ['saqueador', -36, -74], ['saqueador', 2, -80], ['errante', 24, -66], ['chasqueador', 24, -82],
  ['bruto', 84, -15], ['errante', 80, 18],
  // En los techos: dos vigías que vinieron de afuera y cuatro Trepadores.
  ['saqueador', -46, 20], ['saqueador', -29, -9.5],
  ['trepador', -46, -9], ['trepador', 16, -9], ['trepador', 31, -39.6], ['trepador', -46, -40],
];
/** Lo que queda parado sobre una casa: los enemigos de la calle no llegan hasta ahí. */
export const onRoof = (x: number, z: number) => BOLIVAR_OBSTACLES.some((o) => o.id.startsWith('lote_') && Math.abs(x - o.x) < o.w / 2 && Math.abs(z - o.z) < o.d / 2);
export const BOLIVAR_CROWD: Array<[EnemyType, number, number]> = [
  ['errante', -6, 30], ['errante', -28, 30], ['chasqueador', 0, 24], ['errante', -20, 31],
  ['errante', -6, -62], ['errante', -28, -61], ['chasqueador', 0, -70], ['errante', -18, -60],
];

export function bolivarZone(x: number, z: number, y: number): string {
  if (x > 60 && z > -26 && z < 34) return x > 75 && x < 93 && z > -21 && z < -10 ? 'Horno de La Ladrillera' : 'La Ladrillera';
  const roofed = BOLIVAR_INTERIORS.find((f) => Math.abs(x - f.x) < f.w / 2 && Math.abs(z - f.z) < f.d / 2 && y > f.y - 1 && y < (f.ceilingY ?? 0));
  if (roofed) return roofed.label;
  if (z < -56) return 'Mirador del Paraíso';
  const k = STREETS.findIndex(([, a, b]) => z >= a && z < b);
  const above = k < 0 ? 0 : STREETS[k][0];
  if (x < -25 && y > above + 2) return 'Los Techos';
  return k < 0 ? 'Portal Tunal' : ['Juan Pablo II', 'Manitas', 'Las Escaleras', 'El Paraíso'][k];
}

/** Cancha de Juan Pablo II: centro, ancho y largo. */
export const FIELD = { x: 42, z: 51.4, w: 24, d: 15, y: JUAN };
export const DOME = { x: 21, z: -82, y: MUSEUM_ROOF };
