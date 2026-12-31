import type { BoxObstacle, CarModel } from './types';

/** Ancho, largo y alto de cada modelo, en metros y sin espejos. */
const SIZE: Record<Exclude<CarModel, 'bus' | 'dual'>, [number, number, number]> = {
  i10: [1.75, 3.95, 1.6],
  logan: [1.8, 4.25, 1.49],
  micruss: [2.6, 8.4, 3.03],
  camion: [2.6, 8, 3.1],
  moto: [0.7, 2, 1.05],
};

/** Un carro abandonado. `turn` son cuartos de vuelta: 0 mira a +z, 1 a +x. Sin color, es un taxi. */
export function car(id: string, model: keyof typeof SIZE, x: number, z: number, turn: number, color?: string): BoxObstacle {
  const [wide, long, h] = SIZE[model];
  const side = turn % 2 === 1;
  return {
    id, x, z, w: side ? long : wide, d: side ? wide : long, h, kind: 'taxi', car: { model, turn, color },
    ...(model === 'moto' ? { vaultable: true } : { climbable: h < 2 }),
  };
}

export const BUS = { floor: 0.6, half: 1.35, roof: 2.85, top: 3.03, sill: 1.68, lintel: 2.68, doorHalf: 0.65 };
export interface BusPlan {
  /** Media longitud. */
  half: number;
  /** Centro de cada puerta a lo largo del bus; dan al lado -x. */
  doors: number[];
  /** Tramos de sillas del lado contrario, de z a z. */
  seats: Array<[number, number]>;
}
export const BUS_PLANS: Record<'bus' | 'dual', BusPlan> = {
  bus: { half: 5.65, doors: [4.6, 0.445, -3.45], seats: [[-4.4, -1.6], [-0.6, 3.4]] },
  dual: { half: 8.1, doors: [7.05, 2.9, -1, -5.9], seats: [[-6.9, -4.3], [-2.6, 1.6], [2.9, 5.9]] },
};

/** TransMilenio al que se entra: piso, paredes con el hueco de las puertas, techo y sillas. `flip` pone las puertas hacia +x. */
export function transmilenio(id: string, model: 'bus' | 'dual', x: number, z: number, flip = false): BoxObstacle[] {
  const { half, doors, seats } = BUS_PLANS[model];
  const s = flip ? -1 : 1;
  const wall = 0.14;
  const part = (name: string, lx: number, lz: number, w: number, d: number, y: number, h: number, more: Partial<BoxObstacle> = {}): BoxObstacle =>
    ({ id: `bus_${id}_${name}`, x: x + lx * s, z: z + lz * s, w, d, y, h, kind: 'bus', ...more });
  const glass: Partial<BoxObstacle> = { glass: [BUS.sill, BUS.lintel] };
  // Hueco algo más ancho que la puerta dibujada: por el del ancho justo se atora quien entra en diagonal.
  const gaps = doors.map((c): [number, number] => [c - 0.8, c + 0.8]).sort((a, b) => a[0] - b[0]);
  const edges = [-half, ...gaps.flat(), half];
  const side = BUS.half - wall / 2;
  return [
    { ...part('piso', 0, 0, BUS.half * 2, half * 2, 0, BUS.floor), y: undefined, kind: 'terrace', car: { model, turn: flip ? 2 : 0 } },
    part('techo', 0, 0, BUS.half * 2, half * 2, BUS.roof, BUS.top - BUS.roof, { climbable: true }),
    part('lado', side, 0, wall, half * 2, 0, BUS.roof, glass),
    part('frente', 0, half - wall / 2, BUS.half * 2, wall, 0, BUS.roof, { glass: [1.3, BUS.lintel] }),
    part('cola', 0, -half + wall / 2, BUS.half * 2, wall, 0, BUS.roof),
    ...edges.flatMap((a, i): BoxObstacle[] => (i % 2 ? [] : [part(`puertas_${i / 2}`, -side, (a + edges[i + 1]) / 2, wall, edges[i + 1] - a, 0, BUS.roof, glass)])).filter((o) => o.d > 0.05),
    ...seats.map(([a, b], i) => part(`sillas_${i}`, 0.83, (a + b) / 2, 0.78, b - a, BUS.floor, 0.95)),
    part('banca', 0, -half + 0.5, BUS.half * 2, 0.72, BUS.floor, 0.95),
  ];
}
