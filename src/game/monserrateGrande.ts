import { rail, stall, wall } from './manzanas';
import { flight } from './stairs';
import type { BoxObstacle, EnemyType, InteriorFloorDef } from './types';

/** Lo que creció en Monserrate: bosque con quebrada al occidente, funicular al oriente y mercado detrás del santuario. */

type Loot = { id: string; x: number; z: number; y?: number; rare?: boolean; items: Record<string, number> };
type Span = [from: number, to: number];

const box = (id: string, x0: number, x1: number, z0: number, z1: number, h: number, extra: Partial<BoxObstacle> = {}): BoxObstacle =>
  ({ id, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h, kind: 'terrace', ...extra });
const up = (y: number, list: BoxObstacle[]) => list.map((o) => ({ ...o, y: (o.y ?? 0) + y }));
const rim = (id: string, x0: number, x1: number, z0: number, z1: number, h: number) => box(`cerro_borde_${id}`, x0, x1, z0, z1, h);

/** Pasos abiertos en los riscos que antes cerraban el cerro: x0, x1, z0, z1, altura del piso. */
export const MON_GAPS: Array<[number, number, number, number, number]> = [
  [-31, -22, 30, 35, 0], [-31, -22, -4, 0, 6], [-31, -22, -45, -41, 12],
  [22, 31, 43.5, 48.5, 0], [22, 31, -36.5, -31.5, 12], [-13, -7, -65, -58, 12],
];

/** Risco con sus pasos: `along` dice por qué eje corre. */
export function cliff(id: string, x0: number, x1: number, z0: number, z1: number, h: number): BoxObstacle[] {
  const alongX = x1 - x0 > z1 - z0;
  const [a, b] = alongX ? [x0, x1] : [z0, z1];
  const holes = MON_GAPS.filter(([gx0, gx1, gz0, gz1]) => gx0 < x1 && gx1 > x0 && gz0 < z1 && gz1 > z0).map(([gx0, gx1, gz0, gz1]): Span => (alongX ? [gx0, gx1] : [gz0, gz1])).sort((p, q) => p[0] - q[0]);
  const cuts = [a, ...holes.flat(), b];
  return cuts.flatMap((from, i) => (i % 2 || cuts[i + 1] - from < 0.1 ? [] : [alongX ? rim(`${id}_${i}`, from, cuts[i + 1], z0, z1, h) : rim(`${id}_${i}`, x0, x1, from, cuts[i + 1], h)]));
}

/** Terrazas del bosque; la quebrada las parte en dos y va un poco más honda. */
const WEST: Array<[top: number, from: number, to: number]> = [[3, 10, 26], [6, -8, 10], [9, -30, -8], [12, -94, -30]];
export const STREAM = { x0: -47.5, x1: -43.5, deep: 0.34, spring: -48 };
/** La cueva detrás de la cascada mayor. */
const CAVE = -13;
const westAt = (z: number) => WEST.find(([, a, b]) => z >= a && z < b)?.[0] ?? 0;

/** Casa blanca de monte: muros con puertas y dintel. */
export function lodge(id: string, [x0, x1, z0, z1]: number[], y: number, h: number, doors: Array<['n' | 's' | 'e' | 'w', number, number]>): BoxObstacle[] {
  const T = 0.4;
  return (['n', 's', 'e', 'w'] as const).flatMap((side) => {
    const across = side === 'n' || side === 's';
    const [a, b] = across ? [x0, x1] : [z0, z1];
    const at = side === 'n' ? z0 : side === 's' ? z1 - T : side === 'w' ? x0 : x1 - T;
    const put = (name: string, from: number, to: number, base: number, tall: number) =>
      (across ? wall(`clau_${id}_${side}${name}`, from, to, at, at + T, tall, '', base) : wall(`clau_${id}_${side}${name}`, at, at + T, from, to, tall, '', base));
    const door = doors.find((d) => d[0] === side);
    if (!door) return [put('', a, b, y, h)];
    const [, from, to] = door;
    return [...(from - a > 0.1 ? [put('a', a, from, y, h)] : []), ...(b - to > 0.1 ? [put('b', to, b, y, h)] : []), put('d', from, to, y + 2.7, h - 2.7)];
  });
}

const crate = (id: string, x: number, z: number, w: number, d: number, h: number, y = 0): BoxObstacle => ({ id, x, z, w, d, h, y, kind: 'crate', vaultable: true });
const bench = (id: string, x: number, z: number, y: number, turned = false): BoxObstacle => ({ id: `mon_valla_${id}`, x, z, w: turned ? 0.7 : 3, d: turned ? 3 : 0.7, h: 0.95, y, kind: 'barrier', vaultable: true });

