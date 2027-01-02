/** Cómo suelta un remate a la víctima: se desploma, sale despedida o se va de bruces. */
export type FallKind = 'desploma' | 'vuela' | 'bruces';

/** Empujón con que cae un cuerpo: hacia dónde (mundo) y qué tan fuerte, de 0 a 1. El resto lo hace `Ragdoll`. */
export interface Fall {
  x: number;
  z: number;
  power: number;
}

/** `dir`: hacia dónde mira quien remata; `yaw`: hacia dónde mira la víctima. */
export function finisherFall(kind: FallKind, dir: { x: number; z: number }, yaw: number): Fall {
  if (kind === 'bruces') return { x: Math.sin(yaw), z: Math.cos(yaw), power: 0.1 };
  return { x: dir.x, z: dir.z, power: kind === 'vuela' ? 0.9 : 0.05 };
}
