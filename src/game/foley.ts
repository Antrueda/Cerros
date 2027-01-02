import type { Clip } from './foleyClips';
import type { District } from './districts';
import type { BoxObstacle } from './types';

export type Surface = Extract<Clip, 'concreto' | 'losa' | 'pasto' | 'tierra' | 'madera' | 'chapa' | 'agua'>;
export interface Spot { x: number; y: number; z: number }

const WOODEN = /Librería|Casa|Teatro|Taller|Apartamento/;
const inside = (x: number, z: number, r: { x: number; z: number; w: number; d: number }) => Math.abs(x - r.x) <= r.w / 2 && Math.abs(z - r.z) <= r.d / 2;

/** De qué es el piso bajo un pie que está a la altura `y`. */
export function surfaceAt(d: Pick<District, 'interiors' | 'water' | 'look'>, obstacles: BoxObstacle[], x: number, z: number, y: number): Surface {
  let under: BoxObstacle | null = null;
  let top = 0.05;
  for (const o of obstacles) {
    const h = (o.y ?? 0) + o.h;
    if (h > top && h <= y + 0.35 && inside(x, z, o)) { under = o; top = h; }
  }
  // Algo más abajo no cuenta: el pie está en el aire o en otro piso.
  if (under && top < y - 0.5) under = null;
  if (under && (under.car || under.kind === 'bus' || under.kind === 'taxi')) return 'chapa';
  if (under && /^(crate|workbench|wardrobe|barricade)$/.test(under.kind)) return 'madera';
  const room = d.interiors.find((f) => Math.abs(f.y - y) < 0.6 && inside(x, z, f));
  if (room) return room.isTunnel ? 'concreto' : WOODEN.test(room.label) ? 'madera' : 'losa';
  const w = d.water;
  if (w && y < 0.3 && x > w.minX && x < w.maxX && z > w.minZ && z < w.maxZ) return 'agua';
  const ground = !under || under.kind === 'terrace';
  if (d.look.paved?.some(([px, pz, pw, pd]) => inside(x, z, { x: px, z: pz, w: pw, d: pd }))) return 'losa';
  if (ground && d.look.ground) return 'pasto';
  if (ground && d.look.hill) return 'tierra';
  if (y < 0.3) {
    if (d.look.manholes.some(([mx, mz]) => Math.hypot(x - mx, z - mz) < 0.5)) return 'chapa';
    if (d.look.sidewalks.some(([sx, sz]) => Math.abs(x - sx) < 1.5 && Math.abs(z - sz) < 1.5)) return 'losa';
  }
  return 'concreto';
}

/** Cómo llega un sonido: volumen, lado (-1 izquierda, 1 derecha) y hasta qué agudo se oye. */
export function hear(ear: Spot & { yaw: number }, at: Spot, reach: number, walled: boolean): { gain: number; pan: number; tone: number } {
  const dx = at.x - ear.x;
  const dz = at.z - ear.z;
  const d = Math.hypot(dx, dz, (at.y - ear.y) * 1.5);
  const gain = (walled ? 0.5 : 1) / (1 + (d / (5 * reach)) ** 1.8);
  // La cámara mira hacia (-sen, -cos) de su giro.
  const side = (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / (d || 1);
  const ahead = (-dx * Math.sin(ear.yaw) - dz * Math.cos(ear.yaw)) / (d || 1);
  const near = Math.min(1, d / 1.5);
  const clear = 18000 / (1 + d / 30) * (ahead < 0 ? 1 + ahead * 0.55 * near : 1);
  return { gain: gain < 0.012 ? 0 : gain, pan: side * 0.85 * near, tone: walled ? Math.min(clear, 1100) : clear };
}
