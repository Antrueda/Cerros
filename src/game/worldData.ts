import type {
  BoxObstacle,
  ElectricHazard,
  InteractiveDoorDef,
  InteriorFloorDef,
  ResourceId,
  ToxicZone,
  GarmentId,
} from './types';

import { car, transmilenio } from './traffic';

export interface LootNodeSeed {
  id: string;
  /** Prenda mejorada en vez de suministros. */
  garment?: GarmentId;
  x: number;
  z: number;
  y?: number;
  rare?: boolean;
  items: Partial<Record<ResourceId, number>> & {
    pistolAmmo?: number;
    arrows?: number;
    shotgunAmmo?: number;
  };
}

export const SHELTER_CENTER = { x: 0, z: 22 };
export const SHELTER_GATE = { x: 0, z: 12.2 };
export const WORKBENCH_POS = { x: -5.4, z: 19.8 };

/** Donde se para quien se cambia de ropa. */
export const WARDROBE_POS = { x: -8.3, z: 24 };

export const MONSERRATE_SUMMIT = { x: 0, z: -55, y: 6.4 };
export const TUNNEL_BOUNDS = { minX: -23.5, maxX: -14.5, minZ: -29.5, maxZ: -11.5 };
export const FLOODED_PARK_BOUNDS = { minX: 25.0, maxX: 39.5, minZ: -12.0, maxZ: 6.5 };