const STALLS = ['#9e3b2f', '#3f6b57', '#c08a32', '#3d5a8a', '#7d4a78', '#b05a2c', '#4f7a3f'];
const MARKET = [-73.6, -85.4].flatMap((z, row) => STALLS.map((_, i): [string, number, number, string] => [`art${row}${i}`, -24 + i * 6.2 + (row ? 1.6 : 0), z, STALLS[(i * 3 + row * 2) % STALLS.length]]))
  // Hueco frente a la entrada que viene del santuario.
  .filter(([id]) => id !== 'art02');

/** Pinos del bosque, con tronco que estorba y cubre. */
const WOODS: Array<[number, number, number]> = [
  [-36, 41, 1.1], [-49, 32, 1], [-53, 37, 1.2], [-44, 44, 0.95], [-34, 49, 1.05], [-46, 57, 1.15], [-55, 60, 1], [-36, 59.6, 0.9], [-51, 43, 0.9],
  [-56, 22, 1.1], [-50, 13, 1], [-41, 12.6, 1.15], [-32.4, 14, 0.95],
  [-50, 7.4, 1.05], [-56.4, -4, 1.1], [-50, -5, 0.95], [-41.6, -4.6, 1], [-33, 6.4, 1.1], [-41.4, 7, 0.9],
  [-56.4, -12, 1], [-50.4, -14, 1.15], [-42, -12, 0.95], [-42, -26, 1.1], [-33, -24, 1], [-49.6, -26, 0.9],
  [-50, -34, 1], [-34, -51, 1.1], [-41, -52, 1.2], [-36, -60, 0.95], [-44, -64, 1.1], [-54, -68, 1.15], [-38, -72, 1], [-50, -76, 1.05], [-56, -82, 1.1], [-42, -84, 0.95], [-48, -91, 1.1], [-34, -90, 1],
  [34, 30, 1], [34.6, 56, 1.1], [44, 59, 1], [55, 52, 1.15], [56, 42, 0.95],
  [34, -20, 1], [55, -34, 1.1], [33.6, -27, 0.9], [38, -62, 1.05], [48, -62, 1], [40, -74, 1.1], [50, -84, 1], [36, -90, 1.1],
];
export const MON_NEW_TREES: Array<[number, number, number]> = [
  ...WOODS,
  // Encima de los riscos nuevos.
  ...[58, 49, 40, 31, 22, 13, 4, -5, -14, -23, -32, -41, -50, -59, -68, -77, -86].flatMap((z, i): Array<[number, number, number]> => [[-60.6 - (i % 3) * 1.4, z, 1 + (i % 4) * 0.1], [60.6 + ((i + 1) % 3) * 1.4, z - 3, 1 + (i % 3) * 0.12]]),
  ...[-52, -41, -29, -18, -6, 7, 19, 30, 42, 53].map((x, i): [number, number, number] => [x, -96.6 - (i % 2) * 1.6, 1 + (i % 3) * 0.12]),
  ...[-54, -44, -36, 38, 47, 55].map((x, i): [number, number, number] => [x, 64.4 + (i % 2), 0.95 + (i % 3) * 0.1]),
  [36, 16, 1], [38.6, 4, 1.05], [35, -7, 1.1], [54, 16, 1.05], [55, 3, 1], [54, -8, 1.1],
];
const eastAt = (z: number) => (z < -14 ? 12 : 0);

