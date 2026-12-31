import { flight } from './stairs';
import { car, transmilenio } from './traffic';
import type { BoxObstacle, EnemyType, InteractiveDoorDef, InteriorFloorDef } from './types';
import type { LootNodeSeed } from './worldData';

/** Lo que creció del centro: San Victorino al occidente, la Plaza de Bolívar al sur y La Candelaria al oriente. */

const PIEDRA = '#a8946f';
const CASAS = ['#b58d46', '#8f4739', '#5f7f86', '#a8643e', '#7d8a78', '#a87d43'];

/** Hilera de manzanas que cierra el borde; `side` dice hacia dónde dan la cara. */
function edge(side: 'n' | 's' | 'e' | 'w', id: string, face: number, from: number, to: number, heights: number[]): BoxObstacle[] {
  const out = side === 's' || side === 'e' ? 4 : -4;
  const long = (to - from) / heights.length;
  return heights.map((h, i) => {
    const mid = from + long * (i + 0.5);
    const across = side === 'n' || side === 's';
    return {
      id: `lin_${side}${id}${i}`, h, kind: 'building' as const, color: CASAS[(i * 5 + id.charCodeAt(0)) % CASAS.length],
      ...(across ? { x: mid, z: face + out, w: long, d: 8 } : { x: face + out, z: mid, w: 8, d: long }),
    };
  });
}

/** Casa de un piso con azotea por la que se camina. */
const casa = (id: string, x0: number, x1: number, z0: number, z1: number, color: number): BoxObstacle =>
  ({ id: `casa_${id}`, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h: 3.5, kind: 'terrace', color: CASAS[color] });

const block = (id: string, x0: number, x1: number, z0: number, z1: number, h: number, color: number): BoxObstacle =>
  ({ id, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h, kind: 'building', color: CASAS[color] });

const wall = (id: string, x0: number, x1: number, z0: number, z1: number, h: number, color: string, y = 0): BoxObstacle =>
  ({ id, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h, y, kind: 'wall', color });

/** Puesto de mercado: mesón que se salta y toldo encima. */
const stall = (id: string, x: number, z: number, color: string, turned = false): BoxObstacle[] => {
  const [w, d] = turned ? [1.6, 3.4] : [3.4, 1.6];
  return [
    { id: `mesa_${id}`, x, z, w, d, h: 1.05, kind: 'crate', vaultable: true },
    { id: `toldo_${id}`, x, z, w: w + 0.9, d: d + 0.9, y: 2.4, h: 0.08, kind: 'wall', color },
  ];
};

const rail = (id: string, x: number, z0: number, z1: number): BoxObstacle =>
  ({ id: `mon_baranda_${id}`, x, z: (z0 + z1) / 2, w: 0.12, d: z1 - z0, y: 0.875, h: 1.05, kind: 'barrier', vaultable: true });

const cone = (id: string, x: number, z: number, turned = false): BoxObstacle =>
  ({ id, x, z, w: turned ? 0.9 : 3.6, d: turned ? 3.6 : 0.9, h: 1.05, kind: 'barrier', vaultable: true });

