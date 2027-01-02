import type { Surface } from './foley';
import { hasLineOfSight } from './aim';
import type { BoxObstacle, EnemyType } from './types';

export interface Flat { x: number; z: number }
export type Role = 'presiona' | 'rodea' | 'cubre';

/** A cuántos metros se oye un paso sobre concreto. */
const STEP = { correr: 9, andar: 4.5, agachado: 1.1 };
const LOUD: Record<Surface, number> = { pasto: 0.55, tierra: 0.7, concreto: 1, losa: 1, madera: 1.2, agua: 1.5, chapa: 1.7 };
export const stepNoise = (gait: keyof typeof STEP, on: Surface, soft = 1) => STEP[gait] * LOUD[on] * soft;

/** Cuánto más lejos oye cada uno: los chasqueadores no ven, pero no se les escapa nada. */
export const HEARING: Record<EnemyType, number> = { errante: 1, chasqueador: 1.5, bruto: 0.8, saqueador: 0.9, jefe: 1.2, trepador: 1.2 };

/** Cómo le sube la sospecha a quien solo oye. `loud`: hasta dónde se oye ahora a la presa. */
export function soundRate(loud: number, dist: number) {
  if (dist <= 1.4) return 1.3;
  const reach = loud * HEARING.chasqueador;
  return reach > dist ? 0.5 + 1.6 * (1 - dist / reach) : -0.5;
}

/** Segundos que te siguen sin verte, los que pasan buscándote y a cuántos de los suyos avisan. */
export const MIND: Record<EnemyType, { grace: number; search: number; call: number; roam: number; walk: number }> = {
  errante: { grace: 1.5, search: 13, call: 7, roam: 6, walk: 1.1 },
  chasqueador: { grace: 0.9, search: 16, call: 0, roam: 5, walk: 1.2 },
  bruto: { grace: 1.6, search: 10, call: 0, roam: 4, walk: 1 },
  saqueador: { grace: 1.8, search: 20, call: 20, roam: 8, walk: 1.5 },
  trepador: { grace: 1.5, search: 15, call: 0, roam: 7, walk: 1.5 },
  jefe: { grace: 99, search: 0, call: 0, roam: 0, walk: 1 },
};

/** Infectados y saqueadores se atacan entre ellos. */
export const rivals = (a: EnemyType, b: EnemyType) => (a === 'saqueador') !== (b === 'saqueador');

/** Papel de cada saqueador del grupo; el que está solo se cuida. */
export function roleOf(team: number[], id: number): Role {
  if (team.length < 2) return 'cubre';
  return (['presiona', 'rodea', 'cubre'] as const)[[...team].sort((a, b) => a - b).indexOf(id) % 3];
}

const HIDES = /^(crate|barrier|taxi|bus|barricade|wall|pillar)$/;

/** Rincones donde alguien pudo meterse cerca de donde lo vieron: los lados tapados de lo que hay alrededor. */
export function hideouts(last: Flat, y: number, from: Flat, obstacles: BoxObstacle[], free: (x: number, z: number) => boolean, most = 4): Flat[] {
  const out: Array<Flat & { d: number }> = [];
  for (const o of obstacles) {
    const base = o.y ?? 0;
    if (!HIDES.test(o.kind) || base > y + 0.5 || base + o.h < y + 0.8 || Math.hypot(o.x - last.x, o.z - last.z) > 11) continue;
    for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const p = { x: o.x + sx * (o.w / 2 + 0.85), z: o.z + sz * (o.d / 2 + 0.85) };
      const d = Math.hypot(p.x - last.x, p.z - last.z);
      if (d > 11 || d < 1 || !free(p.x, p.z)) continue;
      if (hasLineOfSight({ x: from.x, y: y + 1.35, z: from.z }, { x: p.x, y: y + 0.7, z: p.z }, obstacles)) continue;
      out.push({ ...p, d });
    }
  }
  out.sort((a, b) => a.d - b.d);
  // Separados entre sí: no se revisa dos veces la misma caja.
  const picked: Flat[] = [];
  for (const p of out) if (picked.length < most && picked.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 2.5)) picked.push({ x: p.x, z: p.z });
  return picked;
}

/** Dónde ponerse para que algo bajo tape el cuerpo y se pueda disparar por encima. */
export function coverSpot(me: Flat & { y: number }, foe: Flat & { y: number }, obstacles: BoxObstacle[], free: (x: number, z: number) => boolean): Flat | null {
  let best: (Flat & { d: number }) | null = null;
  for (const o of obstacles) {
    const top = (o.y ?? 0) + o.h - me.y;
    if (!HIDES.test(o.kind) || (o.y ?? 0) > me.y + 0.3 || top < 0.7 || top > 1.3) continue;
    const dx = o.x - foe.x;
    const dz = o.z - foe.z;
    // Se pega a la cara que queda de espaldas a quien dispara.
    const side = Math.abs(dx) / (o.w / 2) > Math.abs(dz) / (o.d / 2);
    const p = side
      ? { x: o.x + Math.sign(dx) * (o.w / 2 + 0.75), z: Math.max(o.z - o.d / 2, Math.min(o.z + o.d / 2, me.z)) }
      : { x: Math.max(o.x - o.w / 2, Math.min(o.x + o.w / 2, me.x)), z: o.z + Math.sign(dz) * (o.d / 2 + 0.75) };
    const d = Math.hypot(p.x - me.x, p.z - me.z);
    const range = Math.hypot(p.x - foe.x, p.z - foe.z);
    if (d > 11 || range < 5 || range > 17 || (best && d >= best.d) || !free(p.x, p.z)) continue;
    const from = (h: number) => ({ x: p.x, y: me.y + h, z: p.z });
    const to = { x: foe.x, y: foe.y + 1.5, z: foe.z };
    if (!hasLineOfSight(from(1.35), to, obstacles) || hasLineOfSight(from(0.6), { ...to, y: foe.y + 1.2 }, obstacles)) continue;
    best = { ...p, d };
  }
  return best && { x: best.x, z: best.z };
}

/** Hacia dónde huir: lejos de la presa, a un sitio al que se llegue. */
export function escape(me: Flat, foe: Flat, free: (x: number, z: number) => boolean): Flat | null {
  const away = Math.atan2(me.x - foe.x, me.z - foe.z);
  for (const far of [22, 15, 10]) for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) {
    const p = { x: me.x + Math.sin(away + turn) * far, z: me.z + Math.cos(away + turn) * far };
    if (free(p.x, p.z)) return p;
  }
  return null;
}
