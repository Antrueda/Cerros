import type { Gate, GateId } from './rules';
import type { ShelterState } from './types';

/** Qué se juega en cada oleada, además de resistir. */
export type GoalKind = 'resistir' | 'sirena' | 'vecino' | 'entradas' | 'final';

/** La sirena sigue llamando refuerzos hasta que alguien la apaga. */
export interface SirenState { x: number; z: number; on: boolean; next: number }
/** Oculto: espera ayuda. `wait` es lo que tardan en descubrirlo. `mate`: sigue al invitado. */
export interface CivilState { x: number; y: number; z: number; yaw: number; hp: number; state: 'oculto' | 'sigue' | 'salvo' | 'muerto'; wait: number; mate: boolean }
export interface HordeGoal { kind: GoalKind; siren: SirenState | null; civil: CivilState | null }

export const CIVIL_NAME = 'Nelson';
export const CIVIL = { hp: 110, wait: 35, share: 0.5, pace: 4.9, near: 2.4, hunters: 3 };
export const SIREN = { every: 5, most: 8, off: 2.4, near: 2.3 };
const SIREN_SPOTS = [[-0.5, -15], [10, -14], [-10, -19]] as const;
const CIVIL_SPOTS = [[9.2, -2.6], [-15, 5]] as const;
/** Por el callejón del oriente llegan desde atrás del refugio. */
export const ALLEY_SPAWNS = [[15, 35], [16, 41], [17, 29], [18, 37], [15.5, 45]] as const;

export const goalOf = (wave: number): GoalKind => (['resistir', 'sirena', 'vecino', 'entradas'] as const)[wave - 1] ?? 'final';
export const twoGates = (k: GoalKind) => k === 'entradas' || k === 'final';

export const GOALS: Record<GoalKind, { name: string; call: string; radio: string | null }> = {
  resistir: { name: 'Resistir en el portón', call: '¡Defiende el portón del refugio!', radio: null },
  sirena: { name: 'Apagar una sirena', call: '¡Apaga la sirena que los llama!', radio: 'Esa sirena los está llamando a todos. ¡Apágala o no van a parar de llegar!' },
  vecino: { name: 'Salvar a un vecino', call: `¡Trae a ${CIVIL_NAME} al refugio!`, radio: `${CIVIL_NAME} quedó atrapado afuera. Tráelo antes de que lo encuentren.` },
  entradas: { name: 'Defender las dos entradas', call: '¡Vienen por las dos entradas!', radio: 'Yo cubro el portón. ¡Cuida la puerta del callejón!' },
  final: { name: 'Sirena y dos entradas', call: '¡Última oleada: la sirena y las dos entradas!', radio: 'Vienen por todos lados y otra sirena los llama. ¡Es ahora o nunca!' },
};

export function startGoal(wave: number, pick = Math.random()): HordeGoal {
  const kind = goalOf(wave);
  const from = <T>(list: readonly T[]) => list[Math.floor(pick * list.length) % list.length];
  const [sx, sz] = from(SIREN_SPOTS);
  const [cx, cz] = from(CIVIL_SPOTS);
  return {
    kind,
    siren: kind === 'sirena' || kind === 'final' ? { x: sx, z: sz, on: true, next: SIREN.every * 2 } : null,
    civil: kind === 'vecino' ? { x: cx, y: 0, z: cz, yaw: Math.PI / 2, hp: CIVIL.hp, state: 'oculto', wait: CIVIL.wait, mate: false } : null,
  };
}

/** Cumplida al caer el último enemigo. Resistir no da premio aparte. */
export function goalWon(g: HordeGoal, shelter: ShelterState): boolean {
  if (g.kind === 'resistir' || g.siren?.on || g.civil?.state === 'muerto') return false;
  return !twoGates(g.kind) || (shelter.integrity > 0 && shelter.sideHp > 0);
}

/** Lo que falta por hacer, en una línea. */
export function goalText(g: HordeGoal, shelter: ShelterState): string {
  if (g.siren?.on) return 'Apaga la sirena: siguen llegando';
  if (g.civil) return {
    oculto: `Busca a ${CIVIL_NAME}`, sigue: `Lleva a ${CIVIL_NAME} al refugio`, salvo: `${CIVIL_NAME} está a salvo`, muerto: `No alcanzaste a salvar a ${CIVIL_NAME}`,
  }[g.civil.state];
  if (twoGates(g.kind)) {
    const pct = (v: number) => (v <= 0 ? 'caída' : `${Math.ceil((v / shelter.maxIntegrity) * 100)}%`);
    return `Portón ${pct(shelter.integrity).replace('caída', 'caído')} · Callejón ${pct(shelter.sideHp)}`;
  }
  return g.siren ? 'Sirena apagada: acaba con los que quedan' : 'Que no entren al refugio';
}

/** A cuál entrada va: la suya si es de la oleada; si no, la más cercana. */
export function gateFor(gates: readonly Gate[], e: { x: number; z: number; gate?: GateId }): Gate {
  const far = (g: Gate) => Math.hypot(e.x - g.x, e.z - g.z);
  return gates.find((g) => g.id === e.gate) ?? gates.reduce((a, b) => (far(b) < far(a) ? b : a));
}
