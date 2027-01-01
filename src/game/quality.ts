export type QualityLevel = 'baja' | 'media' | 'alta';
export type QualityChoice = QualityLevel | 'auto';

export const QUALITY_LEVELS: QualityLevel[] = ['baja', 'media', 'alta'];

/** Qué cambia en cada nivel. `shadow` es el lado del mapa de sombras (0 = sin sombras) y `mirror` el alto del reflejo en los charcos.
 * `film` es el suavizado del acabado de cine (0 = sin acabado) y `air` cuánta ceniza flota. */
export const QUALITY: Record<QualityLevel, { pixels: number; shadow: number; lights: number; grass: number; mirror: number; film: number; air: number }> = {
  baja: { pixels: 1, shadow: 0, lights: 3, grass: 0.45, mirror: 0, film: 0, air: 0.35 },
  media: { pixels: 1.4, shadow: 1024, lights: 6, grass: 0.75, mirror: 256, film: 2, air: 0.6 },
  alta: { pixels: 2, shadow: 2048, lights: 10, grass: 1, mirror: 512, film: 4, air: 1 },
};

/**
 * Lo que puede cambiar a mitad de partida. Luces, sombras y acabado son los de `built`: cambiarlos obliga a
 * recompilar todos los materiales y congela el juego un par de segundos.
 */
export function liveQuality(built: QualityLevel, now: QualityLevel) {
  const b = QUALITY[built];
  const n = QUALITY[now];
  return { ...n, lights: b.lights, shadow: b.shadow && Math.min(b.shadow, n.shadow || 512), film: b.film && Math.min(b.film, n.film) };
}

/** Cada cuánto se juzga la fluidez, en segundos. */
export const JUDGE_EVERY = 4;

/**
 * Elige el nivel por la fluidez. Baja apenas el juego se traba; sube solo tras un buen rato fluido,
 * y nunca a un nivel que ya se trabó, para no quedarse yendo y viniendo.
 */
export class AutoQuality {
  private ceiling: number;
  private good = 0;
  constructor(public level: QualityLevel, ceiling: QualityLevel = 'alta') {
    this.ceiling = QUALITY_LEVELS.indexOf(ceiling);
  }

  /** Devuelve true si el nivel cambió. */
  judge(fps: number): boolean {
    const i = QUALITY_LEVELS.indexOf(this.level);
    if (fps < 40) {
      this.good = 0;
      if (i === 0) return false;
      this.ceiling = i - 1;
      this.level = QUALITY_LEVELS[i - 1];
      return true;
    }
    this.good = fps > 55 ? this.good + 1 : 0;
    if (this.good < 5 || i >= this.ceiling) return false;
    this.good = 0;
    this.level = QUALITY_LEVELS[i + 1];
    return true;
  }
}
