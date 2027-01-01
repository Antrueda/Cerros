import { floorUnder, resolveCircleAABB } from './rules';
import type { BoxObstacle } from './types';

/** El Trepador: se agacha y chilla, y salta a un techo o encima de su presa. */
interface Point { x: number; y: number; z: number }
export interface Leap { from: Point; to: Point; secs: number }

/** Segundos agachado, chillando: el momento para dispararle o moverse. */
export const LEAP_WARNING = 0.65;
const REACH = 8;
const CLIMB = 4;

/** Dónde va en cada momento (`k` de 0 a 1). Al subir, primero trepa por la fachada y al final pasa el borde. */
export function leapAt({ from, to }: Leap, k: number): Point {
  const rise = to.y - from.y;
  const scale = rise > 1.2;
  const go = scale ? k ** 2.4 : k;
  const lift = scale ? 1 - (1 - k) ** 2.6 : k;
  return { x: from.x + (to.x - from.x) * go, y: from.y + rise * lift + (scale ? 0.6 : 1.1) * 4 * k * (1 - k), z: from.z + (to.z - from.z) * go };
}

/** El mejor salto hacia la presa, o `null` si ninguno la acerca sin atravesar algo. */
export function planLeap(from: Point, prey: Point, obstacles: BoxObstacle[]): Leap | null {
  const near = obstacles.filter((o) => Math.abs(o.x - from.x) < o.w / 2 + REACH + 1 && Math.abs(o.z - from.z) < o.d / 2 + REACH + 1);
  const away = (p: Point) => Math.hypot(p.x - prey.x, p.z - prey.z) + Math.abs(p.y - prey.y) * 2;
  const d = Math.hypot(prey.x - from.x, prey.z - from.z) || 1;
  const spots: Array<[x: number, z: number]> = [];
  // Un paso antes de la presa: cae al lado, no dentro de ella.
  if (d < REACH && d > 1) spots.push([prey.x - ((prey.x - from.x) / d) * 1, prey.z - ((prey.z - from.z) / d) * 1]);
  const yaw = Math.atan2(prey.x - from.x, prey.z - from.z);
  for (const r of [2.6, 4.6, 6.6]) for (const a of [0, 0.5, -0.5, 1.1, -1.1]) spots.push([from.x + Math.sin(yaw + a) * r, from.z + Math.cos(yaw + a) * r]);
  const options = spots.map(([x, z]): Point => ({ x, y: floorUnder(x, z, Math.max(from.y, prey.y) + 1, near), z })).sort((a, b) => away(a) - away(b));
  for (const to of options) {
    if (away(to) > away(from) - 1.5) return null;
    if (to.y - from.y > CLIMB) continue;
    const land = resolveCircleAABB(to.x, to.z, to.y, 0.45, near);
    if (Math.hypot(land.x - to.x, land.z - to.z) > 0.01 || Math.abs(land.floorY - to.y) > 0.01) continue;
    const leap = { from: { x: from.x, y: from.y, z: from.z }, to, secs: 0.42 + Math.hypot(to.x - from.x, to.z - from.z) * 0.05 + Math.abs(to.y - from.y) * 0.08 };
    if (clear(leap, near)) return leap;
  }
  return null;
}

function clear(leap: Leap, obstacles: BoxObstacle[]) {
  for (let k = 0.05; k < 0.97; k += 0.05) {
    const p = leapAt(leap, k);
    if (obstacles.some((o) => Math.abs(p.x - o.x) < o.w / 2 + 0.2 && Math.abs(p.z - o.z) < o.d / 2 + 0.2 && p.y + 0.15 < (o.y ?? 0) + o.h && p.y + 1.3 > (o.y ?? 0))) return false;
  }
  return true;
}
