import type { BoxObstacle } from './types';

/** Alto de un escalón cómodo. */
const RISER = 0.175;

/**
 * Escalera de verdad: escalones macizos desde el borde bajo (`x`, `z`) hacia `dir`.
 * El último peldaño es el piso de arriba, así que no se dibuja.
 */
export function flight(id: string, x: number, z: number, dir: 'x+' | 'x-' | 'z+' | 'z-', run: number, width: number, base: number, rise: number): BoxObstacle[] {
  const risers = Math.round(rise / RISER);
  const depth = run / (risers - 1);
  const sign = dir[1] === '+' ? 1 : -1;
  return Array.from({ length: risers - 1 }, (_, k) => {
    const along = sign * depth * (k + 0.5);
    const h = base + (rise * (k + 1)) / risers;
    return dir[0] === 'x'
      ? { id: `${id}_${k + 1}`, x: x + along, z, w: depth, d: width, h, kind: 'terrace' as const }
      : { id: `${id}_${k + 1}`, x, z: z + along, w: width, d: depth, h, kind: 'terrace' as const };
  });
}

/** Nombres de peldaños: nada crece ni se apoya sobre ellos. */
export const STAIRS = /^(grada|mons_step|roof_step|azo_(step|n|alto_paso)|bas_grada|gr_[a-z]+)_/;