export const MON_GROWN: BoxObstacle[] = [
  ...MON_GAPS.filter((g) => g[4]).map(([x0, x1, z0, z1, h], i) => box(`cerro_paso_${i}`, x0, x1, z0, z1, h)),
  // Bosque.
  ...WEST.flatMap(([h, a, b], i) => [box(`cerro_o${i}`, -58, STREAM.x0, a, b, h), box(`cerro_p${i}`, STREAM.x1, -31, a, b, h)]),
  box('cerro_cauce_0', STREAM.x0, STREAM.x1, 10, 26, 3 - STREAM.deep),
  box('cerro_cauce_1', STREAM.x0, STREAM.x1, CAVE, 10, 6 - STREAM.deep),
  box('cerro_cauce_2', STREAM.x0, STREAM.x1, -30, CAVE, 9 - STREAM.deep),
  box('cerro_cauce_3', STREAM.x0, STREAM.x1, STREAM.spring, -30, 12 - STREAM.deep),
  box('cerro_q4', STREAM.x0, STREAM.x1, -94, STREAM.spring, 12),
  box('piso_cascada', STREAM.x0, STREAM.x1, CAVE, -8, 0.3, { y: 9 - STREAM.deep - 0.3 }),
  ...flight('grada_o1', -35, 31, 'z-', 5, 3.6, 0, 3), ...flight('grada_o2', -54, 15, 'z-', 5, 3.6, 3, 3),
  ...flight('grada_o3', -35, -3, 'z-', 5, 3.6, 6, 3), ...flight('grada_o4', -54, -25, 'z-', 5, 3.6, 9, 3),
  ...[[18, 3], [1, 6], [-20, 9], [-43.2, 12]].map(([z, h], i) => box(`tabla_q${i}`, -48.1, -42.9, z - 0.9, z + 0.9, 0.12, { y: h - 0.05 })),
  rim('oo0', -66, -58, 26, 70, 8), rim('oo1', -66, -58, 10, 26, 11), rim('oo2', -66, -58, -8, 10, 14), rim('oo3', -66, -58, -30, -8, 17), rim('oo4', -66, -58, -94, -30, 20),
  rim('os', -58, -31, 62, 70, 8), rim('nn', -66, 66, -102, -94, 20),
  // Mirador del bosque: de aquí sale la tirolesa larga.
  box('cerro_mirador', -42.5, -37.5, -36, -31, 15), ...flight('grada_mirador', -40, -41, 'z+', 5, 3, 12, 3),
  ...up(15, [rail('m1', -42.4, -42.4, -36, -31, 0), rail('m2', -37.6, -37.6, -36, -31, 0)]),
  ...lodge('caseta', [-57, -49, 47, 56], 0, 3.2, [['e', 50, 52.4]]),
  crate('mon_mesa_0', -54.6, 48.6, 2.4, 1.1, 0.9),
  bench('q1', -39, 53.4, 0), bench('q2', -40, 23, 3), bench('q3', -39.4, -17, 9), crate('mon_caja_q', -33, 57, 1.4, 1.2, 1),
  ...lodge('ermita', [-57, -49, -64, -53], 12, 3.6, [['e', -60, -57.4]]),
  crate('mon_mesa_1', -53, -62.8, 2.6, 1, 0.95, 12), ...[-57.2, -55].map((z, i) => crate(`mon_banca_${i}`, -53.8, z, 3, 0.6, 0.6, 12)),
  // Funicular: carrilera empinada con un descanso, donde quedó el vagón.
  box('cerro_e4', 31, 58, -94, -14, 12), box('cerro_fun', 41, 51, 0, 8, 6),
  ...flight('grada_fa', 46, 22, 'z-', 14, 10, 0, 6), ...flight('grada_fb', 46, 0, 'z-', 14, 10, 6, 6),
  ...[[10, 22, 11], [-2, 10, 15], [-14, -2, 19]].flatMap(([a, b, h], i) => [rim(`fw${i}`, 31, 41, a, b, h), rim(`fe${i}`, 51, 66, a, b, h)]),
  rim('ee0', 58, 66, 22, 70, 8), rim('ee4', 58, 66, -94, -14, 20), rim('es', 31, 58, 62, 70, 8),
  ...lodge('funbajo', [40, 52, 26, 38], 0, 4.4, [['n', 41.2, 50.8], ['s', 43.6, 46.8], ['w', 32, 34.4]]),
  crate('mon_mesa_2', 43, 30, 1.1, 3, 1.05), crate('mon_mesa_3', 50.6, 36, 1.4, 1.4, 1),
  // El vagón, abierto por un lado.
  wall('fun_e', 49.5, 49.6, 0.6, 7.4, 1.1, '', 6), wall('fun_wa', 46.2, 46.3, 0.6, 2.9, 1.1, '', 6), wall('fun_wb', 46.2, 46.3, 5.1, 7.4, 1.1, '', 6),
  wall('fun_n', 46.2, 49.6, 0.6, 0.7, 1.1, '', 6), wall('fun_s', 46.2, 49.6, 7.3, 7.4, 1.1, '', 6),
  ...lodge('funalto', [40, 52, -28, -18], 12, 4.4, [['s', 41.2, 50.8], ['n', 43.6, 46.8], ['w', -25, -22.6]]),
  crate('mon_mesa_4', 50, -25, 1.1, 3, 1.05, 12),
  ...lodge('sanisidro', [37, 53, -56, -42], 12, 4, [['w', -51, -48.4], ['s', 43.6, 46.4]]),
  ...[[41, -45.4], [41, -53], [46, -50], [50, -45]].map(([x, z], i) => crate(`mon_mesa_r${i}`, x, z, 1.7, 1.7, 0.85, 12)),
  crate('mon_mesa_barra', 47.6, -53.8, 6, 0.9, 1.1, 12),
  bench('e1', 34.4, 40, 0, true), bench('e2', 38, -31.6, 12), bench('e3', 50.6, -36.6, 12), bench('e4', 34, -69, 12, true),
  // Mercado de artesanías: dos hileras de puestos y un pasillo en medio.
  box('cerro_n', -31, 31, -94, -65, 12),
  ...MARKET.flatMap(([id, x, z, color]) => up(12, stall(id, x, z, color))),
  ...lodge('taller', [18, 29, -73, -66], 12, 3.4, [['w', -70.6, -68.2]]),
  crate('mon_mesa_5', 25, -71.6, 3.4, 1, 0.95, 12),
  bench('n1', -2, -79.6, 12), bench('n2', 13, -79.2, 12), crate('mon_caja_n', -18, -79.6, 1.6, 1.4, 1.1, 12),
  ...WOODS.map(([x, z], i): BoxObstacle => ({ id: `tronco_b${i}`, x, z, w: 0.5, d: 0.5, h: 4, y: x < 0 ? westAt(z) : eastAt(z), kind: 'pillar' })),
];

