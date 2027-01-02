import type { BoxObstacle, HitZone, Inventory, RangedWeaponId } from './types';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

// Límites de la vista vertical: positivo mira hacia abajo.
export const PITCH_MIN = -1.05;
export const PITCH_MAX = 1.05;
export const clampPitch = (p: number) => Math.max(PITCH_MIN, Math.min(PITCH_MAX, p));

export function viewDir(yaw: number, pitch: number): Vec3 {
  const c = Math.cos(pitch);
  return { x: -Math.sin(yaw) * c, y: -Math.sin(pitch), z: -Math.cos(yaw) * c };
}

// === Rayos (dir normalizada). Devuelven la distancia o null ===

export function rayBox(o: Vec3, d: Vec3, ob: BoxObstacle, inflate = 0): number | null {
  const baseY = ob.y ?? 0;
  const min = [ob.x - ob.w / 2 - inflate, baseY - inflate, ob.z - ob.d / 2 - inflate];
  const max = [ob.x + ob.w / 2 + inflate, baseY + ob.h + inflate, ob.z + ob.d / 2 + inflate];
  const os = [o.x, o.y, o.z];
  const ds = [d.x, d.y, d.z];
  let t0 = -Infinity;
  let t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(ds[i]) < 1e-9) {
      if (os[i] < min[i] || os[i] > max[i]) return null;
      continue;
    }
    const a = (min[i] - os[i]) / ds[i];
    const b = (max[i] - os[i]) / ds[i];
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
  }
  // Un rayo que nace dentro de la caja la ignora, para no bloquear a quien está pegado a ella.
  if (t0 > t1 || t0 < 0) return null;
  // Por el vidrio pasan balas y miradas; la cámara llega con holgura y sí se queda adentro.
  const y = o.y + d.y * t0;
  return !inflate && ob.glass && y > ob.glass[0] && y < ob.glass[1] ? null : t0;
}

export function rayWorld(o: Vec3, d: Vec3, maxDist: number, obstacles: BoxObstacle[], inflate = 0): number {
  let best = maxDist;
  if (d.y < -1e-9) best = Math.min(best, Math.max(0, (o.y - inflate) / -d.y));
  for (const ob of obstacles) {
    const t = rayBox(o, d, ob, inflate);
    if (t !== null && t < best) best = t;
  }
  return best;
}

export function hasLineOfSight(a: Vec3, b: Vec3, obstacles: BoxObstacle[]): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return true;
  const d = { x: dx / len, y: dy / len, z: dz / len };
  return !obstacles.some((ob) => {
    const t = rayBox(a, d, ob);
    return t !== null && t < len;
  });
}

function rayColumn(o: Vec3, d: Vec3, cx: number, cz: number, r: number, y0: number, y1: number): number | null {
  const ox = o.x - cx;
  const oz = o.z - cz;
  let t0 = 0;
  let t1 = Infinity;
  const a = d.x * d.x + d.z * d.z;
  const c = ox * ox + oz * oz - r * r;
  if (a < 1e-9) {
    if (c > 0) return null;
  } else {
    const b = ox * d.x + oz * d.z;
    const disc = b * b - a * c;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    t0 = Math.max(t0, (-b - s) / a);
    t1 = (-b + s) / a;
  }
  if (Math.abs(d.y) < 1e-9) {
    if (o.y < y0 || o.y > y1) return null;
  } else {
    const ya = (y0 - o.y) / d.y;
    const yb = (y1 - o.y) / d.y;
    t0 = Math.max(t0, Math.min(ya, yb));
    t1 = Math.min(t1, Math.max(ya, yb));
  }
  return t0 <= t1 ? t0 : null;
}

function raySphere(o: Vec3, d: Vec3, cx: number, cy: number, cz: number, r: number): number | null {
  const ox = o.x - cx;
  const oy = o.y - cy;
  const oz = o.z - cz;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const disc = b * b - (ox * ox + oy * oy + oz * oz - r * r);
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : null;
}

