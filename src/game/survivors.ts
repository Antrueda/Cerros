import { look, type NpcLook } from './npc';
import type { ZoneId } from './rules';
import type { BoxObstacle, DistrictId, EnemyType, Inventory, ResourceId } from './types';

/**
 * Gente por ayudar, misiones de barrio y pistas. Todo el avance son marcas en `collected`, junto al botín:
 * `hab_` ya se habló, `enc_` encargo cumplido, `sob_` vive en el refugio, `pun_` punto activado, `mis_` misión completa.
 */
export type PersonId = 'rosa' | 'abelardo' | 'yuli' | 'tomas' | 'hernan' | 'blanca' | 'wilmer' | 'luzdary';
export interface Spot { x: number; y?: number; z: number }
interface Place extends Spot { yaw: number }

type Errand =
  | { kind: 'traer'; what: string; at: Spot }
  | { kind: 'llevar'; cost: Partial<Record<ResourceId, number>> }
  | { kind: 'limpiar'; where: string; foes: Array<[EnemyType, number, number]> };

export interface Survivor {
  id: PersonId;
  name: string;
  trade: string;
  look: NpcLook;
  district: DistrictId;
  /** Dónde espera ayuda. */
  at: Place;
  /** Dónde queda en el refugio. */
  home: Place;
  errand: Errand;
  /** El encargo en una línea, para el diario y el indicador. */
  task: string;
  ask: string;
  wait: string;
  thanks: string;
  settled: string;
  perk: string;
}

const person = (id: string, body: 'm' | 'f', profile: Parameters<typeof look>[2], outfit: Parameters<typeof look>[3], own: Parameters<typeof look>[4] = {}) =>
  look(id, body, { eyeColor: '#3a2616', ...profile }, outfit, { infected: false, ...own });