export const MON_INTERIORS: InteriorFloorDef[] = [
  { id: 'floor_caseta', x: -53, z: 51.5, w: 8, d: 9, y: 0.04, color: 0x77705f, ceilingY: 3.2, label: 'Caseta del guardabosques' },
  { id: 'floor_ermita', x: -53, z: -58.5, w: 8, d: 11, y: 12.04, color: 0x8a7a62, ceilingY: 15.6, label: 'Ermita del bosque' },
  { id: 'floor_funbajo', x: 46, z: 32, w: 12, d: 12, y: 0.04, color: 0x77705f, ceilingY: 4.4, label: 'Estación del funicular' },
  { id: 'floor_vagon', x: 47.9, z: 4, w: 3.2, d: 6.6, y: 6.04, color: 0x5a4a3a, ceilingY: 8.7, label: 'Vagón del funicular' },
  { id: 'floor_funalto', x: 46, z: -23, w: 12, d: 10, y: 12.04, color: 0x77705f, ceilingY: 16.4, label: 'Estación alta del funicular' },
  { id: 'floor_sanisidro', x: 45, z: -49, w: 16, d: 14, y: 12.04, color: 0x8a5a3c, ceilingY: 16, label: 'Casa San Isidro' },
  { id: 'floor_taller_art', x: 23.5, z: -69.5, w: 11, d: 7, y: 12.04, color: 0x8a7a62, ceilingY: 15.4, label: 'Taller de la artesana' },
];

export const MON_LOOT: Loot[] = [
  { id: 'mq_caseta', x: -51.6, z: 54.6, items: { pistolAmmo: 6, cloth: 2, scrap: 2 } },
  { id: 'mq_campamento', x: -36.4, z: 55.4, items: { wood: 3, herbs: 2 } },
  { id: 'mq_poza', x: -51.4, z: 29, items: { herbs: 3, alcohol: 1 } },
  { id: 'mq_claro', x: -51, z: 20.4, y: 3, items: { wood: 2, arrows: 3 } },
  { id: 'mq_orilla', x: -52.6, z: -2.2, y: 6, items: { herbs: 3 } },
  { id: 'mq_cascada', x: -45.5, z: -12, y: 5.66, rare: true, items: { shotgunAmmo: 6, gunpowder: 5, pistolAmmo: 12, scrap: 4 } },
  { id: 'mq_raices', x: -38.4, z: -26.6, y: 9, items: { cloth: 2, arrows: 4 } },
  { id: 'mq_mirador', x: -41.4, z: -34.4, y: 15, items: { arrows: 5, gunpowder: 2 } },
  { id: 'mq_ermita', x: -55.6, z: -62.4, y: 12, rare: true, items: { alcohol: 4, herbs: 4, cloth: 4 } },
  { id: 'fun_taquilla', x: 41.6, z: 28.4, items: { scrap: 3, pistolAmmo: 4 } },
  { id: 'fun_herramienta', x: 53.6, z: 57, items: { scrap: 4, wood: 1 } },
  { id: 'fun_vagon', x: 48.6, z: 6.4, y: 6, rare: true, items: { shotgunAmmo: 5, scrap: 5, alcohol: 2 } },
  { id: 'fun_arriba', x: 50.6, z: -21.6, y: 12, items: { scrap: 2, gunpowder: 2 } },
  { id: 'rest_salon', x: 51.6, z: -43.4, y: 12, items: { alcohol: 3, cloth: 1 } },
  { id: 'rest_cocina', x: 49, z: -55, y: 12, rare: true, items: { alcohol: 4, herbs: 3, pistolAmmo: 8 } },
  { id: 'rest_jardin', x: 53, z: -72, y: 12, items: { herbs: 4 } },
  { id: 'art_1', x: -24, z: -87.4, y: 12, items: { cloth: 4 } },
  { id: 'art_2', x: -5.4, z: -71.6, y: 12, items: { cloth: 2, scrap: 2 } },
  { id: 'art_3', x: 9, z: -88, y: 12, items: { wood: 3, arrows: 3 } },
  { id: 'art_taller', x: 27.4, z: -67.6, y: 12, rare: true, items: { cloth: 6, wood: 4, gunpowder: 3 } },
];

