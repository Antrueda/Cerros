/** Un salto sobre una valla o la subida a una cornisa, de `from` a `to`. */
export interface ParkourMove {
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
  /** Punto del borde de arriba donde se apoyan las manos. */
  edge: { x: number; y: number; z: number };
  /** Pasa al otro lado en vez de quedarse arriba. */
  over: boolean;
}

/** Altura del borde sobre los pies al quedar colgado con los brazos estirados. */
const HANG = 1.95;
/** Momentos de la subida: ya está agarrado y ya tiene la cadera arriba. */
export const GRAB = 0.28;
export const MANTLE = 0.72;

const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function moveDuration(m: ParkourMove): number {
  const flat = Math.hypot(m.to.x - m.from.x, m.to.z - m.from.z);
  return m.over ? Math.min(0.62, Math.max(0.42, flat / 6)) : 0.38 + 0.2 * (m.edge.y - m.from.y);
}

/** Dónde van los pies del personaje en cada momento (`t` de 0 a 1). */
export function movePose(m: ParkourMove, t: number): { x: number; y: number; z: number } {
  const { from, to, edge } = m;
  if (m.over) {
    // La cadera pasa baja sobre la valla: las piernas van recogidas.
    const top = edge.y - 0.46;
    return {
      x: mix(from.x, to.x, t),
      y: t < 0.4 ? mix(from.y, top, ease(t / 0.4)) : t < 0.6 ? top : mix(top, to.y, ease((t - 0.6) / 0.4)),
      z: mix(from.z, to.z, t),
    };
  }
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const d = Math.hypot(dx, dz) || 1;
  const wall = { x: edge.x - (dx / d) * 0.34, z: edge.z - (dz / d) * 0.34 };
  const hang = Math.max(from.y, edge.y - HANG);
  const press = Math.max(hang, edge.y - 0.55);
  if (t < GRAB) {
    const k = ease(t / GRAB);
    return { x: mix(from.x, wall.x, k), y: mix(from.y, hang, k), z: mix(from.z, wall.z, k) };
  }
  if (t < MANTLE) return { ...wall, y: mix(hang, press, ease((t - GRAB) / (MANTLE - GRAB))) };
  const k = (t - MANTLE) / (1 - MANTLE);
  // Primero termina de subir y después avanza: así las piernas no atraviesan el borde.
  return { x: mix(wall.x, to.x, ease(k)), y: mix(press, to.y, ease(k * 1.5)), z: mix(wall.z, to.z, ease(k)) };
}