export const SURVIVORS: Survivor[] = [
  {
    id: 'rosa', name: 'Rosa Elvira', trade: 'Enfermera', district: 'centro',
    look: person('rosa', 'f', { skinTone: '#8f5a38', hairStyle: 'recogido_alto', hairColor: '#1b1411', heightCm: 164 }, { top: 'manga_larga', topColor: '#5f9a94', legsColor: '#37585a', shoes: 'tenis', shoesColor: '#d8d4c8' }, { age: 0.35, face: { cheek: 0.4, nose: 0.4 } }),
    at: { x: 35, y: 0.7, z: 64.6, yaw: -1.57 }, home: { x: 8.9, z: 24.6, yaw: -1.57 },
    errand: { kind: 'traer', what: 'el maletín de curaciones', at: { x: 61, y: 0, z: 62 } },
    task: 'Traer el maletín de curaciones del Teatro Colón',
    ask: 'Soy enfermera. Cuando salimos corriendo del Teatro Colón dejé allá mi maletín, entre las sillas. Con eso puedo volver a servir para algo. ¿Me lo trae?',
    wait: 'El maletín quedó entre las sillas del Teatro Colón, al oriente de aquí. Vaya despacio, que adentro duerme uno grande.',
    thanks: 'Está completo. Me voy para su refugio: mientras yo esté, allá no se muere nadie de una herida mal cerrada.',
    settled: 'Después de cada oleada le dejo vendajes listos. Cuídese, que no doy abasto.',
    perk: '2 vendajes después de cada oleada',
  },
  {
    id: 'abelardo', name: 'Don Abelardo', trade: 'Maestro de obra', district: 'centro',
    look: person('abelardo', 'm', { skinTone: '#9c6743', hairStyle: 'corto_tactico', hairColor: '#8f8a82', build: 'robusta', faceShape: 'cuadrada', heightCm: 168 }, { topColor: '#a8632c', outer: 'chaleco', outerColor: '#b8912c', legsColor: '#3b4350', hat: 'ninguno' }, { helmet: '#d8a62a', beard: 0.8, age: 1, face: { nose: 0.9, brow: 0.4 } }),
    at: { x: -54, z: 20, yaw: -1.57 }, home: { x: -5.4, z: 15, yaw: 1.2 },
    errand: { kind: 'llevar', cost: { wood: 10, scrap: 8 } },
    task: 'Llevarle 10 de madera y 8 de chatarra',
    ask: 'Aquí tengo a dos vecinos detrás de una pared que se está cayendo. Consígame diez de madera y ocho de chatarra para apuntalarla y quedamos a mano.',
    wait: 'Diez de madera y ocho de chatarra. Con menos la pared no aguanta.',
    thanks: 'Quedó firme, y los vecinos ya van para donde su familia. Yo me voy con usted: ese portón suyo se ve flojo.',
    settled: 'Después de cada oleada le meto mano al portón. Usted páreles, que yo lo enderezo.',
    perk: 'Repara parte del portón después de cada oleada',
  },
  {
    id: 'yuli', name: 'Yuli Marcela', trade: 'Cocinera', district: 'chapinero',
    look: person('yuli', 'f', { skinTone: '#b07d57', hairStyle: 'largo_lacio', hairColor: '#2c1a12', heightCm: 160 }, { topColor: '#a33b46', legsColor: '#33384a', shoes: 'tenis', shoesColor: '#6a5a4a' }, { pattern: 'rayas', face: { jaw: -0.5, nose: -0.3 } }),
    at: { x: -43, z: -14, yaw: -0.6 }, home: { x: 8.6, z: 28.9, yaw: 3.1 },
    errand: { kind: 'limpiar', where: 'las Galerías', foes: [['errante', -55, 3], ['errante', -59, 8], ['chasqueador', -52.6, 9], ['errante', -57, -3]] },
    task: 'Sacar a los infectados de las Galerías',
    ask: 'Mi restaurante está en las Galerías, aquí al lado, y se me metieron cuatro. Las ollas siguen ahí. Si los saca, le cocino hasta que se acabe el mundo otra vez.',
    wait: 'Todavía oigo ruidos en las Galerías. Cuando queden limpias, hablamos de comida.',
    thanks: '¿Oye? Silencio. Agarro mis ollas y me voy para el refugio. Con sancocho caliente se aguanta más.',
    settled: 'Siéntese y coma. Con el estómago lleno, los golpes duelen menos.',
    perk: '+15 de salud máxima',
  },
  {
    id: 'tomas', name: 'Tomás', trade: 'Radioaficionado', district: 'chapinero',
    look: person('tomas', 'm', { skinTone: '#c0906a', hairStyle: 'corto_tactico', hairColor: '#2a1a10', build: 'delgada', heightCm: 176 }, { top: 'manga_larga', topColor: '#c9b98a', outer: 'chaqueta', outerColor: '#3f5470', legsColor: '#2b2e34', shoes: 'tenis' }, { beard: 0.45, face: { nose: 0.8, long: 0.5 } }),
    at: { x: 54, z: 24, yaw: 2.6 }, home: { x: -3.4, z: 24.2, yaw: 3.1 },
    errand: { kind: 'traer', what: 'las válvulas de radio', at: { x: 58.4, y: 6.4, z: -27 } },
    task: 'Bajar las válvulas de radio del tercer piso del Edificio Calle 60',
    ask: 'Con mi radio se oyen los saqueadores cuando cuentan dónde esconden las cosas. Se me quemaron las válvulas. Hay de repuesto en el tercer piso del edificio de la Sesenta.',
    wait: 'Las válvulas están en el tercer piso del Edificio Calle 60. Si baja por el cable, cae aquí mismo.',
    thanks: '¡Esas son! Monto la antena en su refugio y le voy contando dónde hay alijos.',
    settled: 'Los oigo clarito. Ya le marqué en el radar todos los alijos raros.',
    perk: 'Marca en el radar los alijos raros',
  },
  {
    id: 'hernan', name: 'Hernán Pulido', trade: 'Guardabosques', district: 'monserrate',
    look: person('hernan', 'm', { skinTone: '#a56f4a', hairStyle: 'corto_tactico', hairColor: '#4a4038', build: 'atletica', heightCm: 180 }, { top: 'manga_larga', topColor: '#6d6a44', legsColor: '#4a4733', hat: 'gorra', hatColor: '#3f4a30' }, { beard: 1, age: 0.7, face: { jaw: 0.4, nose: 0.5 } }),
    at: { x: -52, z: 52.6, yaw: 1.57 }, home: { x: 4, z: 14.8, yaw: -2.6 },
    errand: { kind: 'traer', what: 'el arco del abuelo', at: { x: -52, y: 12, z: -56 } },
    task: 'Traer el arco que quedó en la Ermita del bosque',
    ask: 'Cuido este cerro hace veinte años. Arriba, en la ermita, se me quedó el arco de mi abuelo. Con ese no fallo. Siga los puentes de la quebrada y llega.',
    wait: 'La ermita queda en la cima, al fondo del bosque. Los puentes de la quebrada lo llevan.',
    thanks: 'Ni un rasguño. El cerro se cuida solo un tiempo: me voy a cuidar su puerta.',
    settled: 'Le dejo flechas y leña después de cada oleada. El monte da para todos.',
    perk: '4 flechas y 2 de madera después de cada oleada',
  },
  {
    id: 'blanca', name: 'Doña Blanca', trade: 'Artesana', district: 'monserrate',
    look: person('blanca', 'f', { skinTone: '#9a6544', hairStyle: 'recogido_alto', hairColor: '#a7a199', build: 'robusta', faceShape: 'redonda', heightCm: 156 }, { top: 'manga_larga', topColor: '#7a2f3a', outer: 'chaqueta', outerColor: '#8a7a5a', legsColor: '#3a2f38' }, { age: 1, pattern: 'rayas', face: { cheek: 0.6, nose: 0.5 } }),
    at: { x: -12.4, y: 12, z: -33.6, yaw: 1.57 }, home: { x: 3.4, z: 24.2, yaw: 3.1 },
    errand: { kind: 'limpiar', where: 'el mercado', foes: [['saqueador', -3, -82], ['saqueador', 9, -77], ['saqueador', 17, -81], ['errante', -16, -77]] },
    task: 'Echar a los saqueadores del mercado de artesanías',
    ask: 'Treinta años vendiendo ruanas en ese mercado, y ahora unos saqueadores duermen encima de mis tejidos. Sáquelos y le tejo una que no la atraviesa ni un cuchillo.',
    wait: 'Siguen en el mercado, detrás del santuario. Son cuatro: los conté desde la baranda.',
    thanks: 'Ya recogí mi lana. En su refugio monto el telar y a usted le hago la primera.',
    settled: 'Esa ruana es de lana doble. Póngasela siempre, que no es adorno.',
    perk: 'Ruana gruesa: 10 % menos de daño',
  },
  {
    id: 'wilmer', name: 'Wílmer', trade: 'Técnico del cable', district: 'bolivar',
    look: person('wilmer', 'm', { skinTone: '#8a5a3c', hairStyle: 'corto_tactico', hairColor: '#17110d', build: 'media', heightCm: 171 }, { top: 'manga_larga', topColor: '#2f4f78', outer: 'chaleco', outerColor: '#c9622a', legsColor: '#2b333d' }, { helmet: '#d9d6cc', beard: 0.3, age: 0.3, face: { nose: 0.6, jaw: 0.3 } }),
    at: { x: -22.4, y: 7, z: 18, yaw: 1.57 }, home: { x: -7.9, z: 21.6, yaw: 1.57 },
    errand: { kind: 'traer', what: 'la caja de fusibles', at: { x: -21.4, y: 3.5, z: 49.6 } },
    task: 'Traer la caja de fusibles de la estación Juan Pablo II',
    ask: 'Yo le hacía mantenimiento a este cable. Los motores prenden, pero sin fusibles se vuelven a quemar. Hay una caja nueva en la estación que se cayó, la Juan Pablo II, una calle abajo. Está llena de infectados.',
    wait: 'La caja de fusibles quedó en Juan Pablo II, entre las columnas partidas, al lado de la cabina caída.',
    thanks: 'Completica. Con esto el cable no se apaga más. Lléveme a su refugio, que yo sé arreglar todo lo que tenga resortes.',
    settled: 'Después de cada oleada le rearmo las trampas que se dispararon. Y a las torretas les quité el freno.',
    perk: 'Rearma las trampas tras cada oleada y las torretas disparan más rápido',
  },
  {
    id: 'luzdary', name: 'Luz Dary', trade: 'Muralista', district: 'bolivar',
    look: person('luzdary', 'f', { skinTone: '#6f442c', hairStyle: 'rizado_volumen', hairColor: '#120d0b', build: 'atletica', heightCm: 168 }, { topColor: '#d08a2f', legs: 'bermuda', legsColor: '#35506b', shoes: 'tenis', shoesColor: '#c9c3b4' }, { face: { cheek: 0.3, chin: 0.2 } }),
    at: { x: 47, y: 14, z: -39, yaw: 0 }, home: { x: -7.4, z: 26.6, yaw: 3.1 },
    errand: { kind: 'limpiar', where: 'los techos de El Paraíso', foes: [['saqueador', -37, -40], ['saqueador', -29, -40], ['saqueador', 7, -40]] },
    task: 'Echar a los saqueadores de los techos de El Paraíso',
    ask: 'Estos murales los pintamos entre todos. Ahora hay tres saqueadores de afuera montados en nuestros techos, disparándole al que pase. Bájelos de ahí y le enseño por dónde se corre en esta loma.',
    wait: 'Siguen arriba, en los techos de esta misma calle. Por las cajas se sube.',
    thanks: 'Ya se puede caminar mirando para arriba. Me llevo las pinturas: a su refugio le falta color, y a usted le falta saber correr.',
    settled: 'Paso corto en la subida y largo en el plano. Así no se cansa nadie.',
    perk: 'Correr gasta un 15 % menos de resistencia',
  },
];