export const WORLD_OBSTACLES: BoxObstacle[] = [
  // === EL REFUGIO (LA LOMA) ===
  { id: 'ref_wall_w', x: -11.5, z: 22, w: 1.6, d: 20, h: 3.6, kind: 'wall', color: '#8a4a36' },
  { id: 'ref_wall_e', x: 11.5, z: 22, w: 1.6, d: 20, h: 3.6, kind: 'wall', color: '#8a4a36' },
  { id: 'ref_wall_s', x: 0, z: 32, w: 24.6, d: 1.6, h: 3.6, kind: 'wall', color: '#8a4a36' },
  { id: 'ref_front_w', x: -7.2, z: 12.2, w: 7.4, d: 1.4, h: 2.5, kind: 'wall', color: '#7d4433' },
  { id: 'ref_front_e', x: 7.2, z: 12.2, w: 7.4, d: 1.4, h: 2.5, kind: 'wall', color: '#7d4433' },
  { id: 'ref_bar_w', x: -2.9, z: 10.6, w: 2.8, d: 1.1, h: 1.05, kind: 'barricade', vaultable: true },
  { id: 'ref_bar_e', x: 2.9, z: 10.6, w: 2.8, d: 1.1, h: 1.05, kind: 'barricade', vaultable: true },
  { id: 'workbench', x: -5.4, z: 19.8, w: 2.8, d: 1.2, h: 1.05, kind: 'workbench' },
  { id: 'wardrobe', x: -10.3, z: 24, w: 0.8, d: 1.7, h: 2.1, kind: 'wardrobe' },
  { id: 'ref_crate_1', x: 6.2, z: 20.5, w: 2.2, d: 2.2, h: 1.2, kind: 'crate', climbable: true },
  { id: 'ref_crate_2', x: 6.2, z: 23.0, w: 1.8, d: 1.8, h: 1.0, kind: 'crate', vaultable: true },
  { id: 'ref_house', x: 0, z: 28.4, w: 11.5, d: 5.5, h: 4.8, kind: 'building', color: '#9c5b3e' },

  // === INTERIOR EXPLORABLE #1: FARMACIA LA CANDELARIA (West side, door faces East!) ===
  // Center (-20, 3.5), interior width 7.6 (x:-23.8..-16.2), depth 7.4 (z:-0.2..7.2)
  { id: 'farm_back', x: -24.1, z: 3.5, w: 0.65, d: 8.2, h: 4.0, kind: 'wall', color: '#b58d46' },
  { id: 'farm_north', x: -20.0, z: -0.3, w: 8.8, d: 0.65, h: 4.0, kind: 'wall', color: '#b58d46' },
  { id: 'farm_south', x: -20.0, z: 7.3, w: 8.8, d: 0.65, h: 4.0, kind: 'wall', color: '#b58d46' },
  { id: 'farm_front_n', x: -15.9, z: 1.05, w: 0.65, d: 2.9, h: 4.0, kind: 'wall', color: '#b58d46' },
  { id: 'farm_front_s', x: -15.9, z: 5.95, w: 0.65, d: 2.9, h: 4.0, kind: 'wall', color: '#b58d46' },
  { id: 'farm_counter', x: -21.8, z: 3.5, w: 1.0, d: 3.2, h: 1.0, kind: 'crate', vaultable: true },

  // === INTERIOR EXPLORABLE #2: TALLER EL DORADO (East side, door faces West!) ===
  // Center (19.0, -3.0), interior width 7.6 (x:15.2..22.8), depth 7.6 (z:-6.8..0.8)
  { id: 'tall_back', x: 23.1, z: -3.0, w: 0.65, d: 8.4, h: 4.1, kind: 'wall', color: '#6b675f' },
  { id: 'tall_north', x: 19.0, z: -6.9, w: 8.8, d: 0.65, h: 4.1, kind: 'wall', color: '#6b675f' },
  { id: 'tall_south', x: 19.0, z: 0.9, w: 8.8, d: 0.65, h: 4.1, kind: 'wall', color: '#6b675f' },
  { id: 'tall_front_n', x: 14.9, z: -5.5, w: 0.65, d: 3.0, h: 4.1, kind: 'wall', color: '#6b675f' },
  { id: 'tall_front_s', x: 14.9, z: -0.5, w: 0.65, d: 3.0, h: 4.1, kind: 'wall', color: '#6b675f' },
  { id: 'tall_bench', x: 21.0, z: -3.0, w: 1.1, d: 2.8, h: 1.02, kind: 'workbench' },

  // === ESTACIÓN SUBTERRÁNEA / TÚNEL OSCURO (West-North corridor z:-29.5..-11.5) ===
  { id: 'tun_wall_w', x: -23.9, z: -20.5, w: 0.85, d: 18.4, h: 4.0, kind: 'wall', color: '#454844' },
  { id: 'tun_wall_e', x: -14.1, z: -20.5, w: 0.85, d: 18.4, h: 4.0, kind: 'wall', color: '#454844' },
  { id: 'tun_pil_1', x: -19.0, z: -15.5, w: 0.9, d: 0.9, h: 3.8, kind: 'pillar', color: '#585c56' },
  { id: 'tun_pil_2', x: -19.0, z: -20.5, w: 0.9, d: 0.9, h: 3.8, kind: 'pillar', color: '#585c56' },
  { id: 'tun_pil_3', x: -19.0, z: -25.5, w: 0.9, d: 0.9, h: 3.8, kind: 'pillar', color: '#585c56' },

  // === LA CANDELARIA (Outer colonial backdrop buildings) ===
  { id: 'cand_b1', x: -24, z: 19, w: 10, d: 8, h: 7.5, kind: 'building', color: '#a8643e' },
  { id: 'cand_b3', x: -35, z: -10, w: 11, d: 10, h: 8.2, kind: 'building', color: '#8f4739' },
  { id: 'cand_b4', x: -34, z: -27, w: 10, d: 9, h: 6.8, kind: 'building', color: '#7d8a78' },
  { id: 'cand_low_1', x: -14.2, z: 10.2, w: 1.2, d: 3.4, h: 1.15, kind: 'barrier', vaultable: true },
  { id: 'cand_crate_1', x: -13.2, z: -1.8, w: 2.2, d: 2.0, h: 1.25, kind: 'crate', climbable: true },

  // === AVENIDA SÉPTIMA (Center — Red TransMilenio wreck & Yellow Taxis) ===
  ...transmilenio('septima', 'dual', -4.2, -6.95, true),
  car('taxi_1', 'i10', 5.8, -2, 0),
  car('taxi_2', 'logan', 3.4, -14.8, 1),
  // Pegado al bus: por él se sube al techo.
  car('carro_septima', 'logan', -6.75, -3.4, 2, '#7d8488'),
  car('buseta_taller', 'micruss', 17.4, -13, 2, '#3f6f5c'),
  car('moto_farmacia', 'moto', -14.6, 6.9, 1, '#2c4f8f'),
  { id: 'jersey_1', x: 0.4, z: 2.8, w: 3.6, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },
  { id: 'jersey_2', x: 4.8, z: 5.6, w: 3.4, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },
  { id: 'jersey_3', x: -9.5, z: -2.0, w: 0.9, d: 3.6, h: 1.05, kind: 'barrier', vaultable: true },
  { id: 'jersey_4', x: 1.5, z: -11.5, w: 3.8, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },
  { id: 'jersey_5', x: 1.8, z: -19.5, w: 3.6, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true },

  // === AZOTEAS CONECTADAS CON PUENTE Y TIROLESA (East side of Avenida Séptima) ===
  { id: 'roof_step_1', x: 10.6, z: -4.2, w: 2.4, d: 1.8, h: 0.7, y: 0, kind: 'terrace', climbable: true },
  { id: 'roof_step_2', x: 10.6, z: -5.8, w: 2.4, d: 1.8, h: 1.4, y: 0, kind: 'terrace', climbable: true },
  { id: 'roof_step_3', x: 10.6, z: -7.4, w: 2.4, d: 1.8, h: 2.1, y: 0, kind: 'terrace', climbable: true },
  { id: 'roof_south', x: 10.6, z: -10.2, w: 4.2, d: 4.2, h: 2.8, y: 0, kind: 'terrace', climbable: true },
  { id: 'roof_bridge', x: 10.6, z: -14.7, w: 2.3, d: 5.2, h: 0.25, y: 2.55, kind: 'terrace', climbable: true },
  { id: 'roof_north', x: 10.6, z: -19.4, w: 4.4, d: 4.6, h: 2.8, y: 0, kind: 'terrace', climbable: true },

  // === PARQUE SANTANDER INUNDADO (East beyond Taller El Dorado) ===
  { id: 'park_bench_1', x: 28.4, z: -5.4, w: 2.6, d: 0.9, h: 0.72, kind: 'crate', vaultable: true },
  { id: 'park_bench_2', x: 34.8, z: 2.0, w: 2.6, d: 0.9, h: 0.72, kind: 'crate', vaultable: true },
  { id: 'park_planter', x: 32.0, z: -2.2, w: 3.4, d: 3.4, h: 0.65, kind: 'terrace', climbable: true },

  // === ESCOMBROS ORIENTALES ===
  { id: 'east_b1', x: 24, z: 16, w: 10, d: 9, h: 8.5, kind: 'building', color: '#8f4739' },
  { id: 'east_b3', x: 26, z: -20, w: 11, d: 9, h: 9.5, kind: 'building', color: '#a87d43' },
  { id: 'east_crate_1', x: 16.5, z: 6.5, w: 2.5, d: 2.2, h: 1.3, kind: 'crate', climbable: true },
  { id: 'east_bar_1', x: 13.0, z: 2.4, w: 1.1, d: 3.4, h: 1.08, kind: 'barrier', vaultable: true },
  { id: 'east_crate_2', x: 15.8, z: -19.0, w: 2.2, d: 2.2, h: 1.25, kind: 'crate', climbable: true },

  // === PLAZA DEL MERCADO (North, flanking approach to Monserrate trail) ===
  { id: 'plaza_b1', x: -12, z: -36, w: 10, d: 7, h: 6.5, kind: 'building', color: '#b58d46' },
  { id: 'plaza_b2', x: 13, z: -35, w: 11, d: 8, h: 7.5, kind: 'building', color: '#8a4a36' },
  { id: 'plaza_stall_1', x: -6.5, z: -25.0, w: 3.4, d: 1.6, h: 1.1, kind: 'crate', vaultable: true },
  { id: 'plaza_stall_2', x: 6.8, z: -24.5, w: 3.4, d: 1.6, h: 1.1, kind: 'crate', vaultable: true },
  { id: 'plaza_center', x: 0, z: -27.5, w: 2.8, d: 2.8, h: 1.3, kind: 'crate', climbable: true },

  // === SENDERO Y SANTUARIO DE MONSERRATE (Elevated stone stairs + summit overlook!) ===
  { id: 'mons_step_1', x: 0, z: -31.8, w: 7.6, d: 2.4, h: 0.65, y: 0, kind: 'terrace', climbable: true },
  { id: 'mons_step_2', x: 0, z: -34.0, w: 7.4, d: 2.4, h: 1.3, y: 0, kind: 'terrace', climbable: true },
  { id: 'mons_step_3', x: 0, z: -36.2, w: 7.2, d: 2.4, h: 1.95, y: 0, kind: 'terrace', climbable: true },
  { id: 'mons_step_4', x: 0, z: -38.4, w: 7.2, d: 2.4, h: 2.6, y: 0, kind: 'terrace', climbable: true },
  { id: 'mons_step_5', x: 0, z: -40.6, w: 7.2, d: 2.4, h: 3.25, y: 0, kind: 'terrace', climbable: true },
  { id: 'mons_step_6', x: 0, z: -42.8, w: 7.2, d: 2.4, h: 3.9, y: 0, kind: 'terrace', climbable: true },
  { id: 'mons_step_7', x: 0, z: -45.0, w: 7.6, d: 2.4, h: 4.55, y: 0, kind: 'terrace', climbable: true },
  { id: 'mons_step_8', x: 0, z: -47.2, w: 8.2, d: 2.4, h: 5.2, y: 0, kind: 'terrace', climbable: true },
  { id: 'mons_step_9', x: 0, z: -49.4, w: 9.0, d: 2.6, h: 5.85, y: 0, kind: 'terrace', climbable: true },
  // Panoramic Summit Plaza
  { id: 'mons_summit', x: 0, z: -55.5, w: 18.0, d: 10.6, h: 6.4, y: 0, kind: 'terrace', climbable: true },
  // Monserrate Sanctuary Chapel structure at the back edge of the summit
  { id: 'mons_chapel', x: 0, z: -59.2, w: 7.2, d: 3.2, h: 5.4, y: 6.4, kind: 'wall', color: '#dfd9cc' },
  // Low stone overlook parapet on summit edge (vaultable for heroic leap-roll!)
  { id: 'mons_rail_w', x: -6.2, z: -50.6, w: 4.6, d: 0.75, h: 0.95, y: 6.4, kind: 'barrier', vaultable: true },
  { id: 'mons_rail_e', x: 6.2, z: -50.6, w: 4.6, d: 0.75, h: 0.95, y: 6.4, kind: 'barrier', vaultable: true },
];

