import type { MeleeWeaponId, WeaponId } from './types';

/** Un golpe: qué tramo del clip se usa y en qué punto pasa el arma por el blanco. */
export interface Swing {
  clip: string;
  from: number;
  hit: number;
  to: number;
  /** Por dónde viene el arma: 1 desde la derecha, -1 desde la izquierda y 0 de frente o de arriba. */
  side: -1 | 0 | 1;
  hurt: 'pecho' | 'cabeza' | 'atras';
  /** Cuánto dura respecto al golpe normal de esa arma. */
  slow?: number;
  /** Se empuña con las dos manos. */
  two?: boolean;
  /** Estocada: la punta va al frente. */
  point?: boolean;
  /** Gira todo el cuerpo: las piernas lo acompañan aunque se venga caminando. */
  whole?: boolean;
  /** Giro del cuerpo (radianes) para que un clip que pega de lado pegue al frente. */
  turn?: number;
}

export const SWINGS: Record<MeleeWeaponId, [Swing, Swing, Swing]> = {
  // Tajos rápidos de ida y vuelta, y uno de arriba abajo.
  machete: [
    { clip: 'Sword_Regular_A', from: 0, hit: 0.58, to: 0.84, side: 1, hurt: 'pecho' },
    { clip: 'Sword_Regular_B', from: 0, hit: 0.488, to: 0.76, side: -1, hurt: 'cabeza' },
    { clip: 'Sword_Attack', from: 0.06, hit: 0.285, to: 0.9, side: 1, hurt: 'atras', slow: 1.3 },
  ],
  // Revés, estocada a la barriga y barrido con giro.
  varilla: [
    { clip: 'Sword_Regular_B', from: 0, hit: 0.488, to: 0.76, side: -1, hurt: 'cabeza' },
    { clip: 'Punch_Cross', from: 0.1, hit: 0.28, to: 0.85, side: 0, hurt: 'pecho', point: true },
    { clip: 'Sword_Regular_C', from: 0.04, hit: 0.348, to: 0.56, side: 1, hurt: 'atras', slow: 1.35, whole: true },
  ],
  // A dos manos: batazo plano, revés y batazo con vuelta entera.
  bat: [
    { clip: 'Sword_Heavy_Combo', from: 0.07, hit: 0.1135, to: 0.13, side: 1, hurt: 'atras', two: true, whole: true },
    { clip: 'Sword_Regular_B', from: 0, hit: 0.488, to: 0.76, side: -1, hurt: 'cabeza', two: true },
    { clip: 'Sword_Heavy_Combo', from: 0.3, hit: 0.4085, to: 0.447, side: 1, hurt: 'atras', slow: 1.3, two: true, whole: true },
  ],
  // A dos manos: hachazo al hombro, otro en diagonal y el último con salto.
  hacha: [
    { clip: 'TreeChopping_Loop', from: 0, hit: 0.178, to: 0.42, side: 1, hurt: 'cabeza', two: true, turn: 0.85 },
    { clip: 'Sword_Attack', from: 0.1, hit: 0.285, to: 0.85, side: 1, hurt: 'atras', two: true },
    { clip: 'Sword_Heavy_Combo', from: 0.54, hit: 0.609, to: 0.74, side: 0, hurt: 'atras', slow: 1.3, two: true, whole: true },
  ],
};

/** Los saqueadores desarmados pelean a puño. */
export const PUNCHES: [Swing, Swing] = [
  { clip: 'Punch_Cross', from: 0, hit: 0.28, to: 0.9, side: 1, hurt: 'pecho' },
  { clip: 'Punch_Jab', from: 0, hit: 0.28, to: 0.9, side: -1, hurt: 'pecho' },
];

/** Segundos entre pulsar y pegar: las armas pesadas tardan más. */
export const swingContact = (cooldown: number) => Math.min(0.2, Math.max(0.11, cooldown * 0.36));