export interface DistrictMission {
  title: string;
  /** Qué se hace en cada punto. */
  verb: string;
  kind: 'campana' | 'caja' | 'fogata';
  /** `hold`: segundos que tarda en tomar fuerza; hay que quedarse cerca. */
  points: Array<Spot & { foes: Array<[EnemyType, number, number]>; hold?: number }>;
  done: string;
  reward: Partial<Pick<Inventory, 'pistolAmmo' | 'shotgunAmmo' | 'arrows' | 'scrap' | 'gunpowder' | 'cloth' | 'wood' | 'alcohol'>>;
}

export const MISSION_PH = 3;
export const MISSIONS: Record<DistrictId, DistrictMission> = {
  centro: {
    title: 'Tres campanas', verb: 'Tocar la campana', kind: 'campana',
    points: [
      { x: 22.4, z: 60, foes: [['errante', 20, 72], ['errante', 21, 58]] },
      { x: 56.3, z: 23, foes: [['errante', 57.6, 34], ['chasqueador', 58, 48]] },
      { x: -54.5, z: 33, foes: [['errante', -66, 22], ['errante', -60, 23], ['chasqueador', -64, 30]] },
    ],
    done: 'Las tres campanas sonaron: el centro sabe que hay un refugio en pie.',
    reward: { pistolAmmo: 16, shotgunAmmo: 6, gunpowder: 4 },
  },
  chapinero: {
    title: 'Luz para la Sesenta', verb: 'Prender la caja de luz', kind: 'caja',
    points: [
      { x: -45, z: 16, foes: [['errante', -37, 16], ['chasqueador', -36, 8]] },
      { x: 46, z: -14, foes: [['errante', 38, -12], ['errante', 52, -8]] },
      { x: -20, z: -50, foes: [['errante', -30, -52], ['saqueador', -36, -56], ['errante', -24, -47]] },
    ],
    done: 'La Calle Sesenta volvió a tener luz. Desde el refugio se alcanza a ver.',
    reward: { scrap: 8, pistolAmmo: 14, alcohol: 4 },
  },
  monserrate: {
    title: 'Fogatas de aviso', verb: 'Encender la fogata', kind: 'fogata',
    points: [
      { x: -52, y: 12, z: -40, foes: [['errante', -55, -48], ['chasqueador', -38, -54]] },
      { x: 52, y: 12, z: -33, foes: [['errante', 44, -32], ['errante', 54, -40]] },
      { x: -26, y: 12, z: -79, foes: [['errante', -40, -78], ['saqueador', -36, -84], ['errante', -30, -90]] },
    ],
    done: 'Tres fuegos en el cerro: toda Bogotá sabe ahora que aquí hay gente.',
    reward: { arrows: 12, wood: 8, shotgunAmmo: 6 },
  },
  bolivar: {
    title: 'Que el cable vuelva a volar', verb: 'Prender el motor del cable', kind: 'caja',
    points: [
      { x: -11.4, z: 83.6, foes: [['errante', -30, 74], ['errante', -2, 74]] },
      { x: -11.4, y: 7, z: 20, foes: [['errante', -2, 29], ['chasqueador', 12, 29], ['errante', -28, 29]] },
      { x: -11.4, y: 17.5, z: -73.6, hold: 60, foes: [['errante', -4, -64], ['errante', -30, -62], ['chasqueador', 2, -72]] },
    ],
    done: 'El cable vuela otra vez, del Tunal al Mirador. Desde el centro se ven moverse las cabinas.',
    reward: { scrap: 10, pistolAmmo: 16, gunpowder: 5 },
  },
};
export const pointId = (d: DistrictId, i: number) => `pun_${d}_${i}`;

