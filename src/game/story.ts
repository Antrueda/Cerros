import type { Passage } from './districts';
import { helped, MISSIONS, pointId, SURVIVORS, type Goal, type PersonId, type Spot } from './survivors';
import type { BoxObstacle, DistrictId } from './types';

/** La historia principal. Todo se deduce de las marcas de la partida, así que se guarda y se comparte con ellas. */
export type Chapter = 'voz' | 'piezas' | 'antena' | 'noche' | 'decidir' | 'libre';
export type Ending = 'rescate' | 'barrio';
type PieceDistrict = Exclude<DistrictId, 'monserrate'>;
export interface Line { who: string; text: string }

export const PIECES: Record<PieceDistrict, { name: string; at: Spot & { y: number }; found: string }> = {
  centro: {
    name: 'el cristal del transmisor', at: { x: 2, y: 0, z: 62 },
    found: 'Ese es el cristal del transmisor. Los vecinos lo tenían escondido y lo sacaron a la plaza cuando oyeron las campanas.',
  },
  chapinero: {
    name: 'el amplificador', at: { x: -22, y: 0, z: -34 },
    found: 'El amplificador de la emisora de la Sesenta. Con la luz de vuelta se sabe que prende.',
  },
  bolivar: {
    name: 'las baterías', at: { x: -8, y: 17.5, z: -70 },
    found: 'Las baterías de respaldo del cable. Con los motores andando, aquí ya no hacen falta.',
  },
};
const SHORT: Record<PieceDistrict, string> = { centro: 'Cristal', chapinero: 'Amplificador', bolivar: 'Baterías' };
const PLACE: Record<DistrictId, string> = { centro: 'el Centro', chapinero: 'Chapinero', monserrate: 'Monserrate', bolivar: 'Ciudad Bolívar' };
export const PIECE_LIST = Object.keys(PIECES) as PieceDistrict[];

/** El radio del refugio, contra la pared de la casa, y dónde va la antena en la cima. */
export const RADIO = { x: 0, z: 25.25, near: 1.9 };
export const MAST = { x: -8, y: 12, z: -40, near: 2.6 };
export const storyObstacles = (d: DistrictId): BoxObstacle[] =>
  d === 'centro' ? [{ id: 'radio_refugio', x: RADIO.x, z: RADIO.z, w: 1.3, d: 0.6, h: 1.2, kind: 'crate' }]
    : d === 'monserrate' ? [{ id: 'antena', x: MAST.x, y: MAST.y, z: MAST.z, w: 1.3, d: 1.3, h: 9, kind: 'pillar' }] : [];

const has = (done: ReadonlySet<string>, d: PieceDistrict) => done.has(`pie_${d}`);
export const pieceCount = (done: ReadonlySet<string>) => PIECE_LIST.filter((d) => has(done, d)).length;
/** La pieza ya se puede recoger: el barrio cumplió su misión. */
export const pieceOut = (d: DistrictId, done: ReadonlySet<string>): d is PieceDistrict =>
  d !== 'monserrate' && done.has('his_voz') && done.has(`mis_${d}`) && !has(done, d);

export function chapter(done: ReadonlySet<string>): Chapter {
  if (done.has('fin_barrio')) return 'libre';
  if (done.has('his_noche')) return 'decidir';
  if (done.has('his_antena')) return 'noche';
  if (!done.has('his_voz')) return 'voz';
  return pieceCount(done) < PIECE_LIST.length ? 'piezas' : 'antena';
}

/** Con la antena lista la horda ya no llega sola: espera a que se prenda el radio. */
export const calm = (c: Chapter) => c === 'noche' || c === 'decidir';

const mission = (d: DistrictId, done: ReadonlySet<string>, name: string): Goal[] => {
  const m = MISSIONS[d];
  const n = m.points.filter((_, i) => done.has(pointId(d, i))).length;
  return m.points.flatMap((p, i): Goal[] => (done.has(pointId(d, i)) ? [] : [{ x: p.x, y: p.y, z: p.z, kind: 'mision', label: `${name}: ${m.title.toLowerCase()} ${n}/${m.points.length}` }]));
};