/** Punto del clip a los `t` segundos: sube rápido hasta el contacto y usa el resto en recuperarse. */
export function swingPose(t: number, cooldown: number, s: Pick<Swing, 'from' | 'hit' | 'to'>, at = swingContact(cooldown)): number {
  return t < at ? s.from + (s.hit - s.from) * (t / at) : s.hit + (s.to - s.hit) * Math.min(1, (t - at) / (cooldown - at));
}

export type DodgeKind = 'lado' | 'atras' | 'rodada';
/** En segundos, m/s y energía. El paso es corto y barato; la rodada saca del apuro. */
export const DODGES: Record<DodgeKind, { secs: number; speed: number; rest: number; stamina: number }> = {
  lado: { secs: 0.26, speed: 8.2, rest: 0.4, stamina: 12 },
  atras: { secs: 0.26, speed: 7.8, rest: 0.42, stamina: 12 },
  rodada: { secs: 0.28, speed: 11.5, rest: 0.52, stamina: 20 },
};

/** `yaw`: hacia el enemigo. De lado o hacia atrás da un paso sin perderlo de vista; hacia él, o sin nadie cerca, rueda. */
export function pickDodge(mx: number, mz: number, yaw: number, facingFoe: boolean): DodgeKind {
  if (!facingFoe) return 'rodada';
  if (Math.hypot(mx, mz) < 0.1) return 'atras';
  const ahead = (mx * Math.sin(yaw) + mz * Math.cos(yaw)) / Math.hypot(mx, mz);
  return ahead > 0.5 ? 'rodada' : ahead < -0.6 ? 'atras' : 'lado';
}

export interface FinisherPart { clip: string; from: number; to: number; secs: number }
export interface Finisher {
  parts: FinisherPart[];
  /** A qué distancia queda uno del otro. */
  gap: number;
  /** Segundos: cuándo entra el arma y cuándo suelta al enemigo ya muerto. */
  hit: number;
  kill: number;
  victim: 'rodillas' | 'clavado' | 'ahogado';
  fall: 'desploma' | 'vuela' | 'bruces';
  two?: boolean;
  point?: boolean;
  /** La izquierda lo sujeta: del hombro o rodeándole el cuello. */
  hold?: 'hombro' | 'cuello';
  /** Le cruza el arma por el cuello y aprieta con las dos manos. */
  choke?: boolean;
  turn?: number;
}

