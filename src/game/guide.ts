/** Con qué se juega: cada paso dice los botones que se tienen a mano. */
export type Device = 'teclado' | 'tactil' | 'mando';
export type GuideId = 'mirar' | 'caminar' | 'disparar' | 'trepar' | 'recoger' | 'sigilo' | 'cerrar';

export interface GuideStep {
  id: GuideId;
  title: string;
  how: Record<Device, string>;
  /** Hacia dónde apunta la flecha. */
  spot?: { x: number; z: number };
}

/** Segundos de calma entre la guía y la primera horda. */
export const GUIDE_REST = 45;
/** El infectado solitario de la práctica: de espaldas, en la calle de enfrente. */
export const GUIDE_FOE = { x: -3.2, z: 3.6, yaw: Math.PI };

/** Los primeros minutos, jugando: nada se bloquea y cada paso se cumple haciéndolo. */
export const GUIDE: readonly GuideStep[] = [
  { id: 'mirar', title: 'Mira alrededor', how: { teclado: 'Mueve el ratón', tactil: 'Arrastra el dedo por la mitad derecha', mando: 'Mueve la palanca derecha' } },
  {
    id: 'caminar', title: 'Ve a la mesa de trabajo', spot: { x: -5.4, z: 19.8 },
    how: { teclado: 'Camina con [W] [A] [S] [D] y corre con [Shift]', tactil: 'Arrastra el pulgar izquierdo; pasa del borde para correr', mando: 'Camina con la palanca izquierda; húndela para correr' },
  },
  {
    id: 'disparar', title: 'Apunta y dispara una vez',
    how: { teclado: 'Saca la pistola con [2], apunta con el clic derecho y dispara con el izquierdo', tactil: 'Toca la pistola, luego la mira, y dispara con el botón grande', mando: 'Saca la pistola con ▶, apunta con [LT] y dispara con [RT]' },
  },
  {
    id: 'trepar', title: 'Súbete a la caja', spot: { x: 6.2, z: 20.5 },
    how: { teclado: 'Camina hacia ella y pulsa [Espacio]', tactil: 'Camina hacia ella y toca la flecha hacia arriba', mando: 'Camina hacia ella y pulsa [Espacio]' },
  },
  {
    id: 'recoger', title: 'Recoge provisiones', spot: { x: 7.8, z: 16.2 },
    how: { teclado: 'Acércate a una mochila y pulsa [E]', tactil: 'Acércate a una mochila y toca el aviso verde', mando: 'Acércate a una mochila y pulsa [E]' },
  },
  {
    id: 'sigilo', title: 'Elimina al infectado que está de espaldas',
    how: { teclado: 'Abre el portón con [E], agáchate con [C] y, detrás de él, pulsa [F]', tactil: 'Abre el portón, toca la flecha hacia abajo para agacharte y acércate por detrás', mando: 'Abre el portón con [E], agáchate con [C] y, detrás de él, pulsa [F]' },
  },
  {
    id: 'cerrar', title: 'Vuelve al refugio y cierra', spot: { x: 0, z: 13.4 },
    how: { teclado: 'Entra y cierra el portón con [E]', tactil: 'Entra y toca el aviso para cerrar el portón', mando: 'Entra y cierra el portón con [E]' },
  },
];