/** El tramo del cable que ya tiene prendidos los motores que necesita. */
export const cableRuns = (d: DistrictId, needs: readonly number[] | undefined, done: ReadonlySet<string>) => (needs ?? []).every((i) => done.has(pointId(d, i)));

/** Lo que cada nota deja ver: el alijo sale en el radar cuando se lee. */
export const CLUES: Record<string, string> = {
  note_farmacia: 'loot_farmacia', note_parque: 'loot_park_military', note_estacion: 'sv_galeria', note_plaza: 'bol_capitolio', note_patio: 'can_embudo', note_teatro: 'can_teatro',
  note_hippies: 'chap_hippies', note_basilica: 'chap_basilica', note_galerias: 'gal_arriba', note_edificio: 'apt_azotea', note_claustro: 'clau_2',
  note_peregrino: 'mon_saqueadores', note_quebrada: 'mq_cascada', note_funicular: 'fun_vagon', note_artesana: 'art_taller', note_santuario: 'mon_altar',
  note_techos: 'ropa_obra', note_ladrillera: 'cbo_horno', note_mirador: 'cbo_terraza',
};

export const helped = (done: ReadonlySet<string>, id: PersonId) => done.has(`sob_${id}`);
/** Un oficio del refugio: dónde se para, hacia dónde mira y qué repite. */
export interface Chore extends Place {
  clip: string;
  secs: number;
  tool?: 'hacha' | 'cucharon' | 'regadera' | 'martillo';
  /** Solo si esa zona ya está construida. */
  zone?: ZoneId;
  /** Por dónde se entra a un puesto pegado a un mueble: de ahí en adelante se acomoda en línea recta. */
  from?: Spot;
}