/** Cuerpo humanoide de 1,85 m a escala 1; las medidas siguen a buildEnemyMesh. */
export function rayBody(
  o: Vec3,
  d: Vec3,
  body: { x: number; y: number; z: number; yaw: number; scale: number; /** Centro real de la cabeza cuando el cuerpo está animado. */ head?: Vec3; /** Agachado: el pecho baja con la cabeza. */ low?: boolean },
  headBonus = 0
): { t: number; zone: HitZone } | null {
  const s = body.scale;
  const h = body.head ?? { x: body.x + Math.sin(body.yaw) * 0.09 * s, y: body.y + 1.66 * s, z: body.z + Math.cos(body.yaw) * 0.09 * s };
  const head = raySphere(o, d, h.x, h.y, h.z, (body.head ? 0.16 : 0.21) * s * (1 + headBonus));
  const waist = (body.low ? 0.45 : 0.85) * s;
  const torso = rayColumn(o, d, body.x, body.z, 0.31 * s, body.y + waist, body.y + (body.low ? 1 : 1.5) * s);
  const legs = rayColumn(o, d, body.x, body.z, 0.23 * s, body.y, body.y + waist);
  let best: { t: number; zone: HitZone } | null = null;
  const parts: Array<[HitZone, number | null]> = [['head', head], ['torso', torso], ['legs', legs]];
  for (const [zone, t] of parts) {
    if (t !== null && (!best || t < best.t)) best = { t, zone };
  }
  return best;
}

// === Armas de fuego y de cuerda ===

export type ReserveKey = 'pistolAmmo' | 'shotgunAmmo' | 'arrows' | 'crossbowBolts';

export const RANGED_SPECS: Record<
  RangedWeaponId,
  {
    magSize: number;
    reserve: ReserveKey;
    pellets: number;
    /** Dispersión en radianes apuntando y desde la cadera. */
    aimSpread: number;
    hipSpread: number;
    /** Retroceso vertical en radianes por disparo. */
    recoil: number;
  }
> = {
  pistol: { magSize: 10, reserve: 'pistolAmmo', pellets: 1, aimSpread: 0.003, hipSpread: 0.035, recoil: 0.026 },
  shotgun: { magSize: 2, reserve: 'shotgunAmmo', pellets: 8, aimSpread: 0.045, hipSpread: 0.075, recoil: 0.075 },
  bow: { magSize: 1, reserve: 'arrows', pellets: 1, aimSpread: 0.002, hipSpread: 0.045, recoil: 0.008 },
  ballesta: { magSize: 1, reserve: 'crossbowBolts', pellets: 1, aimSpread: 0.001, hipSpread: 0.04, recoil: 0.018 },
};

/** bloom va de 0 a 1 y sube con cada disparo. */
export function computeSpread(weapon: RangedWeaponId, aiming: boolean, moving: boolean, bloom: number): number {
  const spec = RANGED_SPECS[weapon];
  return (aiming ? spec.aimSpread : spec.hipSpread) + (moving ? 0.014 : 0) + bloom * 0.03;
}

export function spreadDir(d: Vec3, spread: number, rand: () => number = Math.random): Vec3 {
  if (spread <= 0) return d;
  const a = rand() * Math.PI * 2;
  const r = Math.tan(spread) * Math.sqrt(rand());
  // Base perpendicular; la vista nunca es vertical, así que el eje Y sirve de referencia.
  const h = Math.hypot(d.x, d.z);
  const rx = -d.z / h;
  const rz = d.x / h;
  const ux = -rz * d.y;
  const uy = h;
  const uz = rx * d.y;
  const x = d.x + (rx * Math.cos(a) + ux * Math.sin(a)) * r;
  const y = d.y + uy * Math.sin(a) * r;
  const z = d.z + (rz * Math.cos(a) + uz * Math.sin(a)) * r;
  const len = Math.hypot(x, y, z);
  return { x: x / len, y: y / len, z: z / len };
}

export function canReload(inv: Inventory, weapon: RangedWeaponId): boolean {
  const spec = RANGED_SPECS[weapon];
  return inv.mag[weapon] < spec.magSize && inv[spec.reserve] > 0;
}

export function applyReload(inv: Inventory, weapon: RangedWeaponId): Inventory {
  const spec = RANGED_SPECS[weapon];
  const moved = Math.max(0, Math.min(spec.magSize - inv.mag[weapon], inv[spec.reserve]));
  return {
    ...inv,
    [spec.reserve]: inv[spec.reserve] - moved,
    mag: { ...inv.mag, [weapon]: inv.mag[weapon] + moved },
  };
}