export const GROWN_OBSTACLES: BoxObstacle[] = [
  // Bordes del barrio.
  ...edge('w', 'a', -72, -46, 38, [13, 10, 16, 10, 13, 10]),
  ...edge('s', 'a', 38, -72, -44, [10, 13]),
  ...edge('w', 'b', -44, 38, 100, [13, 10, 13, 16]),
  ...edge('s', 'b', 100, -44, 72, [10, 13, 10, 16, 13, 10, 13, 10]),
  ...edge('e', 'a', 72, 8, 100, [10, 13, 7, 10, 13, 10, 13]),
  ...edge('n', 'c', 8, 44, 72, [7, 10]),
  ...edge('e', 'b', 44, -46, 8, [13, 10, 16, 10]),
  ...edge('n', 'a', -46, -72, -20, [10, 13, 10, 13]),
  ...edge('n', 'b', -46, 20, 44, [13, 10]),
  // La montaña abraza las gradas viejas.
  { id: 'cerro_borde_w', x: -14.6, z: -54, w: 11.2, d: 16, h: 5, kind: 'wall' },
  { id: 'cerro_borde_e', x: 14.6, z: -54, w: 11.2, d: 16, h: 5, kind: 'wall' },
  { id: 'cerro_borde_n', x: 0, z: -64, w: 42, d: 5, h: 13, kind: 'wall' },

  // === SAN VICTORINO ===
  block('sv_b1', -52, -44, -46, -32, 10, 3),
  block('sv_b2', -52, -44, -28, -6, 13, 1),
  block('sv_b3', -52, -38, 16, 33, 10, 4),
  // Galería: atraviesa la manzana de lado a lado.
  wall('gal_norte', -48, -34, 2, 2.65, 4, '#a87d43'),
  wall('gal_sur', -48, -34, 15.35, 16, 4, '#a87d43'),
  wall('gal_front_n', -34.65, -34, 2, 7.4, 4, '#a87d43'),
  wall('gal_front_s', -34.65, -34, 10.6, 16, 4, '#a87d43'),
  wall('gal_oeste_n', -48, -47.35, 2, 7.4, 4, '#a87d43'),
  wall('gal_oeste_s', -48, -47.35, 10.6, 16, 4, '#a87d43'),
  wall('gal_dintel_e', -34.65, -34, 7.4, 10.6, 1.1, '#a87d43', 2.9),
  wall('gal_dintel_w', -48, -47.35, 7.4, 10.6, 1.1, '#a87d43', 2.9),
  { id: 'mesa_gal_1', x: -44, z: 5.4, w: 4, d: 1.2, h: 1.05, kind: 'crate', vaultable: true },
  { id: 'mesa_gal_2', x: -38.6, z: 5.4, w: 3.4, d: 1.2, h: 1.05, kind: 'crate', vaultable: true },
  { id: 'mesa_gal_3', x: -41.4, z: 12.6, w: 5, d: 1.2, h: 1.05, kind: 'crate', vaultable: true },
  // Estación de TransMilenio: andén alto, techo rojo y un dual varado al lado.
  { id: 'est_anden', x: -61, z: -3, w: 4, d: 30, h: 0.875, kind: 'terrace', climbable: true },
  ...flight('gr_ests', -61, 13.2, 'z-', 1.2, 3.6, 0, 0.875),
  ...flight('gr_estn', -61, -19.2, 'z+', 1.2, 3.6, 0, 0.875),
  { id: 'est_techo', x: -61, z: -3, w: 5, d: 28, y: 3.6, h: 0.25, kind: 'terrace' },
  ...[-16.5, -9.75, -3, 3.75, 10.5].map((z, i): BoxObstacle => ({ id: `est_col_${i}`, x: -62.6, z, w: 0.3, d: 0.3, y: 0.875, h: 2.75, kind: 'pillar' })),
  rail('est_w1', -62.9, -18, 12),
  rail('est_e1', -59.1, -18, -12),
  rail('est_e2', -59.1, 6, 12),
  { id: 'est_banca', x: -61.6, z: 8, w: 0.6, d: 2.4, y: 0.875, h: 0.5, kind: 'crate', vaultable: true },
  ...transmilenio('jimenez', 'dual', -57.55, -3),
  // Mercado de toldos.
  ...stall('sv_1', -67.6, 18.6, '#7c2f28'), ...stall('sv_2', -62, 18.6, '#b08430'), ...stall('sv_3', -56.4, 20, '#3f5c47'),
  ...stall('sv_4', -67.6, 24.6, '#8a7a62'), ...stall('sv_5', -61, 25.2, '#35506b'), ...stall('sv_6', -67, 31, '#b08430'),
  ...stall('sv_7', -61, 31.6, '#7c2f28'), ...stall('sv_8', -55.6, 29, '#8a7a62', true),
  car('sv_camion', 'camion', -67.4, -12, 0, '#6d7f8a'),
  car('sv_buseta', 'micruss', -68, 4.4, 2, '#8a5c16'),
  car('sv_taxi', 'logan', -56.6, -22.4, 3),
  car('sv_moto', 'moto', -53.2, 11, 0, '#7d2a26'),
  cone('sv_sep_1', -65.4, -24), cone('sv_sep_2', -47.8, -1.8), cone('sv_sep_3', -39.6, -19), cone('sv_sep_4', -31, 21, true),
  { id: 'sv_caja', x: -54, z: -36, w: 2.4, d: 2.4, h: 1.25, kind: 'crate', climbable: true },

  // === PLAZA DE BOLÍVAR ===
  { id: 'jus_palacio', x: 0, z: 44, w: 30, d: 8, h: 10, kind: 'building', color: PIEDRA },
  { id: 'lie_palacio', x: -33, z: 70, w: 10, d: 32, h: 11, kind: 'building', color: '#93a08e' },
  { id: 'bol_base', x: 0, z: 69, w: 5, d: 5, h: 0.6, kind: 'terrace', climbable: true },
  { id: 'bol_pedestal', x: 0, z: 69, w: 1.7, d: 1.7, y: 0.6, h: 2.6, kind: 'wall', color: PIEDRA },
  // Capitolio: columnata y, detrás, el salón.
  ...flight('gr_cap', 0, 85.6, 'z+', 2.2, 23, 0, 1.05),
  { id: 'cap_piso', x: 0, z: 93.9, w: 24, d: 12.2, h: 1.05, kind: 'terrace', climbable: true },
  { id: 'cap_ala_w', x: -17, z: 93.5, w: 10, d: 13, h: 10, kind: 'building', color: PIEDRA },
  { id: 'cap_ala_e', x: 17, z: 93.5, w: 10, d: 13, h: 10, kind: 'building', color: PIEDRA },
  ...[-10, -6.6, -3.2, 3.2, 6.6, 10].map((x, i): BoxObstacle => ({ id: `cap_col_${i}`, x, z: 89, w: 1, d: 1, y: 1.05, h: 7.6, kind: 'pillar' })),
  { id: 'cap_friso', x: 0, z: 90.3, w: 24, d: 3.8, y: 8.65, h: 1.35, kind: 'wall', color: PIEDRA },
  wall('bas_cap_muro_w', -12, -1.7, 92.2, 93, 8, PIEDRA, 1.05),
  wall('bas_cap_muro_e', 1.7, 12, 92.2, 93, 8, PIEDRA, 1.05),
  wall('bas_cap_dintel', -1.7, 1.7, 92.2, 93, 4, PIEDRA, 5.05),
  wall('bas_cap_fondo', -12, 12, 99.5, 100, 8, PIEDRA, 1.05),
  { id: 'cap_mesa_1', x: -5.4, z: 96, w: 4.4, d: 1.1, y: 1.05, h: 0.85, kind: 'crate', vaultable: true },
  { id: 'cap_mesa_2', x: 5.4, z: 96, w: 4.4, d: 1.1, y: 1.05, h: 0.85, kind: 'crate', vaultable: true },
  // Catedral Primada: atrio, dos torres y nave.
  ...flight('gr_cat', 24.6, 65, 'x+', 1.4, 11, 0, 0.7),
  { id: 'cat_piso', x: 36.6, z: 65, w: 21.2, d: 16, h: 0.7, kind: 'terrace', climbable: true },
  { id: 'bas_cat_torre_n', x: 29, z: 58.6, w: 4, d: 4, h: 17, kind: 'wall', color: PIEDRA },
  { id: 'bas_cat_torre_s', x: 29, z: 71.4, w: 4, d: 4, h: 17, kind: 'wall', color: PIEDRA },
  wall('bas_cat_muro_n', 28, 29, 60.6, 63.2, 11, PIEDRA),
  wall('bas_cat_muro_s', 28, 29, 66.8, 69.4, 11, PIEDRA),
  wall('bas_cat_arco', 28, 29, 63.2, 66.8, 6.4, PIEDRA, 4.6),
  wall('bas_cat_lado_n', 31, 47.2, 57, 57.9, 10, PIEDRA),
  wall('bas_cat_lado_s', 31, 47.2, 72.1, 73, 10, PIEDRA),
  wall('bas_cat_fondo', 46.4, 47.2, 57.9, 72.1, 10, PIEDRA),
  ...[33.6, 36.6, 39.6].flatMap((x, i): BoxObstacle[] => [61.2, 68.8].map((z, k) => ({ id: `bas_cat_banca_${i}${k}`, x, z, w: 0.7, d: 4.4, y: 0.7, h: 0.8, kind: 'crate', vaultable: true }))),
  { id: 'bas_cat_altar', x: 44.4, z: 65, w: 3.4, d: 8, h: 1.3, kind: 'terrace', climbable: true },
  block('bar_colegio', 27, 47, 78, 91, 11, 1),
  // Lo que quedó de la última marcha.
  cone('bol_sep_1', -9, 55), cone('bol_sep_2', 6, 57), cone('bol_sep_3', -15, 71, true), cone('bol_sep_4', 14, 76), cone('bol_sep_5', -5, 81),
  { id: 'bol_saco_1', x: -3.6, z: 84, w: 2.8, d: 0.95, h: 1.05, kind: 'barricade', vaultable: true },
  { id: 'bol_saco_2', x: 5, z: 84, w: 2.8, d: 0.95, h: 1.05, kind: 'barricade', vaultable: true },
  { id: 'bol_caja', x: -20, z: 82, w: 2.4, d: 2.4, h: 1.25, kind: 'crate', climbable: true },
  ...stall('bol_1', -19, 60, '#7c2f28', true), ...stall('bol_2', 17, 56.4, '#35506b'),
  car('bol_micruss', 'micruss', 14, 66, 1, '#7d2a26'), car('bol_logan', 'logan', -21.4, 37, 1), car('bol_i10', 'i10', 19.6, 45, 0, '#c9c6bd'),
  car('bol_camion', 'camion', -41, 64, 0, '#6b6a5e'),

  // === LA CANDELARIA ===
  casa('a', 33, 44, 11, 19, 0), casa('b', 33, 44, 19, 28, 2),
  ...flight('gr_casab', 27.4, 26.6, 'x+', 5.6, 1.8, 0, 3.5),
  // Casa de patio: zaguán hacia el callejón y escalera a la azotea.
  casa('norte', 47.5, 72, 11, 15, 1), casa('sur', 47.5, 72, 24, 28, 5), casa('oriente', 64, 72, 15, 24, 3),
  casa('zaguan_n', 47.5, 54, 15, 18.3, 4), casa('zaguan_s', 47.5, 54, 20.9, 24, 4),
  wall('zaguan_dintel', 47.5, 54, 18.3, 20.9, 0.9, CASAS[4], 2.6),
  ...flight('gr_patio', 58.4, 23.05, 'x+', 5.6, 1.8, 0, 3.5),
  { id: 'patio_fuente', x: 60.8, z: 17.6, w: 2.4, d: 2.4, h: 0.6, kind: 'terrace', climbable: true },
  // Tablas entre azoteas, por encima del callejón.
  { id: 'tabla_1', x: 45.75, z: 13.4, w: 4.4, d: 1.1, y: 3.3, h: 0.2, kind: 'terrace', climbable: true },
  { id: 'azotea_caja_1', x: 40.6, z: 21.4, w: 1.8, d: 1.8, y: 3.5, h: 1, kind: 'crate', vaultable: true },
  { id: 'azotea_caja_2', x: 60.6, z: 12.6, w: 1.8, d: 1.8, y: 3.5, h: 1, kind: 'crate', vaultable: true },
  // Chichería.
  wall('chi_back', 33, 33.65, 31.5, 41, 4, CASAS[2]), wall('chi_norte', 33, 44, 31.5, 32.15, 4, CASAS[2]), wall('chi_sur', 33, 44, 40.35, 41, 4, CASAS[2]),
  wall('chi_front_n', 43.35, 44, 31.5, 35.2, 4, CASAS[2]), wall('chi_front_s', 43.35, 44, 37.2, 41, 4, CASAS[2]),
  { id: 'chi_barra', x: 36.4, z: 36.2, w: 1, d: 5, h: 1.05, kind: 'crate', vaultable: true },
  { id: 'chi_mesa', x: 40.4, z: 38.6, w: 1.6, d: 1.6, h: 0.8, kind: 'crate', vaultable: true },
  block('mus_casa', 33, 44, 43.6, 53.4, 7, 0),
  // Embudo: callejón que parece no tener salida y abre a un patio escondido.
  block('emb_w', 47.5, 56, 31.5, 53.4, 7, 3), block('emb_e', 59.2, 72, 31.5, 44, 8, 1), block('emb_s', 56, 72, 52, 53.4, 4, 5),
  { id: 'emb_caja', x: 56.8, z: 39, w: 1.2, d: 1.4, h: 1.1, kind: 'crate', vaultable: true },
  { id: 'emb_jardin', x: 65, z: 48.2, w: 5, d: 2.6, h: 0.6, kind: 'terrace', climbable: true },
  car('can_i10', 'i10', 30.6, 34.6, 0, '#2f4f78'), car('can_moto', 'moto', 46.6, 30.6, 1, '#4b5c49'),
  cone('can_sep', 45.8, 55.2), cone('can_sep_2', 30.4, 49),
  // Teatro: se entra por la calle de atrás de la catedral.
  wall('tea_norte', 52, 71.9, 57, 57.65, 6.5, '#8a4a36'), wall('tea_sur', 52, 71.9, 74.35, 75, 6.5, '#8a4a36'), wall('tea_fondo', 71.25, 71.9, 57, 75, 6.5, '#8a4a36'),
  wall('tea_front_n', 52, 52.65, 57, 64.4, 6.5, '#8a4a36'), wall('tea_front_s', 52, 52.65, 67.6, 75, 6.5, '#8a4a36'),
  wall('tea_dintel', 52, 52.65, 64.4, 67.6, 3.3, '#8a4a36', 3.2),
  ...[56.6, 59.4, 62.2].flatMap((x, i): BoxObstacle[] => [61.2, 70.8].map((z, k) => ({ id: `tea_silla_${i}${k}`, x, z, w: 0.8, d: 5.4, h: 0.85, kind: 'crate', vaultable: true }))),
  { id: 'tea_tarima', x: 68.4, z: 66, w: 5.6, d: 12, h: 0.7, kind: 'terrace', climbable: true },
  block('sur_b1', 52, 71.9, 79, 91, 10, 4),
];