/** Lo que hace cada quien en el refugio, por turnos. */
export const CHORES: Record<PersonId, Chore[]> = {
  rosa: [
    { x: 9.35, z: 24.6, yaw: 1.57, from: { x: 8.7, z: 24.7 }, clip: 'Interact', secs: 16 },
    { x: 9.2, z: 22.5, yaw: 1.57, from: { x: 8.6, z: 22.6 }, clip: 'Interact', secs: 18, zone: 'enfermeria' },
    { x: 7.35, z: 26.7, yaw: -1.57, from: { x: 8.5, z: 25.7 }, clip: 'Sitting_Idle_Loop', secs: 22, zone: 'cocina' },
    { x: 8.3, z: 24.2, yaw: -1.2, clip: 'Idle_FoldArms_Loop', secs: 10 },
  ],
  abelardo: [
    { x: -5.6, z: 14.6, yaw: Math.PI, clip: 'TreeChopping_Loop', secs: 16, tool: 'martillo' },
    { x: 2.9, z: 13.1, yaw: Math.PI, clip: 'Fixing_Kneeling', secs: 18, tool: 'martillo' },
    { x: -4.4, z: 16.6, yaw: 0.9, clip: 'Idle_FoldArms_Loop', secs: 12 },
  ],
  yuli: [
    { x: 7.1, z: 28.62, yaw: 0, from: { x: 8.25, z: 28.4 }, clip: 'Interact', secs: 20, tool: 'cucharon' },
    { x: 9.3, z: 26.9, yaw: 1.57, from: { x: 8.7, z: 27.7 }, clip: 'Interact', secs: 16, zone: 'cocina' },
    { x: 7.35, z: 27.5, yaw: -1.57, from: { x: 8.6, z: 28.5 }, clip: 'Sitting_Talking_Loop', secs: 20, zone: 'cocina' },
  ],
  tomas: [
    { x: -3.4, z: 24.75, yaw: 0, from: { x: -3.4, z: 23.5 }, clip: 'Sitting_Talking_Loop', secs: 26 },
    { x: -3.4, z: 24.75, yaw: 0, from: { x: -3.4, z: 23.5 }, clip: 'Sitting_Idle_Loop', secs: 18 },
    { x: -0.6, z: 23.6, yaw: 2.4, clip: 'Idle_Talking_Loop', secs: 14 },
  ],
  hernan: [
    { x: 4.8, z: 14.75, yaw: Math.PI, clip: 'TreeChopping_Loop', secs: 20, tool: 'hacha' },
    { x: 6, z: 16.6, yaw: 1.2, clip: 'Idle_FoldArms_Loop', secs: 12 },
    { x: 3.2, z: 17.6, yaw: 2.6, clip: 'Idle_Talking_Loop', secs: 10 },
  ],
  blanca: [
    { x: 3.4, z: 24.75, yaw: 0, from: { x: 3.4, z: 23.5 }, clip: 'Sitting_Talking_Loop', secs: 26 },
    { x: 8.5, z: 17.4, yaw: 1.57, from: { x: 8.1, z: 17.3 }, clip: 'Farm_Watering', secs: 16, tool: 'regadera', zone: 'huerta' },
    { x: 8.5, z: 14.9, yaw: 1.57, from: { x: 8.1, z: 15.7 }, clip: 'Farm_Watering', secs: 14, tool: 'regadera', zone: 'huerta' },
    { x: 2.2, z: 22.6, yaw: 2.6, clip: 'Idle_Talking_Loop', secs: 12 },
  ],
  wilmer: [
    { x: -8.55, z: 21.6, yaw: -1.57, from: { x: -7.9, z: 21.6 }, clip: 'Interact', secs: 20, tool: 'martillo' },
    { x: -6.6, z: 23, yaw: 1.2, clip: 'Idle_FoldArms_Loop', secs: 12 },
    { x: -7.2, z: 22, yaw: 0.4, clip: 'Fixing_Kneeling', secs: 16, tool: 'martillo' },
  ],
  luzdary: [
    { x: -7.4, z: 27.3, yaw: 0, from: { x: -7.4, z: 26.6 }, clip: 'Interact', secs: 22 },
    { x: -8.6, z: 26, yaw: 1, clip: 'Idle_FoldArms_Loop', secs: 12 },
    { x: -7, z: 24, yaw: 2.4, clip: 'Idle_Talking_Loop', secs: 12 },
  ],
};