export const FINISHERS: Record<MeleeWeaponId, { front: Finisher; back: Finisher }> = {
  machete: {
    front: {
      parts: [{ clip: 'Punch_Cross', from: 0.02, to: 0.1, secs: 0.16 }, { clip: 'Punch_Cross', from: 0.1, to: 0.3, secs: 0.14 }, { clip: 'Punch_Cross', from: 0.3, to: 0.42, secs: 0.4 }, { clip: 'Punch_Cross', from: 0.42, to: 0.95, secs: 0.35 }],
      gap: 0.82, hit: 0.28, kill: 0.74, victim: 'clavado', fall: 'desploma', point: true, hold: 'hombro',
    },
    back: {
      parts: [{ clip: 'Punch_Cross', from: 0.02, to: 0.1, secs: 0.24 }, { clip: 'Punch_Cross', from: 0.1, to: 0.3, secs: 0.12 }, { clip: 'Punch_Cross', from: 0.3, to: 0.4, secs: 0.5 }, { clip: 'Punch_Cross', from: 0.4, to: 0.9, secs: 0.3 }],
      gap: 0.5, hit: 0.34, kill: 0.88, victim: 'ahogado', fall: 'desploma', point: true, hold: 'cuello',
    },
  },
  varilla: {
    front: {
      parts: [{ clip: 'Sword_Heavy_Combo', from: 0.5, to: 0.58, secs: 0.34 }, { clip: 'Sword_Heavy_Combo', from: 0.58, to: 0.612, secs: 0.11 }, { clip: 'Sword_Heavy_Combo', from: 0.612, to: 0.8, secs: 0.55 }],
      gap: 1.05, hit: 0.44, kill: 0.46, victim: 'rodillas', fall: 'bruces', two: true,
    },
    back: { parts: [{ clip: 'Sword_Block', from: 0.3, to: 0.45, secs: 1.25 }], gap: 0.42, hit: 0.25, kill: 1.05, victim: 'ahogado', fall: 'desploma', choke: true },
  },
  bat: {
    front: {
      parts: [{ clip: 'Sword_Heavy_Combo', from: 0.3, to: 0.4, secs: 0.34 }, { clip: 'Sword_Heavy_Combo', from: 0.4, to: 0.4085, secs: 0.08 }, { clip: 'Sword_Heavy_Combo', from: 0.4085, to: 0.46, secs: 0.5 }],
      gap: 1.05, hit: 0.42, kill: 0.43, victim: 'rodillas', fall: 'vuela', two: true,
    },
    back: { parts: [{ clip: 'Sword_Block', from: 0.3, to: 0.45, secs: 1.25 }], gap: 0.42, hit: 0.25, kill: 1.05, victim: 'ahogado', fall: 'desploma', choke: true },
  },
  hacha: {
    front: {
      parts: [{ clip: 'Sword_Attack', from: 0.06, to: 0.22, secs: 0.36 }, { clip: 'Sword_Attack', from: 0.22, to: 0.3, secs: 0.09 }, { clip: 'Sword_Attack', from: 0.3, to: 0.42, secs: 0.35 }, { clip: 'Sword_Attack', from: 0.42, to: 0.9, secs: 0.35 }],
      gap: 1, hit: 0.44, kill: 0.78, victim: 'rodillas', fall: 'bruces', two: true,
    },
    back: {
      parts: [{ clip: 'TreeChopping_Loop', from: 0.75, to: 1, secs: 0.26 }, { clip: 'TreeChopping_Loop', from: 0, to: 0.18, secs: 0.12 }, { clip: 'TreeChopping_Loop', from: 0.18, to: 0.42, secs: 0.6 }],
      gap: 0.95, hit: 0.37, kill: 0.4, victim: 'clavado', fall: 'bruces', two: true, turn: 0.85,
    },
  },
};

export const finisherSecs = (f: Finisher) => f.parts.reduce((s, p) => s + p.secs, 0);

/** Clip y momento del remate a los `t` segundos. */
export function finisherPose(f: Finisher, t: number): { clip: string; at: number } {
  let left = t;
  for (const [i, p] of f.parts.entries()) {
    if (left <= p.secs || i === f.parts.length - 1) return { clip: p.clip, at: p.from + (p.to - p.from) * Math.min(1, left / p.secs) };
    left -= p.secs;
  }
  return { clip: f.parts[0].clip, at: 0 };
}

/** Estilo de andar de un infectado. */
export interface Shamble {
  kind: 'pesado' | 'cojo' | 'arrastra' | 'suelto';
  /** Pierna mala: 1 la izquierda. */
  side: 1 | -1;
  seed: number;
  /** Cuánto cambia su velocidad. */
  pace: number;
}

/** `roll`: 0..1, propio de cada infectado. */
export function pickShamble(type: string, roll: number): Shamble {
  const side = (roll * 10) % 1 < 0.5 ? 1 : -1;
  const seed = (roll * 97) % 1;
  if (type === 'bruto' || type === 'jefe') return { kind: 'pesado', side, seed, pace: 1 };
  if (type !== 'errante') return { kind: 'suelto', side, seed, pace: 1 };
  return roll < 0.3 ? { kind: 'cojo', side, seed, pace: 0.82 } : roll < 0.52 ? { kind: 'arrastra', side, seed, pace: 0.6 } : { kind: 'suelto', side, seed, pace: 0.95 + seed * 0.17 };
}

export const isBlade = (w: WeaponId) => w === 'machete' || w === 'hacha';
