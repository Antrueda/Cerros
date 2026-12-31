import type { BoxObstacle } from './types';

/** Piezas con que se arman los barrios: bordes, casas, muros, puestos y vallas. */

export const CASAS = ['#b58d46', '#8f4739', '#5f7f86', '#a8643e', '#7d8a78', '#a87d43'];

/** Hilera de manzanas que cierra el borde; `side` dice hacia dónde dan la cara. */
export function edge(side: 'n' | 's' | 'e' | 'w', id: string, face: number, from: number, to: number, heights: number[]): BoxObstacle[] {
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

/** Piso alto con un hueco para la escalera; `top` es la altura por la que se camina. */
export function slab(id: string, [x0, x1, z0, z1]: number[], [a0, a1, b0, b1]: number[], top: number): BoxObstacle[] {
  return [[x0, x1, z0, b0], [x0, x1, b1, z1], [x0, a0, b0, b1], [a1, x1, b0, b1]]
    .filter(([p, q, r, s]) => q - p > 0.05 && s - r > 0.05)
    .map(([p, q, r, s], i) => ({ id: `piso_${id}_${i}`, x: (p + q) / 2, z: (r + s) / 2, w: q - p, d: s - r, y: top - 0.3, h: 0.3, kind: 'terrace' as const }));
}

/** Casa de un piso con azotea por la que se camina. */
export const casa = (id: string, x0: number, x1: number, z0: number, z1: number, color: number): BoxObstacle =>
  ({ id: `casa_${id}`, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h: 3.5, kind: 'terrace', color: CASAS[color] });

export const block = (id: string, x0: number, x1: number, z0: number, z1: number, h: number, color: number): BoxObstacle =>
  ({ id, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h, kind: 'building', color: CASAS[color] });

export const wall = (id: string, x0: number, x1: number, z0: number, z1: number, h: number, color: string, y = 0): BoxObstacle =>
  ({ id, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h, y, kind: 'wall', color });

/** Puesto de mercado: mesón que se salta y toldo encima. */
export const stall = (id: string, x: number, z: number, color: string, turned = false): BoxObstacle[] => {
  const [w, d] = turned ? [1.6, 3.4] : [3.4, 1.6];
  return [
    { id: `mesa_${id}`, x, z, w, d, h: 1.05, kind: 'crate', vaultable: true },
    { id: `toldo_${id}`, x, z, w: w + 0.9, d: d + 0.9, y: 2.4, h: 0.08, kind: 'wall', color },
  ];
};

/** Baranda roja entre dos puntos, a lo largo de x o de z. */
export const rail = (id: string, x0: number, x1: number, z0: number, z1: number, y = 0.875): BoxObstacle =>
  ({ id: `mon_baranda_${id}`, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0 || 0.12, d: z1 - z0 || 0.12, y, h: 1.05, kind: 'barrier', vaultable: true });

export const cone = (id: string, x: number, z: number, turned = false): BoxObstacle =>
  ({ id, x, z, w: turned ? 0.9 : 3.6, d: turned ? 3.6 : 0.9, h: 1.05, kind: 'barrier', vaultable: true });
