import { block, casa, cone, edge, rail, slab, stall, wall } from './manzanas';
import { flight } from './stairs';
import { car, transmilenio } from './traffic';
import type { BoxObstacle, EnemyType, InteriorFloorDef } from './types';
import type { LootNodeSeed } from './worldData';

/** Lo que creció de Chapinero: las galerías al occidente, el parque y el edificio al oriente, y las casas detrás de Lourdes. */

const LADRILLO = '#8f4739';
const CLARO = '#b8ad98';

/** Pared del edificio: ventanas hacia `side` y pañete por dentro. */
const flat = (side: 'n' | 's' | 'e' | 'w', id: string, x0: number, x1: number, z0: number, z1: number, h: number, y = 0) =>
  wall(`apt_${side}_${id}`, x0, x1, z0, z1, h, LADRILLO, y);

/** Adentro del edificio, sin las paredes. */
const ROOM = [48.65, 63.35, -33.35, -18.65];

export const CHAPINERO_GROWN: BoxObstacle[] = [
  // Bordes.
  ...edge('w', 'a', -72, -66, 34, [13, 10, 16, 13, 10, 13, 16]),
  ...edge('s', 'a', 34, -72, -38, [10, 13, 10]),
  ...edge('s', 'b', 26, 42, 72, [13, 10]),
  ...edge('e', 'a', 72, -66, 26, [10, 13, 16, 10, 13, 10, 13]),
  ...edge('n', 'a', -66, -72, 72, [13, 10, 13, 16, 10, 13, 16, 10, 13, 10, 13]),

  // === GALERÍAS: centro comercial de dos pisos ===
  wall('gal_norte', -64, -46, -8, -7.35, 7.2, CLARO), wall('gal_sur', -64, -46, 13.35, 14, 7.2, CLARO),
  wall('gal_front_n', -46.65, -46, -8, 0.8, 7.2, CLARO), wall('gal_front_s', -46.65, -46, 5.2, 14, 7.2, CLARO),
  wall('gal_dintel_e', -46.65, -46, 0.8, 5.2, 4.2, CLARO, 3),
  wall('gal_oeste_n', -64, -63.35, -8, 0.8, 7.2, CLARO), wall('gal_oeste_s', -64, -63.35, 5.2, 14, 7.2, CLARO),
  wall('gal_dintel_w', -64, -63.35, 0.8, 5.2, 4.2, CLARO, 3),
  // Pasillos del segundo piso y el puente que los une.
  { id: 'piso_gal_n', x: -55, z: -5.2, w: 16.7, d: 4.3, y: 2.9, h: 0.3, kind: 'terrace' },
  { id: 'piso_gal_s', x: -55, z: 11.2, w: 16.7, d: 4.3, y: 2.9, h: 0.3, kind: 'terrace' },
  { id: 'piso_gal_puente', x: -56, z: 3, w: 2.8, d: 12.1, y: 2.9, h: 0.3, kind: 'terrace' },
  ...flight('gr_gala', -49.2, -2.1, 'x-', 5.4, 1.8, 0, 3.2),
  ...flight('gr_galb', -62.8, 8.1, 'x+', 5.4, 1.8, 0, 3.2),
  rail('gal_1', -63.3, -57.4, -3.1, -3.1, 3.2), rail('gal_2', -54.6, -46.7, -3.1, -3.1, 3.2),
  rail('gal_3', -63.3, -57.4, 9.1, 9.1, 3.2), rail('gal_4', -54.6, -46.7, 9.1, 9.1, 3.2),
  rail('gal_5', -57.34, -57.34, -3.1, 7.1, 3.2), rail('gal_6', -54.66, -54.66, -1.1, 9.1, 3.2),
  // Locales de abajo.
  wall('gal_local_1', -59.75, -59.45, -7.35, -3.6, 2.9, CLARO), wall('gal_local_2', -55.15, -54.85, 9.6, 13.35, 2.9, CLARO), wall('gal_local_3', -50.55, -50.25, 9.6, 13.35, 2.9, CLARO),
  { id: 'mesa_gal_1', x: -57.3, z: -5.4, w: 2.6, d: 1, h: 1.05, kind: 'crate', vaultable: true },
  { id: 'mesa_gal_2', x: -52.7, z: 11.4, w: 2.6, d: 1, h: 1.05, kind: 'crate', vaultable: true },
  { id: 'mesa_gal_3', x: -51.6, z: 3, w: 1.4, d: 3, h: 0.8, kind: 'crate', vaultable: true },
  { id: 'mesa_gal_4', x: -51, z: 11.6, w: 2.4, d: 1, y: 3.2, h: 1, kind: 'crate', vaultable: true },
  { id: 'mesa_gal_5', x: -60.6, z: -5.8, w: 2.4, d: 1, y: 3.2, h: 1, kind: 'crate', vaultable: true },
  // Avenida Caracas y mercado de pulgas.
  ...transmilenio('caracas', 'dual', -69.2, -15.95, true),
  car('car_taxi', 'logan', -68.6, 2, 0), car('car_camion', 'camion', -68.4, 20, 2, '#8a7a62'), car('car_micruss', 'micruss', -57, 31.6, 1, '#3f6f5c'),
  cone('car_sep_1', -68, -29), cone('car_sep_2', -67.6, 11.6), cone('car_sep_3', -43.8, 9, true),
  block('gale_n', -62, -46, -36, -23, 13, 1), block('gale_s', -64, -46, 18, 28, 10, 5),
  ...stall('pul_1', -60, -13.4, '#7c2f28'), ...stall('pul_2', -53.6, -13, '#3f5c47'), ...stall('pul_3', -57, -18.4, '#b08430'), ...stall('pul_4', -49, -18, '#35506b'), ...stall('pul_5', -44.6, -12.6, '#8a7a62', true),

  // === PARQUE DE LOS HIPPIES ===
  { id: 'par_tarima', x: 65, z: 2, w: 7, d: 8, h: 0.7, kind: 'terrace', climbable: true },
  { id: 'toldo_tarima', x: 65.4, z: 2, w: 7.4, d: 9, y: 4.2, h: 0.14, kind: 'wall', color: '#7c2f28' },
  { id: 'par_jardin_1', x: 50, z: 6, w: 6, d: 5, h: 0.6, kind: 'terrace', climbable: true },
  { id: 'par_jardin_2', x: 55, z: -7, w: 7, d: 4, h: 0.6, kind: 'terrace', climbable: true },
  { id: 'par_jardin_3', x: 51.6, z: 16, w: 8, d: 4, h: 0.6, kind: 'terrace', climbable: true },
  { id: 'par_banca_1', x: 57.6, z: 1, w: 0.9, d: 3, h: 0.72, kind: 'crate', vaultable: true },
  { id: 'par_banca_2', x: 57.6, z: 6.4, w: 0.9, d: 3, h: 0.72, kind: 'crate', vaultable: true },
  { id: 'par_banca_3', x: 48.6, z: -6, w: 2.8, d: 0.9, h: 0.72, kind: 'crate', vaultable: true },
  { id: 'par_caja', x: 69, z: 14, w: 2.4, d: 2.4, h: 1.25, kind: 'crate', climbable: true },
  ...stall('par_1', 45.4, 14, '#b08430', true), ...stall('par_2', 45.6, 21, '#3f5c47'),
  car('par_moto', 'moto', 46.4, -11, 1, '#2c4f8f'), car('par_i10', 'i10', 66, 23, 1, '#c9c6bd'),

  // === EDIFICIO CALLE SESENTA: tres pisos y azotea ===
  flat('s', '1', 48, 54.4, -18.65, -18, 9.6), flat('s', '2', 57.6, 64, -18.65, -18, 9.6), flat('s', 'dintel', 54.4, 57.6, -18.65, -18, 6.9, 2.7),
  flat('n', '1', 48, 64, -34, -33.35, 10.5), flat('w', '1', 48, 48.65, -33.35, -18.65, 10.5), flat('e', '1', 63.35, 64, -33.35, -18.65, 10.5),
  // Tres tramos de escalera, uno al lado del otro; cada piso deja el hueco del suyo.
  ...flight('gr_apta', 49.55, -20, 'z-', 5.4, 1.8, 0, 3.2),
  ...flight('gr_aptb', 51.35, -31, 'z+', 5.4, 1.8, 3.2, 3.2),
  ...flight('gr_aptc', 53.15, -20, 'z-', 5.4, 1.8, 6.4, 3.2),
  ...slab('apt_1', ROOM, [48.65, 50.45, -25.4, -20], 3.2),
  ...slab('apt_2', ROOM, [50.45, 52.25, -31, -25.6], 6.4),
  ...slab('apt_3', ROOM, [52.25, 54.05, -25.4, -20], 9.6),
  { id: 'mueble_0', x: 60.4, z: -21.4, w: 3, d: 1, h: 1, kind: 'crate', vaultable: true },
  wall('apt_x_0', 57, 57.3, -33.35, -27, 2.9, CLARO), wall('apt_x_1', 57, 57.3, -33.35, -27, 2.9, CLARO, 3.2), wall('apt_x_2', 57, 57.3, -25, -18.65, 2.9, CLARO, 6.4),
  { id: 'mueble_a', x: 63, z: -26, w: 0.6, d: 2.6, h: 2.1, kind: 'crate' }, { id: 'mueble_b', x: 63, z: -25, w: 0.6, d: 2.2, y: 3.2, h: 2, kind: 'crate' },
  { id: 'mueble_c', x: 63, z: -28, w: 0.6, d: 2.2, y: 6.4, h: 2, kind: 'crate' }, { id: 'mueble_d', x: 58.6, z: -19.6, w: 1.8, d: 1, y: 3.2, h: 0.75, kind: 'crate', vaultable: true },
  { id: 'mueble_1', x: 61.8, z: -30, w: 2.4, d: 1, y: 3.2, h: 0.8, kind: 'crate', vaultable: true },
  { id: 'mueble_2', x: 55.6, z: -30.6, w: 1, d: 2.4, y: 3.2, h: 0.9, kind: 'crate', vaultable: true },
  { id: 'mueble_3', x: 60.6, z: -21, w: 1.2, d: 2.6, y: 6.4, h: 0.8, kind: 'crate', vaultable: true },
  { id: 'mueble_4', x: 60, z: -30.6, w: 3, d: 1, y: 9.6, h: 1, kind: 'crate', vaultable: true },
  car('apt_logan', 'logan', 45, -21, 0, '#5a6a72'), cone('apt_sep', 60.4, -14.4),

  // === LAS CASAS DE ATRÁS DE LOURDES: otra ruta por azoteas ===
  casa('ladrillo_a', 14, 26, -61, -48, 1), casa('ladrillo_b', 26, 38, -61, -48, 3),
  casa('ladrillo_c', 41.6, 56, -61, -48, 1),
  ...flight('gr_casaa', 36.6, -42.4, 'z-', 5.6, 1.8, 0, 3.5),
  ...flight('gr_casac', 61.6, -50, 'x-', 5.6, 1.8, 0, 3.5),
  { id: 'tabla_chap', x: 39.8, z: -56, w: 4.5, d: 1.1, y: 3.3, h: 0.2, kind: 'terrace', climbable: true },
  { id: 'azotea_chap', x: 47, z: -58, w: 1.8, d: 1.8, y: 3.5, h: 1, kind: 'crate', vaultable: true },
  car('cas_i10', 'i10', 64.6, -42, 0, '#2f4f78'), cone('cas_sep_1', 49, -44.6), cone('cas_sep_2', 66, -55),

  // === CLAUSTRO: jardín tapiado al otro lado de la basílica ===
  wall('clau_s1', -34, -24.6, -49, -48.4, 2.8, CLARO), wall('clau_s2', -21.4, -12, -49, -48.4, 2.8, CLARO),
  wall('clau_n', -34, -12, -62, -61.4, 2.8, CLARO), wall('clau_e', -12.6, -12, -61.4, -49, 2.8, CLARO),
  wall('clau_w1', -34, -33.4, -61.4, -57, 2.8, CLARO), wall('clau_w2', -34, -33.4, -54, -49, 2.8, CLARO),
  { id: 'clau_pozo', x: -23, z: -55, w: 3, d: 3, h: 0.7, kind: 'terrace', climbable: true },
  ...[-30, -26.6, -19.4, -16].map((x, i): BoxObstacle => ({ id: `clau_tumba_${i}`, x, z: i % 2 ? -52.4 : -58.4, w: 1.2, d: 2.4, h: 0.7, kind: 'crate', vaultable: true })),
  block('clau_b1', -60, -42, -62, -49, 10, 4), { id: 'clau_caja', x: -65.6, z: -47, w: 2.4, d: 2.4, h: 1.25, kind: 'crate', climbable: true },
  cone('clau_sep', -44, -42.6),
];