export const GROWN_DOORS: InteractiveDoorDef[] = [
  { id: 'door_chicheria', hingeX: 43.68, hingeZ: 35.2, w: 0.22, d: 2, h: 2.55, orientation: 'ns', openDir: -1, label: 'Puerta de la chichería' },
];

export const GROWN_INTERIORS: InteriorFloorDef[] = [
  { id: 'floor_galeria', x: -41, z: 9, w: 13.2, d: 13.2, y: 0.04, color: 0x66635a, ceilingY: 4, label: 'Galería San Victorino' },
  { id: 'floor_chicheria', x: 38.5, z: 36.25, w: 10.2, d: 8.7, y: 0.04, color: 0x5c4b3a, ceilingY: 4, label: 'Chichería La Candelaria' },
  { id: 'floor_capitolio', x: 0, z: 96.4, w: 23.2, d: 6.8, y: 1.07, color: 0x77705f, ceilingY: 9.05, label: 'Capitolio' },
  { id: 'floor_catedral', x: 38.4, z: 65, w: 16.8, d: 14.8, y: 0.72, color: 0x6b6257, ceilingY: 10, label: 'Catedral Primada' },
  { id: 'floor_teatro', x: 62, z: 66, w: 19, d: 17.2, y: 0.04, color: 0x4b2f2a, ceilingY: 6.5, label: 'Teatro Colón' },
];

