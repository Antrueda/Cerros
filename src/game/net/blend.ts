const TURNS = new Set(['yaw', 'rollYaw']);
/** Avances de una acción: si bajan es que empezó otra, no que va hacia atrás. */
const PROGRESS = new Set(['t', 'melee', 'reload', 'slide', 'grab', 'stagger']);

/** Punto medio entre dos fotos del otro jugador. Lo que no es número cambia a mitad de camino. */
export function blend<T>(a: T, b: T, k: number, key = ''): T {
  if (typeof a === 'number' && typeof b === 'number') {
    if (TURNS.has(key)) return (a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k) as T;
    return (PROGRESS.has(key) && b < a ? b : a + (b - a) * k) as T;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    if (Array.isArray(b)) return b.map((v, i) => blend((a as unknown[])[i], v, k)) as T;
    return Object.fromEntries(Object.entries(b).map(([n, v]) => [n, blend((a as Record<string, unknown>)[n], v, k, n)])) as T;
  }
  return k < 0.5 && a !== undefined ? a : b;
}

/** Se ve al otro con este atraso (ms), para tener siempre una foto antes y otra después. */
const BEHIND = 110;

/** Fotos con la hora de quien las tomó, para verlas al ritmo en que pasaron y no al que llegaron. */
export class Timeline<T> {
  private shots: { at: number; d: T }[] = [];
  /** Diferencia entre los dos relojes, contando el viaje más corto. */
  private lag = Infinity;

  push(at: number, d: T, now: number) {
    // Sube de a poco por si la ruta empeora, y baja de inmediato si mejora.
    this.lag = Math.min(this.lag + 0.4, now - at);
    this.shots.push({ at, d });
    if (this.shots.length > 30) this.shots.shift();
  }

  get last(): T | undefined {
    return this.shots.at(-1)?.d;
  }

  sample(now: number): T | undefined {
    const at = now - this.lag - BEHIND;
    while (this.shots.length > 2 && this.shots[1].at <= at) this.shots.shift();
    const [a, b] = this.shots;
    if (!a || !b) return a?.d;
    return blend(a.d, b.d, Math.min(1, Math.max(0, (at - a.at) / Math.max(1, b.at - a.at))));
  }
}

/** El canal no garantiza el orden: los sucesos van numerados y se entregan en fila. */
export class InOrder {
  private next = 0;
  private early = new Map<number, unknown>();
  take(n: number, d: unknown): unknown[] {
    if (n < this.next) return [];
    this.early.set(n, d);
    const out: unknown[] = [];
    while (this.early.has(this.next)) {
      out.push(this.early.get(this.next));
      this.early.delete(this.next++);
    }
    return out;
  }
}