export const INTERACTIVE_DOORS: InteractiveDoorDef[] = [
  {
    id: 'door_farmacia',
    hingeX: -15.9,
    hingeZ: 2.5,
    w: 0.22,
    d: 2.0,
    h: 2.55,
    orientation: 'ns',
    openDir: -1,
    label: 'Puerta Farmacia',
  },
  {
    id: 'door_taller',
    hingeX: 14.9,
    hingeZ: -4.0,
    w: 0.22,
    d: 2.0,
    h: 2.55,
    orientation: 'ns',
    openDir: 1,
    label: 'Puerta Taller',
  },
];

export const INTERIOR_FLOORS: InteriorFloorDef[] = [
  {
    id: 'floor_farmacia',
    x: -20.0,
    z: 3.5,
    w: 7.8,
    d: 7.2,
    y: 0.04,
    color: 0x5c5b53,
    ceilingY: 4.0,
    label: 'Farmacia La Candelaria',
  },
  {
    id: 'floor_taller',
    x: 19.0,
    z: -3.0,
    w: 7.8,
    d: 7.4,
    y: 0.04,
    color: 0x4b4e4c,
    ceilingY: 4.1,
    label: 'Taller El Dorado',
  },
  {
    id: 'floor_tunel',
    x: -19.0,
    z: -20.5,
    w: 9.2,
    d: 18.4,
    y: 0.04,
    color: 0x2c2f30,
    ceilingY: 3.9,
    isTunnel: true,
    label: 'Estación Subterránea',
  },
];