export const GROWN_LOOT: LootNodeSeed[] = [
  // San Victorino.
  { id: 'sv_1', x: -58.8, z: 24, items: { cloth: 3, wood: 1 } },
  { id: 'sv_2', x: -70, z: 28, items: { alcohol: 2, herbs: 1 } },
  { id: 'sv_3', x: -61, z: -14.4, y: 0.875, items: { pistolAmmo: 6, scrap: 2 } },
  { id: 'sv_4', x: -48, z: -30, items: { wood: 3, gunpowder: 1 } },
  { id: 'bus_jimenez_cola', x: -57.9, z: -9.5, y: 0.6, rare: true, items: { gunpowder: 3, cloth: 3, pistolAmmo: 8 } },
  { id: 'sv_galeria', x: -45.6, z: 13.6, rare: true, items: { cloth: 4, scrap: 4, arrows: 4, alcohol: 2 } },
  // Plaza de Bolívar.
  { id: 'bol_1', x: 2, z: 71, y: 0.6, items: { scrap: 2, pistolAmmo: 4 } },
  { id: 'bol_2', x: -22, z: 57, items: { cloth: 2, herbs: 2 } },
  { id: 'bol_3', x: 19, z: 83, items: { gunpowder: 2, scrap: 1 } },
  { id: 'bol_4', x: -40.6, z: 92, items: { wood: 3, arrows: 3 } },
  { id: 'bol_capitolio', x: -9.4, z: 97.6, y: 1.05, rare: true, items: { shotgunAmmo: 5, pistolAmmo: 12, scrap: 4, gunpowder: 3 } },
  { id: 'bol_catedral', x: 44.6, z: 66.4, y: 1.3, rare: true, items: { herbs: 4, alcohol: 4, cloth: 3, shotgunAmmo: 3 } },
  // La Candelaria.
  { id: 'can_1', x: 45.8, z: 21.6, items: { herbs: 2, cloth: 1 } },
  { id: 'can_2', x: 63, z: 20.6, items: { wood: 2, alcohol: 2 } },
  { id: 'can_3', x: 50, z: 95, items: { scrap: 3, pistolAmmo: 4 } },
  { id: 'can_azotea_1', x: 34.6, z: 12.6, y: 3.5, items: { arrows: 5, wood: 2 } },
  { id: 'can_azotea_2', x: 70, z: 25.8, y: 3.5, rare: true, items: { gunpowder: 4, scrap: 4, shotgunAmmo: 4, arrows: 4 } },
  { id: 'can_chicheria', x: 34.9, z: 38.8, rare: true, items: { alcohol: 6, herbs: 3, cloth: 2 } },
  { id: 'can_embudo', x: 70, z: 46.4, rare: true, items: { pistolAmmo: 14, scrap: 4, gunpowder: 3, wood: 3 } },
  { id: 'can_teatro', x: 69.6, z: 70.4, y: 0.7, rare: true, items: { shotgunAmmo: 6, gunpowder: 4, cloth: 4, scrap: 3 } },
];

