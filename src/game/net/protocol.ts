import type { AvatarState } from '../avatar';
import type { Fall } from '../falls';
import type { Vec3 } from '../aim';
import type { HordeGoal } from '../hordes';
import type { StreetEvent } from '../street';
import type {
  AgeGroup, BuildPieceId, CharacterProfile, DifficultyId, DistrictId, EnemyAIState, EnemyType, GameMode, Loadout, MeleeWeaponId, RangedWeaponId, ShelterState, WavePhase, WeaponId, WeaponModState,
} from '../types';

/** Lo que cada jugador cuenta de sí mismo, unas veinte veces por segundo. */
export interface MateSnap {
  /** Partida en curso: cambia cada vez que se empieza de nuevo. */
  run: number;
  area: DistrictId;
  /** Está jugando, no en el menú principal. */
  live: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  max: number;
  /** Segundos que le quedan en el piso; 0 si está de pie. */
  down: number;
  pose: AvatarState;
  held: WeaponId | null;
  loadout: Loadout;
  mods: WeaponModState;
  level: number;
  /** Vendaje puesto, de 0 a 1. */
  band: number;
  /** Hacia dónde apunta la linterna, si la lleva encendida. */
  beam: Vec3 | null;
  /** Lo que los enemigos notan. */
  seen: { crouching: boolean; inCover: boolean; inToxic: boolean; inSmoke: boolean; quiet: boolean; gorra: boolean; age: AgeGroup };
  /** A quién está rematando. */
  fin: { id: number; weapon: MeleeWeaponId; back: boolean; t: number; yaw: number } | null;
  grab: number | null;
  ride: { line: string; t: number } | null;
  trolley: { line: string; s: number } | null;
}

export const STATES: EnemyAIState[] = ['patrol', 'investigate', 'chase', 'windup', 'attack', 'recover', 'stagger', 'dead'];
export const KINDS: EnemyType[] = ['errante', 'chasqueador', 'bruto', 'saqueador', 'jefe', 'trepador'];
/** Banderas de una fila. */
export const FLAG = { wave: 1, disarmed: 2, dazed: 4, onGuest: 8, low: 16, feud: 32 };

/** Un enemigo: lista y no objeto, porque van todos diez veces por segundo. */
export type FoeRow = [
  id: number, kind: number, x: number, y: number, z: number, yaw: number, state: number, timer: number,
  hp: number, maxHp: number, posture: number, alert: number, flags: number, trip: number,
  errand: string | 0, climb: unknown,
];

/** Lo que es igual para los dos y cambia despacio. */
export interface Shared {
  wave: number;
  phase: WavePhase;
  timer: number;
  day: number;
  shelter: ShelterState;
  radio: [index: number, progress: number, done: number];
  ally: { x: number; y: number; z: number; yaw: number; away: boolean; fixing: boolean; doing: string | null };
  cabinUp: Record<string, number>;
  /** Objetivo de la oleada, y si la última se ganó cumpliéndolo. */
  goal: HordeGoal | null;
  /** Lo que pasa en la calle. */
  street: StreetEvent | null;
  won: boolean;
}

export type ThrowKind = 'molotov' | 'brick' | 'bottle' | 'smoke' | 'spore';
export interface Build { kind: BuildPieceId; x: number; y: number; z: number }
export interface Flare { x: number; z: number; timer: number }

/** La partida completa, para quien entra. */
export interface Start {
  run: number;
  difficulty: DifficultyId;
  mode?: GameMode;
  area: DistrictId;
  at: { x: number; y: number; z: number; yaw: number };
  collected: string[];
  notes: string[];
  builds: Build[];
  doors: string[];
  flare: Flare | null;
  mods: WeaponModState;
  level: number;
  shared: Shared;
}

/** Un golpe ya calculado por quien lo dio. */
export interface Blow {
  id: number;
  dmg: number;
  crit?: boolean;
  text?: string;
  posture?: number;
  /** Empujón: dirección, fuerza y lado por el que venía el arma. */
  push?: { x: number; z: number; power: number; side: number; blade: boolean; at: Vec3[] };
  hurt?: 'pecho' | 'cabeza' | 'atras';
  stun?: number;
  dazed?: boolean;
  trip?: boolean;
  disarm?: boolean;
  fall?: Fall;
}

export type AttackKind = 'tiro' | 'golpe' | 'embiste';

export type CoopEvent =
  | { t: 'me'; profile: CharacterProfile }
  | { t: 'start'; w: Start }
  /** El invitado quedó por fuera y pide la partida otra vez. */
  | { t: 'again' }
  | { t: 'blow'; b: Blow }
  | { t: 'attack'; id: number; how: AttackKind }
  | { t: 'mark'; ids: string[] }
  | { t: 'note'; id: string }
  | { t: 'door'; id: string; open: boolean }
  | { t: 'shelter'; set: Partial<ShelterState>; fix: number; side: number }
  | { t: 'build'; b: Build }
  /** El bruto rompió una barricada. */
  | { t: 'smash'; x: number; z: number }
  | { t: 'throw'; kind: ThrowKind; at: Vec3; v: Vec3 }
  | { t: 'noise'; x: number; z: number; r: number }
  | { t: 'shot'; w: RangedWeaponId; quiet: boolean; to: Vec3 }
  | { t: 'radio'; id: string; n: number }
  | { t: 'flare'; f: Flare | null }
  | { t: 'horde' }
  /** El invitado apagó la sirena, encontró al vecino, sintonizó el radio o empezó la última noche. */
  | { t: 'goal'; what: 'sirena' | 'vecino' | 'radio' | 'noche' }
  /** El invitado ayudó a la persona atrapada o arregló la caja de luz. */
  | { t: 'street'; what: 'libre' | 'luz'; n: number }
  | { t: 'hour' }
  | { t: 'go'; to: DistrictId }
  | { t: 'travel'; to: DistrictId }
  | { t: 'board'; line: string }
  /** Arrancó el motor que tarda en tomar fuerza. */
  | { t: 'hold'; i: number }
  | { t: 'revive' }
  | { t: 'lost' }
  | { t: 'over'; victory: boolean; ending?: 'rescate' | 'barrio' | null }
  /** Después del final se sigue jugando. */
  | { t: 'back' }
  | { t: 'mateo'; text: string }
  | { t: 'point'; x: number; y: number; z: number; foe: number | null; label: string };

const LIMIT = 400;
export const fine = (...n: unknown[]) => n.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e6);
/** Un punto que se pueda usar sin romper el mundo. */
export const isPoint = (p: unknown): p is Vec3 => {
  const q = p as Vec3;
  return Boolean(q) && fine(q.x, q.y, q.z) && Math.abs(q.x) < LIMIT && Math.abs(q.y) < LIMIT && Math.abs(q.z) < LIMIT;
};
export const isSnap = (s: unknown): s is MateSnap => {
  const m = s as MateSnap;
  return isPoint(m) && fine(m.yaw, m.hp, m.max, m.down, m.run) && Boolean(m.pose?.gunDir && m.seen && m.loadout && m.mods);
};
export const isRow = (r: unknown): r is FoeRow => Array.isArray(r) && fine(...r.slice(0, 14)) && r[6] in STATES && r[1] in KINDS;