/** Los lugares donde se adelanta la historia ahora mismo. En otro barrio, el paso que lleva allá. */
export function storyGoals(d: DistrictId, done: ReadonlySet<string>, passages: ReadonlyArray<Passage>): Goal[] {
  const c = chapter(done);
  const radio = (label: string): Goal[] => (d === 'centro' ? [{ x: RADIO.x, z: RADIO.z, kind: 'mision', label }] : passages.filter((p) => p.to === 'centro').map((p) => ({ x: p.x, y: p.y, z: p.z, kind: 'mision', label: `${label} · Vuelve al Centro` })));
  const go = (to: DistrictId, why: string): Goal[] =>
    // Todos los barrios se conectan por el centro.
    passages.filter((p) => p.to === (d === 'centro' ? to : 'centro')).map((p) => ({ x: p.x, y: p.y, z: p.z, kind: 'mision', label: `${why}: ve a ${PLACE[to]}` }));
  if (c === 'voz') return radio('Contesta el radio del refugio');
  if (c === 'noche') return radio('Prende el radio: la última noche');
  if (c === 'decidir') return radio('Elige qué transmitir');
  if (c === 'antena') {
    if (d !== 'monserrate') return go('monserrate', 'Arma la antena');
    return done.has('mis_monserrate') ? [{ x: MAST.x, y: MAST.y, z: MAST.z, kind: 'mision', label: 'Arma la antena' }] : mission(d, done, 'Antena');
  }
  if (c === 'libre') return [];
  if (d !== 'monserrate' && !has(done, d)) {
    if (!done.has(`mis_${d}`)) return mission(d, done, SHORT[d]);
    return [{ ...PIECES[d].at, kind: 'mision', label: `Recoge ${PIECES[d].name}` }];
  }
  const left = PIECE_LIST.filter((o) => !has(done, o));
  return d === 'centro' ? left.flatMap((o) => go(o, SHORT[o])) : go(left[0], SHORT[left[0]]);
}

export const BEATS: Record<string, { banner: string; lines: Line[] }> = {
  his_voz: {
    banner: 'La señal · Busca las tres piezas de la antena',
    lines: [
      { who: 'Voz en el radio', text: '…¿alguien me copia?… somos varios… no sabemos para dónde coger… si hay alguien, conteste…' },
      { who: 'Mateo', text: '¿Oíste? Hay más gente viva. Con la antena de Monserrate nos oiría toda la ciudad, pero está desarmada.' },
      { who: 'Mateo', text: 'Le faltan el cristal del transmisor, el amplificador y las baterías. Hay una pieza en cada barrio, y la gente de allá sabe dónde.' },
    ],
  },
  ...Object.fromEntries(PIECE_LIST.map((d) => [`pie_${d}`, { banner: `Tienes ${PIECES[d].name}`, lines: [{ who: 'Mateo', text: PIECES[d].found }] }])),
  his_antena: {
    banner: 'La antena quedó armada · Vuelve al refugio',
    lines: [
      { who: 'Voz en el radio', text: '…ahora sí se oye clarito… ¿quién habla?… ¿de dónde transmiten?…' },
      { who: 'Mateo', text: 'Desde aquí se ve la luz de la antena. Cuando prendamos el radio, el ruido los va a traer a todos. Repara las dos entradas y llénate de munición primero.' },
    ],
  },
  his_noche: {
    banner: 'Amaneció y el refugio sigue en pie · Vuelve al radio',
    lines: [{ who: 'Mateo', text: 'Seguimos aquí… La señal está limpia: lo que digas ahora lo oye toda Bogotá. Escoge bien las palabras.' }],
  },
  fin_barrio: {
    banner: 'El refugio ahora es un barrio',
    lines: [{ who: 'Mateo', text: 'Sigue llegando gente, y seguirán llegando los otros. Pero ya no somos cuatro gatos en un patio.' }],
  },
};

export const ENDINGS: Record<Ending, { title: string; offer: string; epilogue: string; names: string }> = {
  rescate: {
    title: 'Pedir rescate',
    offer: 'Das las coordenadas y pides que vengan por la gente. Se salvan todos, pero el refugio queda atrás.',
    epilogue: 'El convoy llegó al tercer día. Subieron primero los niños, los heridos y los viejos; después, todos los demás. El refugio quedó en pie y con el radio prendido, por si alguien más llega.',
    names: 'Salieron contigo',
  },
  barrio: {
    title: 'Llamar a los demás',
    offer: 'Dices dónde están y que aquí hay lugar. Nadie viene a salvarlos, pero dejan de estar solos.',
    epilogue: 'Llegaron de Suba, de Kennedy, de Bosa y de Usme, a pie y con lo que pudieron cargar. El refugio no cabía detrás de un portón: ahora es un barrio, y tiene quien lo cuide.',
    names: 'Lo levantaron contigo',
  },
};
export const neighbors = (done: ReadonlySet<string>) => SURVIVORS.filter((s) => helped(done, s.id));

/** Encima del muro del frente, de los puestos del portón hacia afuera. */
const POSTS = [4.4, -4.4, 5.9, -5.9, 7.4, -7.4, 8.9, -8.8];
export const WALL = { y: 2.5, z: 12.25 };
export function guardPost(id: PersonId, done: ReadonlySet<string>): { x: number; y: number; z: number } {
  return { x: POSTS[neighbors(done).findIndex((s) => s.id === id)] ?? 4.4, ...WALL };
}
