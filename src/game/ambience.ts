import type { DistrictId } from './types';

/** Lugares que suenan distinto. */
export type Ambience = 'calle' | 'plaza' | 'mercado' | 'interior' | 'tunel' | 'bosque' | 'cumbre' | 'charca';

interface Place {
  wind: number;
  windTone: number;
  water: number;
  /** Zumbido de transformadores y ductos. */
  hum: number;
  /** Segundos entre sonidos sueltos, en promedio. */
  every: number;
  day: string[];
  night: string[];
}

export const PLACES: Record<Ambience, Place> = {
  calle: { wind: 0.035, windTone: 330, water: 0, hum: 0.006, every: 9, day: ['perro', 'lata', 'paloma', 'metal', 'disparos', 'chispa'], night: ['perro', 'perro', 'quejido', 'lata', 'grito', 'disparos'] },
  plaza: { wind: 0.055, windTone: 420, water: 0, hum: 0, every: 8, day: ['paloma', 'paloma', 'campana', 'copeton', 'perro'], night: ['perro', 'campana', 'quejido', 'grito'] },
  mercado: { wind: 0.04, windTone: 300, water: 0, hum: 0.004, every: 7, day: ['lona', 'lona', 'lata', 'perro', 'paloma'], night: ['lona', 'lata', 'quejido', 'perro'] },
  interior: { wind: 0.014, windTone: 190, water: 0, hum: 0.014, every: 8, day: ['crujido', 'gota', 'chispa', 'crujido'], night: ['crujido', 'quejido', 'gota', 'chispa'] },
  tunel: { wind: 0.03, windTone: 130, water: 0.006, hum: 0.034, every: 4, day: ['gota', 'gota', 'metal', 'chispa', 'quejido'], night: ['gota', 'gota', 'metal', 'quejido'] },
  bosque: { wind: 0.045, windTone: 560, water: 0.012, hum: 0, every: 4.5, day: ['copeton', 'copeton', 'hojas', 'rama', 'paloma'], night: ['grillos', 'grillos', 'buho', 'rana', 'rama'] },
  cumbre: { wind: 0.095, windTone: 480, water: 0, hum: 0, every: 8, day: ['hojas', 'campana', 'copeton', 'metal'], night: ['grillos', 'buho', 'campana', 'metal'] },
  charca: { wind: 0.03, windTone: 340, water: 0.032, hum: 0, every: 5, day: ['gota', 'copeton', 'paloma', 'rana'], night: ['rana', 'rana', 'grillos', 'gota'] },
};

/** A qué suena un punto del barrio. */
export function pickAmbience(d: DistrictId, x: number, z: number, y: number, roofed: boolean, tunnel: boolean, water: boolean): Ambience {
  if (tunnel) return 'tunel';
  if (roofed) return 'interior';
  if (water) return 'charca';
  if (d === 'monserrate') {
    if (z < -70 && x > -24 && x < 26) return 'mercado';
    return x < -28 || x > 40 ? 'bosque' : y > 5 ? 'cumbre' : 'plaza';
  }
  if (d === 'bolivar') return x > 60 ? 'bosque' : z < -56 ? 'cumbre' : z > 34 && z < 62 && x < 24 ? 'mercado' : 'calle';
  if (d === 'centro') {
    if (x < -44 && z > 10 && z < 46) return 'mercado';
    if (x > -20 && x < 27 && z > 46) return 'plaza';
    return 'calle';
  }
  return z < -36 && Math.abs(x) < 26 ? 'plaza' : 'calle';
}