export const CHAPINERO_INTERIORS: InteriorFloorDef[] = [
  { id: 'floor_galerias', x: -55, z: 3, w: 16.9, d: 20.9, y: 0.04, color: 0x8a8578, ceilingY: 7.2, label: 'Galerías' },
  { id: 'floor_edificio', x: 56, z: -26, w: 14.7, d: 14.7, y: 0.04, color: 0x66635a, label: 'Edificio Calle Sesenta' },
  { id: 'floor_edificio_2', x: 58.7, z: -26, w: 9.2, d: 14.6, y: 3.22, color: 0x5c4b3a, label: 'Edificio Calle Sesenta' },
  { id: 'floor_edificio_3', x: 58.7, z: -26, w: 9.2, d: 14.6, y: 6.42, color: 0x4b5a4c, label: 'Edificio Calle Sesenta' },
];

export const CHAPINERO_LOOT: LootNodeSeed[] = [
  { id: 'gal_1', x: -61.6, z: -5.6, items: { cloth: 3, scrap: 1 } },
  { id: 'gal_2', x: -48.6, z: 11.6, items: { alcohol: 2, pistolAmmo: 4 } },
  { id: 'gal_arriba', x: -48.4, z: -5.4, y: 3.2, rare: true, items: { cloth: 5, scrap: 4, gunpowder: 3, arrows: 4 } },
  { id: 'gal_arriba_2', x: -61.6, z: 11.6, y: 3.2, items: { shotgunAmmo: 3, herbs: 2 } },
  { id: 'pul_1', x: -47, z: -14.8, items: { wood: 3, scrap: 2 } },
  { id: 'bus_caracas_cola', x: -68.85, z: -9.45, y: 0.6, rare: true, items: { gunpowder: 3, pistolAmmo: 8, cloth: 2 } },
  { id: 'car_1', x: -67, z: 30, items: { scrap: 3, wood: 1 } },
  { id: 'par_1', x: 50, z: 6, y: 0.6, items: { herbs: 3, cloth: 1 } },
  { id: 'par_2', x: 66, z: 4, y: 0.7, rare: true, items: { alcohol: 4, cloth: 3, herbs: 3, arrows: 4 } },
  { id: 'par_3', x: 69.4, z: 23, items: { scrap: 2, pistolAmmo: 5 } },
  { id: 'apt_1', x: 61.4, z: -31, items: { cloth: 2, alcohol: 1 } },
  { id: 'apt_2', x: 61.8, z: -20.4, y: 3.2, items: { pistolAmmo: 6, herbs: 2 } },
  { id: 'apt_3', x: 61.6, z: -31.6, y: 6.4, rare: true, items: { shotgunAmmo: 5, gunpowder: 4, scrap: 4, alcohol: 3 } },
  { id: 'apt_azotea', x: 61.8, z: -32, y: 9.6, rare: true, items: { arrows: 8, pistolAmmo: 12, wood: 4, scrap: 3 } },
  { id: 'cas_azotea_1', x: 16, z: -59, y: 3.5, rare: true, items: { gunpowder: 4, shotgunAmmo: 4, cloth: 3 } },
  { id: 'cas_azotea_2', x: 53, z: -59, y: 3.5, items: { arrows: 5, scrap: 2 } },
  { id: 'cas_1', x: 39.8, z: -63.4, items: { wood: 3, alcohol: 2 } },
  { id: 'clau_1', x: -23, z: -59.6, rare: true, items: { herbs: 6, alcohol: 4, gunpowder: 2 } },
  { id: 'clau_2', x: -51, z: -64, rare: true, items: { pistolAmmo: 12, scrap: 4, wood: 4, shotgunAmmo: 3 } },
];

export const CHAPINERO_RESIDENTS: Array<[EnemyType, number, number]> = [
  ['errante', -68.6, 26], ['saqueador', -57, 3], ['errante', -53, -15.8], ['chasqueador', 60, -25], ['errante', 52.6, 1],
  ['saqueador', 58.4, 13], ['errante', 46, -46.6], ['chasqueador', -18.4, -55.4],
];

export function chapineroGrownZone(x: number, z: number, y: number): string | null {
  if (z < -45.4 && x > 9) return y > 2.2 ? 'Azoteas de la Sesenta y Cuatro' : 'Casas de la Sesenta y Cuatro';
  if (z < -45.4 && x < -9) return x > -34.2 ? 'Claustro de Lourdes' : 'Culata de la Caracas';
  if (x < -42) return x > -64.2 && x < -46 && z > -8 && z < 14 ? 'Galerías' : x < -64 || z > 14 ? 'Avenida Caracas' : 'Mercado de pulgas';
  if (x > 42) return z < -17.8 ? (x > 48 && x < 64 && z > -34 ? 'Edificio Calle Sesenta' : 'Calle Sesenta') : 'Parque de los Hippies';
  return null;
}
