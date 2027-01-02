import type { BoxObstacle } from './types';

const CELL = 0.5;
const HALF = 106;
const N = (HALF * 2) / CELL;
/** Holgura alrededor de los obstáculos: un cuerpo de 0,45 m y algo de aire. */
const MARGIN = 0.5;
const STEP_UP = 0.72;
const MAX_DROP = 3;
const FAR = 0x3fffffff;

const DIRS = [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1];
const toCell = (v: number) => Math.min(N - 2, Math.max(1, Math.floor((v + HALF) / CELL)));
const center = (i: number) => (i + 0.5) * CELL - HALF;

/** Pasos que faltan hasta la meta desde cada celda; todos los que persiguen lo mismo comparten uno. */
export type FlowField = Int32Array;

/** Mapa de suelo del mundo: altura caminable y celdas ocupadas. shortcut: un solo nivel por celda, sin pasar a la vez por encima y por debajo de un puente. */
export class NavGrid {
  private height = new Float32Array(N * N);
  private blocked = new Uint8Array(N * N);

  constructor(obstacles: BoxObstacle[]) {
    for (const ob of obstacles) {
      if (ob.kind === 'terrace' && !ob.y) this.cover(ob, 0, (c) => { this.height[c] = Math.max(this.height[c], ob.h); });
    }
    for (const ob of obstacles) {
      const base = ob.y ?? 0;
      const step = ob.kind === 'terrace' ? STEP_UP : 0.38;
      this.cover(ob, MARGIN, (c) => {
        const h = this.height[c];
        if (base + ob.h - step > h && base < h + 1.75) this.blocked[c] = 1;
      });
    }
    for (let i = 0; i < N; i++) for (const c of [i, (N - 1) * N + i, i * N, i * N + N - 1]) this.blocked[c] = 1;
  }

  private cover(ob: BoxObstacle, grow: number, fn: (c: number) => void) {
    for (let j = toCell(ob.z - ob.d / 2 - grow); j <= toCell(ob.z + ob.d / 2 + grow); j++) {
      if (Math.abs(center(j) - ob.z) > ob.d / 2 + grow) continue;
      for (let i = toCell(ob.x - ob.w / 2 - grow); i <= toCell(ob.x + ob.w / 2 + grow); i++) {
        if (Math.abs(center(i) - ob.x) <= ob.w / 2 + grow) fn(j * N + i);
      }
    }
  }

  static cell(x: number, z: number) {
    return toCell(z) * N + toCell(x);
  }

  /** Cabe alguien de pie ahí. */
  free(x: number, z: number) {
    return !this.blocked[NavGrid.cell(x, z)];
  }

  floor(x: number, z: number) {
    return this.height[NavGrid.cell(x, z)];
  }

  /** Se puede pasar de `a` a su vecina `b`. */
  private open(a: number, b: number) {
    if (this.blocked[b]) return false;
    const rise = this.height[b] - this.height[a];
    return rise <= STEP_UP && rise >= -MAX_DROP;
  }

  /** La celda está al mismo nivel: el borde de una azotea no cuenta para quien pasa por debajo. */
  private level(c: number, y: number) {
    return this.height[c] <= y + STEP_UP;
  }

  /** Celda libre más cercana; quien se pega a un muro queda dentro de la holgura. */
  private freeCells(x: number, y: number, z: number, drop = Infinity): number[] {
    const ci = toCell(x);
    const cj = toCell(z);
    for (let r = 0; r <= 6; r++) {
      const out: number[] = [];
      for (let j = Math.max(1, cj - r); j <= Math.min(N - 2, cj + r); j++) {
        for (let i = Math.max(1, ci - r); i <= Math.min(N - 2, ci + r); i++) {
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) === r && !this.blocked[j * N + i] && this.level(j * N + i, y) && this.height[j * N + i] >= y - drop) out.push(j * N + i);
        }
      }
      if (out.length) return out;
    }
    return [];
  }

  /** Distancia a la meta desde todo el mapa. Costos 5 y 7: recto y en diagonal. */
  field(x: number, y: number, z: number): FlowField {
    const dist = new Int32Array(N * N).fill(FAR);
    const buckets: number[][] = Array.from({ length: 8 }, () => []);
    // Sobre un puente se entra por la azotea de al lado, no por la calle de abajo.
    const level = this.freeCells(x, y, z, 1);
    const away = (c: number) => Math.hypot(center(c % N) - x, center(Math.floor(c / N)) - z);
    const near = Math.min(...level.map(away)) + CELL;
    const same = level.filter((c) => away(c) <= near);
    for (const c of same.length ? same : this.freeCells(x, y, z)) { dist[c] = 0; buckets[0].push(c); }
    let left = buckets[0].length;
    for (let d = 0; left > 0; d++) {
      const bucket = buckets[d % 8];
      // Los vecinos entran siempre en otro cubo, porque cada paso cuesta entre 1 y 7.
      for (const c of bucket) {
        left--;
        if (dist[c] !== d) continue;
        for (let k = 0; k < 8; k++) {
          const n = c + DIRS[k];
          const nd = d + (k < 4 ? 5 : 7);
          // Se recorre desde la meta: quien camina va de `n` hacia `c`.
          if (nd >= dist[n] || this.blocked[n] || !this.open(n, c)) continue;
          if (k > 3 && !this.corner(n, c)) continue;
          dist[n] = nd;
          buckets[nd % 8].push(n);
          left++;
        }
      }
      bucket.length = 0;
    }
    return dist;
  }

  /** En diagonal no se recorta la esquina de un obstáculo. */
  private corner(a: number, b: number) {
    const ai = a % N;
    const bi = b % N;
    const p = a - ai + bi;
    const q = b - bi + ai;
    return this.open(a, p) && this.open(a, q) && this.open(p, b) && this.open(q, b);
  }

  /** Se puede caminar en línea recta entre dos puntos. */
  clear(x0: number, z0: number, x1: number, z1: number): boolean {
    const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (CELL * 0.5));
    let prev = NavGrid.cell(x0, z0);
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const c = NavGrid.cell(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t);
      if (c !== prev && !this.open(prev, c)) return false;
      prev = c;
    }
    return true;
  }

  /** Próximo punto al que caminar para llegar a la meta del campo, o null si no hay camino. */
  next(field: FlowField, x: number, y: number, z: number): { x: number; z: number } | null {
    let c = NavGrid.cell(x, z);
    const inside = !this.blocked[c] && this.level(c, y) && field[c] < FAR;
    if (!inside) {
      const near = this.freeCells(x, y, z).filter((n) => field[n] < FAR);
      if (!near.length) return null;
      c = near.reduce((a, b) => (field[b] < field[a] ? b : a));
    }
    let best = { x: center(c % N), z: center(Math.floor(c / N)) };
    if (!inside) return best;
    for (let s = 0; s < 12 && field[c] > 0; s++) {
      let to = c;
      for (let k = 0; k < 8; k++) {
        const n = c + DIRS[k];
        if (field[n] < field[to] && this.open(c, n) && (k < 4 || this.corner(c, n))) to = n;
      }
      if (to === c) break;
      c = to;
      const p = { x: center(c % N), z: center(Math.floor(c / N)) };
      // Se apunta lo más lejos que se ve: así el recorrido no va en zigzag.
      if (s > 0 && !this.clear(x, z, p.x, p.z)) break;
      best = p;
    }
    return best;
  }
}
