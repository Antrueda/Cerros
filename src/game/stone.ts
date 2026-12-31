import * as THREE from 'three';

/** Piedra, ladrillo y cal pintados por código: se repiten sin costura y no pesan en la descarga. */
export type StoneName = 'losa' | 'laja' | 'muro' | 'espiga' | 'cal' | 'sillar' | 'liso';

const S = 512;
type Rgb = [number, number, number];
/** Un punto de la textura: color de 0 a 255 y relieve de 0 a 1. */
type Paint = (u: number, v: number) => [number, number, number, number];

const hash = (x: number, y: number, k: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
const wrap = (n: number, m: number) => ((n % m) + m) % m;

/** Ruido suave que cierra en los bordes. */
function noise(u: number, v: number, f: number, k: number): number {
  const x = u * f;
  const y = v * f;
  const i = Math.floor(x);
  const j = Math.floor(y);
  const s = (t: number) => t * t * (3 - 2 * t);
  const at = (a: number, b: number) => hash(wrap(a, f), wrap(b, f), k);
  const a = at(i, j) + (at(i + 1, j) - at(i, j)) * s(x - i);
  const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * s(x - i);
  return a + (b - a) * s(y - j);
}
const grain = (u: number, v: number, k: number) => 0.5 * noise(u, v, 16, k) + 0.3 * noise(u, v, 48, k + 1) + 0.2 * noise(u, v, 128, k + 2);

/** Piedras irregulares: distancia a la junta y número de la piedra. */
function cells(u: number, v: number, nx: number, ny: number, loose: number, k: number): { edge: number; id: number } {
  const x = u * nx + (noise(u, v, 12, k + 5) - 0.5) * 0.3;
  const y = v * ny + (noise(u, v, 12, k + 6) - 0.5) * 0.3;
  const i = Math.floor(x);
  const j = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  let id = 0;
  for (let b = -2; b <= 2; b++) {
    for (let a = -2; a <= 2; a++) {
      const ci = wrap(i + a, nx);
      const cj = wrap(j + b, ny);
      const px = i + a + 0.5 + (hash(ci, cj, k) - 0.5) * loose + (wrap(j + b, 2) ? 0.5 * (1 - loose) : 0);
      const py = j + b + 0.5 + (hash(ci, cj, k + 1) - 0.5) * loose;
      const d = Math.hypot(px - x, py - y);
      if (d < d1) { d2 = d1; d1 = d; id = hash(ci, cj, k + 2); } else if (d < d2) d2 = d;
    }
  }
  return { edge: d2 - d1, id };
}
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const step = (a: number, b: number, t: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const stoneOf = (tones: Rgb[], id: number) => tones[Math.floor(id * tones.length)];

const LAJA: Rgb[] = [[158, 150, 134], [142, 137, 126], [170, 158, 134], [128, 125, 118], [164, 146, 118], [150, 147, 140]];
const MURO: Rgb[] = [[122, 88, 62], [104, 76, 60], [140, 106, 74], [96, 84, 74], [132, 92, 62], [116, 104, 90], [86, 68, 58]];
const LADRILLO: Rgb[] = [[158, 82, 66], [146, 74, 60], [168, 96, 76], [134, 70, 60], [150, 98, 84]];

const PAINT: Record<Exclude<StoneName, 'liso'>, Paint> = {
  laja: (u, v) => {
    const { edge, id } = cells(u, v, 6, 6, 0.95, 3);
    const g = grain(u, v, 11);
    const joint = step(0.02, 0.09, edge);
    const c = mix([84, 80, 68], stoneOf(LAJA, id), joint).map((x) => x * (0.72 + 0.5 * g)) as Rgb;
    return [...c, joint * (0.75 + 0.25 * g)];
  },
  muro: (u, v) => {
    const { edge, id } = cells(u, v, 6, 9, 0.55, 23);
    const g = grain(u, v, 31);
    const joint = step(0.05, 0.16, edge);
    const c = mix([150, 142, 126], stoneOf(MURO, id), joint).map((x) => x * (0.66 + 0.62 * g)) as Rgb;
    return [...c, joint * (0.45 + 0.55 * Math.min(1, edge * 1.6)) * (0.8 + 0.2 * g)];
  },
  // Losas de andén de 60 cm, disparejas, con alguna partida y mugre en las juntas.
  losa: (u, v) => {
    const n = 5;
    const x = u * n;
    const y = v * n;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const id = hash(i, j, 81);
    const g = grain(u, v, 83);
    const edge = Math.min(x - i, y - j, i + 1 - x, j + 1 - y);
    // Una de cada cinco está partida en diagonal.
    const split = id > 0.8 ? Math.abs((x - i) * (id > 0.9 ? 1 : -1) + (id > 0.9 ? 0 : 1) - (y - j) + (noise(u, v, 40, 85) - 0.5) * 0.3) : 1;
    const joint = step(0.012, 0.035, edge) * step(0.006, 0.03, split);
    const dirt = step(0.45, 0.75, noise(u, v, 5, 87)) * 0.28 + (1 - step(0, 0.12, edge)) * 0.16;
    const tone = 128 + id * 34;
    const c = mix([58, 55, 48], [tone, tone * 0.975, tone * 0.92], joint).map((k) => k * (0.74 + 0.5 * g) * (1 - dirt)) as Rgb;
    return [...c, joint * (0.7 + 0.12 * hash(i, j, 89) + 0.18 * g)];
  },
  // Ladrillos de 1 × 2 en espiga: la hilera se corre una casilla por fila.
  espiga: (u, v) => {
    const n = 16;
    const x = u * n;
    const y = v * n;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const m = wrap(i - j, 4);
    const lying = m < 2;
    const oi = lying ? i - m : i;
    const oj = lying ? j : j - (3 - m);
    const lx = x - oi;
    const ly = y - oj;
    const edge = Math.min(lx, ly, (lying ? 2 : 1) - lx, (lying ? 1 : 2) - ly);
    const g = grain(u, v, 47);
    const joint = step(0.03, 0.1, edge);
    const c = mix([112, 102, 92], stoneOf(LADRILLO, hash(wrap(oi, n), wrap(oj, n), 53)), joint).map((k) => k * (0.68 + 0.6 * g)) as Rgb;
    return [...c, joint * (0.8 + 0.2 * g)];
  },
  // Piedra amarilla tallada en bloques trabados, con hollín que escurre de las juntas.
  sillar: (u, v) => {
    const rows = 8;
    const y = v * rows;
    const j = Math.floor(y);
    const x = u * 4 + (j % 2) * 0.5;
    const i = Math.floor(x);
    const id = hash(wrap(i, 4), j, 91);
    const g = grain(u, v, 93);
    const joint = step(0.02, 0.055, Math.min((x - i) * 2, (i + 1 - x) * 2, y - j, j + 1 - y));
    const soot = Math.max(0, noise(u, v, 24, 97) - 0.6) * 0.5 + step(0.5, 1, noise(u, v, 6, 95)) * 0.14;
    const tone = 0.9 + id * 0.16;
    const c = mix([112, 96, 72], [202 * tone, 187 * tone, 156 * tone], joint).map((k) => k * (0.84 + 0.28 * g) * (1 - soot)) as Rgb;
    return [...c, joint * (0.72 + 0.12 * id + 0.16 * g)];
  },
  // Pared encalada: chorreaduras de humedad y zonas donde se cayó el pañete.
  cal: (u, v) => {
    const g = grain(u, v, 61);
    const drip = Math.max(0, noise(u, v * 0.999, 24, 67) - 0.55) * noise(u, v, 4, 71);
    const worn = step(0.7, 0.78, noise(u, v, 7, 73) * 0.8 + g * 0.2);
    const c = mix([226, 221, 208], [176, 160, 136], worn).map((x) => x * (0.86 + 0.2 * g - 0.5 * drip)) as Rgb;
    return [...c, 0.7 + 0.2 * g - 0.4 * worn];
  },
};

function bake(paint: Paint, relief: number): { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture } {
  const high = new Float32Array(S * S);
  const make = (fill: (i: number, x: number, y: number, out: Uint8ClampedArray) => void) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) fill((y * S + x) * 4, x, y, img.data);
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  const map = make((i, x, y, out) => {
    const [r, g, b, h] = paint((x + 0.5) / S, (y + 0.5) / S);
    high[y * S + x] = h;
    out.set([r, g, b, 255], i);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  const at = (x: number, y: number) => high[wrap(y, S) * S + wrap(x, S)];
  const normalMap = make((i, x, y, out) => {
    const dx = (at(x - 1, y) - at(x + 1, y)) * relief;
    const dy = (at(x, y + 1) - at(x, y - 1)) * relief;
    const n = 127 / Math.hypot(dx, dy, 1);
    out.set([128 + dx * n, 128 + dy * n, 128 + n, 255], i);
  });
  return { map, normalMap };
}

/** Apagados: el cielo de ceniza no deja nada tan claro como a pleno sol. */
const TONE = { losa: '#b4afa4', laja: '#a9a498', muro: '#a8988a', espiga: '#b09a94', cal: '#d6d2c8', sillar: '#d6d0c4' };

/** Pintar cada piedra es lo más lento de abrir un barrio: se hace una vez y sirve para todos los barrios. */
const baked = new Map<StoneName, ReturnType<typeof bake>>();

export function stoneMaterials(names: readonly Exclude<StoneName, 'liso'>[]): Map<string, THREE.MeshStandardMaterial> {
  const out = new Map<string, THREE.MeshStandardMaterial>([['liso', new THREE.MeshStandardMaterial({ name: 'liso', roughness: 0.72 })]]);
  for (const name of names) {
    let look = baked.get(name);
    if (!look) baked.set(name, (look = bake(PAINT[name], name === 'cal' ? 0.9 : 2.2)));
    out.set(name, new THREE.MeshStandardMaterial({ name, roughness: 0.9, color: TONE[name], ...look }));
  }
  return out;
}