export const MON_RESIDENTS: Array<[EnemyType, number, number]> = [
  ['errante', -40, 47], ['chasqueador', -53, 25], ['errante', -38, 4], ['errante', -52, -17], ['chasqueador', -37, -56], ['errante', -46, -80],
  ['errante', 47, 45], ['errante', 43, 5],
  ['saqueador', 40, -38], ['saqueador', 39, -49], ['errante', 36, -80],
  ['saqueador', 4, -80], ['errante', -14, -81], ['chasqueador', 21, -80],
];
export const MON_FLARES: Array<[number, number]> = [[-38, 34], [-52, -47], [45, 41], [36, -40], [2, -76.6]];

export function monGrownZone(x: number, z: number, y: number): string | undefined {
  if (x < -22) {
    if (x < -48.6 && z < -52.6 && z > -64.4) return 'Ermita del bosque';
    if (z < -30) return 'Bosque de la cima';
    if (x < STREAM.x1 && x > STREAM.x0 && z > CAVE && z < -8 && y < 8) return 'Cueva de la cascada';
    return z > 26 ? 'Poza de la quebrada' : 'Sendero del bosque';
  }
  if (x > 22) {
    if (z > 22) return 'Estación del funicular';
    if (z > -29) return z > -14 ? 'Carrilera del funicular' : 'Estación alta del funicular';
    return x > 36.6 && x < 53.4 && z > -56.4 && z < -41.6 ? 'Casa San Isidro' : 'Jardines de San Isidro';
  }
  return z < -58 ? 'Mercado de artesanías' : undefined;
}

export const MON_PAVED: Array<[number, number, number, number, 'laja' | 'espiga']> = [
  [-29.5, 32.5, 14, 2.6, 'laja'], [-35, 21.4, 2.4, 9, 'laja'], [-38.6, 18, 9, 2, 'laja'], [-51.2, 18, 7, 2, 'laja'], [-54, 16.6, 2.4, 3, 'laja'],
  [-54, 5, 2.4, 10, 'laja'], [-50.2, 1, 5, 2, 'laja'], [-37.8, 1, 9.6, 2, 'laja'], [-35, -1.6, 2.4, 3, 'laja'], [-26.5, -2, 14, 2.4, 'laja'],
  [-35, -14, 2.4, 12, 'laja'], [-38.6, -20, 9, 2, 'laja'], [-51.2, -20, 7, 2, 'laja'], [-54, -23, 2.4, 4, 'laja'],
  [-54, -37, 2.4, 14, 'laja'], [-50.6, -43.2, 5, 2.4, 'laja'], [-35.2, -43, 14.8, 2.4, 'laja'], [-26.5, -43, 9, 3, 'laja'], [-46.5, -50, 3, 13, 'laja'],
  [-10, -61.5, 6, 7, 'laja'], [0, -79.5, 60, 9, 'espiga'],
  [28, 46, 13, 4, 'laja'], [44, 45, 19, 13, 'espiga'], [46, 24, 10, 4, 'laja'], [46, -16, 10, 4, 'laja'],
  [26.5, -34, 9, 4.4, 'laja'], [42, -35, 22, 12, 'espiga'], [34, -54, 4, 26, 'laja'], [36, -73, 8, 10, 'espiga'],
];
/** Donde crece maleza: x0, x1, z0, z1. */
export const MON_WILD: Array<[number, number, number, number]> = [[-58, -31, -94, 62], [31, 58, 22, 62], [31, 58, -94, -14], [-31, 31, -94, -65]];