export const GROWN_RESIDENTS: Array<[EnemyType, number, number]> = [
  ['errante', -64.8, 28], ['chasqueador', -41, 8.6], ['saqueador', -55, -14], ['errante', -60.6, 3],
  ['errante', -8, 64], ['errante', 9, 72], ['errante', -24, 78], ['saqueador', 0, 90.8], ['chasqueador', 38, 65],
  ['chasqueador', 58, 20.8], ['errante', 45.8, 34], ['saqueador', 65, 45.6], ['bruto', 64.6, 66],
];

export const GROWN_FLARES: Array<[number, number]> = [[10, 62], [-54, 14], [45.8, 25]];

/** Nombre del lugar en lo nuevo, o null si es del centro de siempre. */
export function grownZone(x: number, z: number, y: number): string | null {
  if (x < -30 && z < 38) {
    if (x > -48 && z > 2 && z < 16) return 'Galería San Victorino';
    if (x < -54 && x > -63.2 && z > -19 && z < 13.4) return 'Estación San Victorino';
    return x < -42 ? 'San Victorino' : null;
  }
  if (z > 33) {
    if (Math.abs(x) < 12 && z > 85.6) return 'Capitolio';
    if (x > 26 && x < 47.2 && z > 57 && z < 73) return 'Catedral Primada';
    if (x > 52 && z > 57 && z < 75) return 'Teatro Colón';
    if (x < 27) return z < 48 ? 'Calle Once' : 'Plaza de Bolívar';
  }
  if (x > 29.4 && z > 8) {
    if (y > 2.2) return 'Azoteas de La Candelaria';
    if (x < 44 && z > 31.5 && z < 41) return 'Chichería La Candelaria';
    if (x > 56 && z > 31.5 && z < 52) return 'Callejón del Embudo';
    return 'La Candelaria';
  }
  return null;
}