/** El siguiente oficio que se puede hacer con las zonas que hay. */
export function nextChore(id: PersonId, after: number, zones: readonly ZoneId[]): number {
  const list = CHORES[id];
  for (let k = 1; k <= list.length; k++) {
    const i = (after + k) % list.length;
    if (!list[i].zone || zones.includes(list[i].zone!)) return i;
  }
  return 0;
}

export const isProgress = (id: string) => /^(hab|enc|sob|pun|mis|his|pie|fin)_/.test(id);

/** Lo que trae cada quien a su rincón del refugio. */
const CORNERS: Record<PersonId, [x: number, z: number, w: number, d: number, h: number]> = {
  rosa: [9.95, 24.6, 0.5, 1.1, 0.95], abelardo: [-5.6, 13.9, 1.7, 0.6, 0.85], yuli: [7.1, 29.4, 0.8, 0.8, 0.95],
  tomas: [-3.4, 25.2, 1.3, 0.6, 1.1], hernan: [4.3, 13.8, 1.3, 0.55, 0.8], blanca: [3.4, 25.2, 1.4, 0.5, 1.5],
  wilmer: [-9.3, 21.6, 0.6, 1.4, 0.95], luzdary: [-7.4, 28.1, 1.5, 0.4, 1.7],
};
export const cornerObstacles = (done: ReadonlySet<string>): BoxObstacle[] =>
  SURVIVORS.filter((s) => helped(done, s.id)).map((s) => {
    const [x, z, w, d, h] = CORNERS[s.id];
    return { id: `rincon_${s.id}`, x, z, w, d, h, kind: 'crate' };
  });
