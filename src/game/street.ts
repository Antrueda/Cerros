import type { CivilState } from './hordes';
import type { Inventory } from './types';

/** Lo que pasa en la calle mientras se explora. Las bengalas van aparte. */
export type StreetKind = 'caravana' | 'rescate' | 'apagon' | 'alcantarilla';
export type Spot = [x: number, z: number];

export interface StreetEvent {
  n: number;
  kind: StreetKind;
  /** Segundos que le quedan. */
  left: number;
  /** La zorrera o la persona atrapada. En la caravana, `sigue` es que va andando. */
  who: CivilState | null;
  /** Adónde va la caravana, y cuánto le faltaba al salir. */
  to: Spot | null;
  far: number;
  /** La caja que devuelve la luz. */
  box: { x: number; y: number; z: number } | null;
  holes: Spot[];
  /** Ya salieron los que atacan, o volvió la luz. */
  sprung: boolean;
  done: boolean;
}

export const CARAVAN = { name: 'Nubia', hp: 190, pace: 1.7, secs: 150, trail: 1.5, near: 3, halt: 5.5, hunters: 3, share: 0.6 };
export const RESCUE = { names: ['Camilo', 'Paola'], hp: 110, wait: 40, secs: 110, near: 2.4, ring: 3.6, share: 0.5 };
export const BLACKOUT = { secs: 85, fix: 2.6, near: 2.3, sight: 0.6 };
export const SEWER = { warn: 2.4, gap: 0.9, climb: 1.5, deep: 1.75, near: 30, clear: 4.5 };

export const rescued = (e: StreetEvent) => RESCUE.names[e.n % 2];

/** Lo que cambia la caravana: una cosa por otra, dos veces por encuentro. */
export const TRADES: ReadonlyArray<{ give: keyof Inventory; n: number; what: string; get: keyof Inventory; m: number; for: string }> = [
  { give: 'scrap', n: 3, what: 'chatarra', get: 'pistolAmmo', m: 8, for: 'balas' },
  { give: 'cloth', n: 2, what: 'tela', get: 'bandages', m: 1, for: 'vendaje' },
  { give: 'wood', n: 3, what: 'madera', get: 'herbs', m: 3, for: 'hierbas' },
  { give: 'scrap', n: 4, what: 'chatarra', get: 'shotgunAmmo', m: 4, for: 'cartuchos' },
];
export const MOST_TRADES = 2;
export const tradeOf = (e: StreetEvent, made: number) => TRADES[(e.n + made) % TRADES.length];

const WEIGHT: Record<StreetKind | 'bengala', number> = { bengala: 3, caravana: 2, rescate: 2, apagon: 2, alcantarilla: 2 };
/** Qué sigue: nunca dos veces lo mismo, y el apagón solo cuando ya hace falta luz. */
export function pickStreet(last: StreetKind | 'bengala' | null, dark: boolean, roll: number): StreetKind | 'bengala' {
  const pool = (Object.keys(WEIGHT) as Array<keyof typeof WEIGHT>).filter((k) => k !== last && (k !== 'apagon' || dark));
  let left = roll * pool.reduce((a, k) => a + WEIGHT[k], 0);
  return pool.find((k) => (left -= WEIGHT[k]) < 0) ?? pool[0];
}

/** Uno de los puntos que quedan entre `min` y `max` metros; `null` si no hay. */
export function spotNear<T extends readonly [number, number]>(spots: readonly T[], x: number, z: number, min: number, max: number, roll: number): T | null {
  const ok = spots.filter(([a, b]) => { const d = Math.hypot(a - x, b - z); return d >= min && d <= max; });
  return ok[Math.floor(roll * ok.length)] ?? null;
}

/** Recorrido de la caravana: sale cerca de quien juega, pero no en su cara, y cruza un buen trecho. */
export function caravanRoute(spots: readonly Spot[], x: number, z: number, roll: number): [Spot, Spot] | null {
  const routes = spots.flatMap((a) => spots.filter((b) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); return d > 22 && d < 75; }).map((b): [Spot, Spot] => [a, b]))
    .filter(([a]) => { const d = Math.hypot(a[0] - x, a[1] - z); return d > 9 && d < 45; });
  return routes[Math.floor(roll * routes.length)] ?? null;
}

export const person = (x: number, y: number, z: number, hp: number, state: CivilState['state'], wait: number): CivilState => ({ x, y, z, yaw: 0, hp, state, wait, mate: false });

/** Detiene el reloj de la horda: hay alguien a quien ayudar. */
export const holdsHorde = (e: StreetEvent | null) => Boolean(e && !e.done && (e.kind === 'caravana' || e.kind === 'rescate'));

/** Una línea para la pantalla. */
export function streetText(e: StreetEvent): string {
  switch (e.kind) {
    case 'caravana': return e.done ? 'La caravana llegó' : `Escolta la zorra de ${CARAVAN.name}`;
    case 'rescate': return e.done ? `${rescued(e)} está a salvo` : e.who!.wait > 0 ? 'Alguien atrapado: no lo han visto' : '¡Lo encontraron! Ayúdalo ya';
    case 'apagon': return 'Apagón: arregla la caja de luz';
    case 'alcantarilla': return e.sprung ? 'Salen de las alcantarillas' : 'Algo golpea las tapas del piso';
  }
}