export const ELECTRIC_HAZARDS: ElectricHazard[] = [
  { id: 'elec_septima', x: 2.3, z: -0.2, radius: 1.85, poleX: 8.8, poleZ: 4.0 },
  { id: 'elec_tunel', x: -19.0, z: -9.8, radius: 1.9, poleX: -14.2, poleZ: -11.0 },
  { id: 'elec_east', x: 9.4, z: -9.2, radius: 1.8, poleX: 8.8, poleZ: -10.0 },
];

export const TOXIC_ZONES: ToxicZone[] = [
  { id: 'spore_east', x: 15.5, z: -14.5, radius: 5.0 },
  { id: 'spore_tunnel', x: -19.0, z: -20.5, radius: 4.5 },
  { id: 'spore_plaza', x: 0.5, z: -27.5, radius: 4.4 },
];

export const LOOT_SEEDS: LootNodeSeed[] = [
  { id: 'loot_1', x: 7.8, z: 16.2, items: { wood: 2, cloth: 1 } },
  { id: 'loot_2', x: -7.5, z: 15.5, items: { scrap: 2, alcohol: 1 } },
  { id: 'loot_3', x: -12.8, z: 4.5, items: { cloth: 2, herbs: 1, arrows: 2 } },
  { id: 'loot_4', x: 11.2, z: 3.2, items: { scrap: 2, gunpowder: 1 } },
  { id: 'loot_5', x: -1.8, z: -4.2, items: { pistolAmmo: 6, alcohol: 1 } },
  { id: 'loot_6', x: 7.6, z: -5.4, items: { scrap: 2, wood: 2 } },
  { id: 'loot_7', x: -12.2, z: -8.0, items: { gunpowder: 2, cloth: 2 } },
  { id: 'loot_8', x: 12.6, z: -5.5, items: { herbs: 2, alcohol: 2 } },
  { id: 'loot_9', x: 2.8, z: -15.5, items: { shotgunAmmo: 3, scrap: 2 } },
  { id: 'loot_10', x: -10.5, z: -20.5, items: { wood: 3, scrap: 2, arrows: 3 } },
  { id: 'loot_11', x: 12.2, z: -21.0, items: { alcohol: 2, cloth: 2, gunpowder: 1 } },
  { id: 'loot_12', x: 0.0, z: -25.0, items: { scrap: 3, gunpowder: 2, herbs: 2, shotgunAmmo: 2 } },
  { id: 'loot_13', x: 17.8, z: 10.5, items: { wood: 2, scrap: 2 } },
  { id: 'bus_septima_1', x: -3.85, z: -11.9, y: 0.6, items: { cloth: 2, scrap: 1 } },
  { id: 'bus_septima_2', x: -3.85, z: -3.4, y: 0.6, items: { alcohol: 1, pistolAmmo: 4 } },
  { id: 'bus_septima_cola', x: -3.85, z: -0.45, y: 0.6, rare: true, items: { cloth: 3, scrap: 3, herbs: 2, shotgunAmmo: 3 } },
  // Hidden Rare Interior & Landmark Caches!
  {
    id: 'loot_farmacia',
    x: -22.2,
    z: 5.4,
    rare: true,
    items: { alcohol: 3, herbs: 3, cloth: 3, shotgunAmmo: 3 },
  },
  {
    id: 'loot_taller',
    x: 21.4,
    z: -5.2,
    rare: true,
    items: { scrap: 4, gunpowder: 3, wood: 3, pistolAmmo: 10 },
  },
  {
    id: 'loot_tunnel_core',
    x: -21.8,
    z: -22.5,
    rare: true,
    items: { scrap: 4, gunpowder: 3, shotgunAmmo: 4, arrows: 4 },
  },
  {
    id: 'loot_monserrate',
    x: 0.0,
    z: -54.5,
    y: 6.4,
    rare: true,
    items: { scrap: 5, wood: 4, gunpowder: 4, alcohol: 3, pistolAmmo: 12, shotgunAmmo: 4 },
  },
  {
    id: 'loot_park_military',
    x: 32.0,
    z: -2.2,
    y: 0.65,
    rare: true,
    items: { scrap: 4, gunpowder: 3, herbs: 3, shotgunAmmo: 4, pistolAmmo: 8 },
  },
  {
    id: 'loot_rooftop',
    x: 10.6,
    z: -10.2,
    y: 2.8,
    rare: true,
    items: { wood: 3, scrap: 3, arrows: 4, alcohol: 2 },
  },
  // Ropa mejorada: siempre fuera del camino directo.
  { id: 'ropa_camiseta', garment: 'camiseta', x: 8.6, z: 29.8, items: {} },
  { id: 'ropa_manga_larga', garment: 'manga_larga', x: -18.2, z: 6.0, items: {} },
  { id: 'ropa_pantalon', garment: 'pantalon', x: 17.0, z: -5.6, items: {} },
  { id: 'ropa_gorra', garment: 'gorra', x: -4.2, z: -8.4, y: 3.03, items: {} },
  { id: 'ropa_chaleco', garment: 'chaleco', x: 10.6, z: -20.3, y: 2.8, items: {} },
  { id: 'ropa_botas', garment: 'botas', x: -16.0, z: -27.5, items: {} },
  { id: 'ropa_tenis', garment: 'tenis', x: 37.5, z: -9.8, items: {} },
  { id: 'ropa_bermuda', garment: 'bermuda', x: -19.0, z: -34.5, items: {} },
  { id: 'ropa_chaqueta', garment: 'chaqueta', x: 6.4, z: -54.0, y: 6.4, items: {} },
];

export const ENEMY_SPAWN_POINTS: Array<{ x: number; z: number }> = [
  { x: -12, z: -16 },
  { x: 12, z: -16 },
  { x: -6, z: -29 },
  { x: 6, z: -29 },
  { x: -11, z: -4 },
  { x: 12, z: -4 },
  { x: -19, z: -18 },
  { x: 11, z: -24 },
  { x: -19, z: -27 },
];
