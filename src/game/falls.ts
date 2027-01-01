/** Cómo cae un cuerpo: se desploma, sale despedido o se va de bruces. */
export type FallKind = 'desploma' | 'vuela' | 'bruces';
export interface Fall {
  kind: FallKind;
  /** Hacia dónde queda mirando (mundo). */
  yaw: number;
  /** 0..1: cambia la postura final para que no haya dos iguales. */
  seed: number;
  /** Ya estaba de rodillas: cae desde ahí. */
  low?: boolean;
}

/** El cuerpo cae hacia donde lo empuja el golpe. `dir`: sentido del golpe; `yaw`: hacia dónde miraba. */
export function pickFall(dir: { x: number; z: number }, yaw: number, power: number, seed: number): Fall {
  const fromBehind = dir.x * Math.sin(yaw) + dir.z * Math.cos(yaw) > 0.25;
  const along = Math.atan2(dir.x, dir.z);
  if (fromBehind) return { kind: 'bruces', yaw: along, seed };
  return { kind: power >= 0.75 ? 'vuela' : 'desploma', yaw: along + Math.PI, seed };
}