const SIZE = { campana: [1.5, 0.3, 2.4], caja: [0.8, 0.6, 1.5], fogata: [1, 1, 0.8] } as const;
export const missionObstacles = (d: DistrictId): BoxObstacle[] =>
  MISSIONS[d].points.map((p, i) => {
    const [w, dep, h] = SIZE[MISSIONS[d].kind];
    return { id: pointId(d, i), x: p.x, y: p.y, z: p.z, w, d: dep, h, kind: 'crate' };
  });

/** Un alijo raro solo sale en el radar si se leyó su nota, si Tomás lo oyó por radio o si ya se está cerca. */
export const cacheKnown = (loot: string, done: ReadonlySet<string>, notes: readonly string[]) =>
  helped(done, 'tomas') || notes.some((n) => CLUES[n] === loot);

/** Dónde está cada quien ahora. `leaving`: recién ayudados, que no se esfuman a la vista. */
export function whereIs(s: Survivor, d: DistrictId, done: ReadonlySet<string>, leaving: ReadonlySet<string>): Place | null {
  if (!helped(done, s.id) || leaving.has(s.id)) return s.district === d ? s.at : null;
  return d === 'centro' ? s.home : null;
}

export interface Goal extends Spot { label: string; kind: 'encargo' | 'pista' | 'mision' | 'auxilio' }

/** Lo que queda por hacer en el barrio, de lo más urgente a lo menos. */
export function goalsFor(d: DistrictId, done: ReadonlySet<string>, notes: readonly string[], loot: ReadonlyArray<Spot & { id: string }>): Goal[] {
  const errands: Goal[] = [];
  const calls: Goal[] = [];
  for (const s of SURVIVORS) {
    if (s.district !== d || helped(done, s.id)) continue;
    if (!done.has(`hab_${s.id}`)) { calls.push({ ...s.at, kind: 'auxilio', label: 'Alguien pide ayuda' }); continue; }
    if (done.has(`enc_${s.id}`) || s.errand.kind === 'llevar') errands.push({ ...s.at, kind: 'encargo', label: s.errand.kind === 'llevar' ? `${s.name}: ${s.task.toLowerCase()}` : `Volver con ${s.name}` });
    else if (s.errand.kind === 'traer') errands.push({ ...s.errand.at, kind: 'encargo', label: s.task });
    else errands.push({ x: s.errand.foes[0][1], z: s.errand.foes[0][2], y: s.at.y, kind: 'encargo', label: s.task });
  }
  const clues = notes.flatMap((n): Goal[] => {
    const l = loot.find((q) => q.id === CLUES[n]);
    return l && !done.has(l.id) ? [{ x: l.x, y: l.y, z: l.z, kind: 'pista', label: 'Alijo de la nota' }] : [];
  });
  const m = MISSIONS[d];
  const count = m.points.filter((_, i) => done.has(pointId(d, i))).length;
  const mission = m.points.flatMap((p, i): Goal[] => (done.has(pointId(d, i)) ? [] : [{ x: p.x, y: p.y, z: p.z, kind: 'mision', label: `${m.title} ${count}/${m.points.length}` }]));
  return [...errands, ...clues, ...calls, ...mission];
}

/** La meta que muestra el indicador: la más cercana del grupo más urgente. */
export function nextGoal(goals: Goal[], x: number, z: number): Goal | null {
  const first = goals[0]?.kind;
  return goals.filter((g) => g.kind === first).reduce<Goal | null>((best, g) => (!best || Math.hypot(g.x - x, g.z - z) < Math.hypot(best.x - x, best.z - z) ? g : best), null);
}

/** Paga un encargo de materiales; `null` si no alcanza. */
export function payErrand(s: Survivor, inv: Inventory): Inventory | null {
  if (s.errand.kind !== 'llevar') return null;
  const cost = Object.entries(s.errand.cost) as Array<[ResourceId, number]>;
  if (cost.some(([k, n]) => inv[k] < n)) return null;
  return { ...inv, ...Object.fromEntries(cost.map(([k, n]) => [k, inv[k] - n])) };
}
