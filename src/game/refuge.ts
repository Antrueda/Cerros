import * as THREE from 'three';
import { makeSign } from './worldBuilder';
import { mergeStatic, type MergedWorld } from './merge';
import { flight } from './stairs';
import { REFUGE_ZONES, type ZoneId } from './rules';
import { buildPlume } from './particles';
import { helped, SURVIVORS, type PersonId } from './survivors';
import type { BoxObstacle } from './types';

const TOWER = { x: -9.4, z: 14.2, y: 3 };

/** Lo que cada zona ocupa de verdad. La torre se sube por su escalera. */
const SOLID: Record<ZoneId, BoxObstacle[]> = {
  dormitorio: [
    { id: 'zona_cama_1', x: -9.6, z: 29.9, w: 1.05, d: 2.1, h: 0.55, kind: 'crate' },
    { id: 'zona_litera', x: -7, z: 30.4, w: 2.1, d: 1, h: 1.75, kind: 'crate' },
  ],
  taller: [{ id: 'zona_estante', x: -10.35, z: 21.4, w: 0.6, d: 1.8, h: 2, kind: 'crate' }],
  cocina: [
    { id: 'zona_estufa', x: 10.15, z: 27, w: 0.9, d: 1.5, h: 0.95, kind: 'crate' },
    { id: 'zona_mesa', x: 6.9, z: 27.2, w: 0.95, d: 1.9, h: 0.78, kind: 'crate' },
  ],
  enfermeria: [
    { id: 'zona_camilla', x: 10.05, z: 22.4, w: 0.95, d: 2.1, h: 0.8, kind: 'crate' },
    { id: 'zona_botiquin', x: 10.35, z: 20.4, w: 0.55, d: 1.1, h: 1.9, kind: 'crate' },
  ],
  huerta: [
    { id: 'zona_era_1', x: 9.7, z: 14.4, w: 1.6, d: 2.2, h: 0.5, kind: 'crate' },
    { id: 'zona_era_2', x: 9.7, z: 17.4, w: 1.6, d: 2.2, h: 0.5, kind: 'crate' },
    { id: 'zona_era_3', x: 7.4, z: 13.8, w: 1.8, d: 1.2, h: 0.5, kind: 'crate' },
  ],
  vigia: [
    ...flight('zona_vigia', -10.05, 19.7, 'z-', 4.4, 1.1, 0, TOWER.y),
    { id: 'zona_vigia_piso', x: TOWER.x, z: TOWER.z, w: 2.5, d: 2.2, h: 0.2, y: TOWER.y - 0.2, kind: 'terrace' },
    { id: 'zona_vigia_baranda', x: TOWER.x, z: 13.15, w: 2.5, d: 0.12, h: 0.95, y: TOWER.y, kind: 'barrier' },
  ],
};

export const zoneObstacles = (zones: readonly ZoneId[]) => zones.flatMap((z) => SOLID[z]);

export interface RefugeVisual {
  group: THREE.Group;
  /** Muestra las zonas construidas, los lotes que faltan y el rincón de cada persona que ya vive aquí. */
  show(zones: readonly ZoneId[], done: ReadonlySet<string>): void;
  /** Parpadeo del fogón y las lámparas. */
  update(time: number): void;
  dispose(): void;
}

/** Zonas del refugio: muebles hechos con lo que se encuentra, cada una con su lámpara de verdad. */
export function buildRefuge(woodMap: THREE.Texture): RefugeVisual {
  const root = new THREE.Group();
  const flat = new Map<string, THREE.MeshStandardMaterial>();
  const owned: THREE.Material[] = [];
  const keep = <T extends THREE.Material>(m: T) => { owned.push(m); return m; };
  const paint = (c: string, rough = 0.85, metal = 0) => {
    const key = `${c}${rough}${metal}`;
    let m = flat.get(key);
    if (!m) flat.set(key, (m = keep(new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, side: THREE.DoubleSide }))));
    return m;
  };
  const wood = keep(new THREE.MeshStandardMaterial({ map: woodMap, roughness: 0.88, color: '#c7ab88' }));
  const dark = keep(new THREE.MeshStandardMaterial({ map: woodMap, roughness: 0.9, color: '#7d6248' }));
  const glow = (c: string, k: number) => keep(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k }));
  const metal = paint('#5b6262', 0.5, 0.6);
  const lights: { light: THREE.PointLight; power: number; fire: boolean }[] = [];

  const kit = (g: THREE.Group) => {
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    };
    return {
      put,
      box: (mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, rz = 0, rx = 0) => put(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz),
      can: (mat: THREE.Material, x: number, y: number, z: number, r: number, h: number, top = r) => put(new THREE.CylinderGeometry(top, r, h, 12), mat, x, y, z),
      lamp: (x: number, y: number, z: number, color: string, power: number, reach: number, fire = false) => {
        const l = new THREE.PointLight(color, power, reach, 1.6);
        l.position.set(x, y, z);
        g.add(l);
        lights.push({ light: l, power, fire });
      },
      plume: (wide: number, tall: number, flames: number, smoke: number, x: number, y: number, z: number) => {
        const p = buildPlume(wide, tall, flames, smoke);
        p.position.set(x, y, z);
        g.add(p);
      },
      /** Techo de lona o zinc sobre postes, con caída hacia el patio. */
      roof: (mat: THREE.Material, x: number, z: number, w: number, d: number, back: number, front: number, side: 1 | -1, zinc = false) => {
        for (const s of [-1, 1]) {
          put(new THREE.BoxGeometry(0.1, front, 0.1), dark, x - side * (w / 2), front / 2, z + s * (d / 2 - 0.1));
          put(new THREE.BoxGeometry(0.1, back, 0.1), dark, x + side * (w / 2), back / 2, z + s * (d / 2 - 0.1));
        }
        const long = Math.hypot(w + 0.4, back - front);
        const geo = new THREE.PlaneGeometry(long, d + 0.3, zinc ? 48 : 10, zinc ? 1 : 8).rotateX(-Math.PI / 2);
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const a = p.getX(i) / long;
          const b = p.getZ(i) / d;
          // La lona cuelga entre postes; el zinc va ondulado.
          p.setY(i, zinc ? Math.sin(p.getX(i) * 26) * 0.02 : -0.2 * (1 - 4 * a * a) * (1 - 3 * b * b) + Math.sin(a * 19 + b * 7) * 0.012);
        }
        geo.computeVertexNormals();
        put(geo, mat, x, (back + front) / 2 + 0.06, z, 0, 0, side * Math.atan2(back - front, w));
      },
    };
  };
  type Kit = ReturnType<typeof kit>;

  const bed = (k: Kit, x: number, y: number, z: number, along: 'x' | 'z', blanket: string) => {
    const [w, d] = along === 'z' ? [0.95, 2] : [2, 0.95];
    const end = (s: number, l: number): [number, number] => (along === 'z' ? [x, z + s * l] : [x + s * l, z]);
    k.box(dark, x, y + 0.18, z, w, 0.1, d);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(dark, x + sx * (w / 2 - 0.05), y + 0.1, z + sz * (d / 2 - 0.05), 0.08, 0.2, 0.08);
    k.box(paint('#a59c86', 0.95), x, y + 0.32, z, w - 0.06, 0.18, d - 0.06);
    const [bx, bz] = end(-1, 0.28);
    k.box(paint(blanket, 0.97), bx, y + 0.37, bz, along === 'z' ? w + 0.02 : 1.4, 0.14, along === 'z' ? 1.4 : d + 0.02);
    const [hx, hz] = end(1, 0.72);
    k.box(paint('#cfc7b2', 0.95), hx, y + 0.46, hz, along === 'z' ? 0.62 : 0.34, 0.12, along === 'z' ? 0.34 : 0.62, 0, 0.05);
  };

  const make: Record<ZoneId, (k: Kit) => void> = {
    dormitorio(k) {
      k.roof(paint('#5d6b58', 0.95), -8.3, 28.4, 4.4, 5, 2.9, 2.45, -1);
      bed(k, -9.6, 0.05, 29.9, 'z', '#5a3a34');
      bed(k, -7, 0.05, 30.4, 'x', '#39506a');
      bed(k, -7, 1.12, 30.4, 'x', '#6a6236');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(dark, -7 + sx * 1, 0.95, 30.4 + sz * 0.46, 0.08, 1.9, 0.08);
      for (let i = 0; i < 4; i++) k.box(dark, -5.93, 0.35 + i * 0.3, 30.4, 0.04, 0.05, 0.6);
      // Tapete, maletas y un cajón de mesa con vela.
      k.box(paint('#7a3b32', 0.98), -8.1, 0.05, 27.9, 1.9, 0.02, 1.3, 0.08);
      k.box(paint('#a58348', 0.98), -8.1, 0.055, 27.9, 1.5, 0.02, 0.9, 0.08);
      k.box(paint('#4b3a2c', 0.7), -10.1, 0.22, 27.6, 0.35, 0.44, 0.7);
      k.box(paint('#32424a', 0.7), -10.1, 0.56, 27.55, 0.3, 0.26, 0.55, 0.1);
      k.box(wood, -8.65, 0.3, 30.6, 0.45, 0.5, 0.45);
      k.can(paint('#e8dcc0'), -8.65, 0.62, 30.6, 0.035, 0.14);
      k.can(glow('#ffb45a', 2.4), -8.65, 0.72, 30.6, 0.022, 0.05, 0.004);
      k.lamp(-8.4, 1.5, 29.4, '#ffb066', 5, 7, true);
      // Ropa tendida entre los postes.
      k.box(paint('#2a2a28'), -6.1, 2.1, 27.2, 0.015, 0.015, 2);
      ['#7c8a90', '#8a4a3a', '#c2b48e'].forEach((c, i) => k.box(paint(c, 0.98), -6.1, 1.85 - (i % 2) * 0.06, 26.6 + i * 0.6, 0.03, 0.5 + (i % 2) * 0.12, 0.42));
    },
    taller(k) {
      for (const y of [0.35, 1, 1.65]) k.box(wood, -10.35, y, 21.4, 0.55, 0.05, 1.8);
      for (const s of [-1, 1]) for (const e of [-1, 1]) k.box(metal, -10.35 + e * 0.25, 1, 21.4 + s * 0.88, 0.05, 2, 0.05);
      [['#8a3b2c', 20.8, 0.55], ['#3f5a68', 21.35, 0.52], ['#7a7038', 21.95, 0.56]].forEach(([c, z, y]) => k.box(paint(c as string, 0.6, 0.2), -10.35, y as number, z as number, 0.38, 0.32, 0.42));
      for (let i = 0; i < 5; i++) k.can(paint(['#9a9488', '#6d3c2c', '#54614f', '#a88a4a', '#5d5f60'][i], 0.5, 0.4), -10.35, 1.14, 20.75 + i * 0.32, 0.08, 0.22);
      k.put(new THREE.TorusGeometry(0.24, 0.09, 8, 18), paint('#1c1d1c', 0.95), -10.33, 1.95, 21, Math.PI / 2 - 0.1);
      // Tablero de herramientas detrás del banco.
      k.box(wood, -5.4, 1.75, 20.75, 2.6, 1, 0.05);
      for (const s of [-1, 1]) k.box(dark, -5.4 + s * 1.25, 1.1, 20.78, 0.08, 2.3, 0.08);
      for (let i = 0; i < 6; i++) {
        const x = -6.4 + i * 0.4;
        k.box(dark, x, 1.65, 20.7, 0.04, 0.3, 0.04, 0, 0.12 - i * 0.04);
        k.box(metal, x + 0.01, 1.86, 20.69, i % 2 ? 0.16 : 0.07, i % 3 ? 0.08 : 0.2, 0.04);
      }
      k.box(paint('#6b2f28', 0.5, 0.4), -6.35, 1.28, 19.8, 0.5, 0.26, 0.26);
      k.box(metal, -4.7, 1.2, 19.55, 0.24, 0.12, 0.2);
      k.box(metal, -4.7, 1.32, 19.55, 0.14, 0.14, 0.12);
      k.put(new THREE.TorusGeometry(0.33, 0.12, 8, 20), paint('#1c1d1c', 0.95), -7.3, 0.14, 20.5, Math.PI / 2);
      k.put(new THREE.TorusGeometry(0.33, 0.12, 8, 20), paint('#232423', 0.95), -7.27, 0.37, 20.47, Math.PI / 2);
    },
    cocina(k) {
      k.roof(paint('#7d8583', 0.45, 0.6), 8.3, 28.3, 4.4, 5, 2.95, 2.5, 1, true);
      // Estufa hecha con media caneca sobre ladrillo.
      k.box(paint('#7d4433', 0.95), 10.15, 0.3, 27, 0.9, 0.6, 1.5);
      k.put(new THREE.CylinderGeometry(0.34, 0.34, 1.3, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), metal, 10.15, 0.6, 27);
      k.box(glow('#ff4708', 2.2), 9.68, 0.36, 27, 0.02, 0.2, 0.6);
      k.box(paint('#1d1d1c', 0.6, 0.6), 10.15, 0.95, 27, 0.75, 0.04, 1.3);
      k.can(paint('#30302e', 0.45, 0.6), 10.15, 1.12, 26.72, 0.2, 0.28, 0.22);
      k.can(paint('#8a8f8c', 0.35, 0.8), 10.15, 1.07, 27.32, 0.15, 0.2);
      k.can(metal, 10.45, 2.05, 27, 0.07, 2.1);
      k.plume(0.05, 0.1, 0, 8, 10.45, 3.1, 27);
      k.lamp(9.3, 1, 27, '#ff8a3c', 7, 7, true);
      // Mesa con platos, bancas y un anaquel con frascos.
      k.box(wood, 6.9, 0.76, 27.2, 0.95, 0.06, 1.9);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(dark, 6.9 + sx * 0.4, 0.38, 27.2 + sz * 0.85, 0.07, 0.75, 0.07);
      k.box(wood, 7.75, 0.42, 27.2, 0.3, 0.05, 1.7);
      for (const s of [-1, 1]) k.box(dark, 7.75, 0.2, 27.2 + s * 0.7, 0.26, 0.4, 0.06);
      for (const [z, c] of [[26.7, '#d8d2c2'], [27.35, '#7f9aa6'], [27.8, '#d8d2c2']] as const) k.can(paint(c, 0.4), 6.95, 0.81, z, 0.08, 0.03, 0.13);
      k.can(paint('#a4502f', 0.6), 6.7, 0.87, 27.1, 0.05, 0.16);
      for (const y of [1.25, 1.75]) k.box(wood, 8.4, y, 30.95, 2.6, 0.04, 0.32);
      for (let i = 0; i < 9; i++) k.can(paint(['#8a5a2c', '#5d6b3a', '#a53f2c', '#c9a45a', '#63767a'][i % 5], 0.35, 0.1), 7.35 + i * 0.27, i % 2 ? 1.38 : 1.88, 30.95, 0.075, 0.2);
      k.can(paint('#2f5f86', 0.55), 10.2, 0.45, 28.5, 0.29, 0.9);
      k.can(paint('#2f5f86', 0.55), 10.15, 0.45, 29.2, 0.29, 0.9);
    },
    enfermeria(k) {
      k.roof(paint('#a19e8e', 0.95), 9.2, 21.7, 2.8, 4.2, 2.8, 2.45, 1);
      // Camilla con sábana.
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.can(metal, 10.05 + sx * 0.4, 0.3, 22.4 + sz * 0.9, 0.025, 0.6);
      k.box(metal, 10.05, 0.6, 22.4, 0.9, 0.05, 2.05);
      k.box(paint('#dcd8ca', 0.95), 10.05, 0.7, 22.4, 0.88, 0.14, 2);
      k.box(paint('#6f8f8a', 0.95), 10.05, 0.76, 22.75, 0.92, 0.06, 1.2);
      k.box(paint('#ece8da', 0.95), 10.05, 0.82, 21.65, 0.6, 0.1, 0.34);
      // Botiquín con cruz verde de farmacia.
      k.box(paint('#d9d5c5', 0.6), 10.35, 0.95, 20.4, 0.5, 1.9, 1.1);
      k.box(paint('#a9a698', 0.6), 10.08, 0.95, 20.4, 0.02, 1.8, 0.02);
      const green = paint('#2f7a4d', 0.7);
      k.box(green, 10.08, 1.5, 20.12, 0.02, 0.28, 0.09);
      k.box(green, 10.08, 1.5, 20.12, 0.02, 0.09, 0.28);
      // Suero colgado y mesa auxiliar.
      k.can(metal, 9.35, 0.95, 23.3, 0.018, 1.9);
      k.box(metal, 9.45, 1.88, 23.3, 0.26, 0.02, 0.02);
      k.box(paint('#cfe0dc', 0.25), 9.56, 1.7, 23.3, 0.12, 0.24, 0.05);
      k.box(metal, 9.1, 0.7, 20.1, 0.5, 0.03, 0.4);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.can(metal, 9.1 + sx * 0.2, 0.35, 20.1 + sz * 0.16, 0.015, 0.7);
      for (let i = 0; i < 3; i++) k.can(paint(['#7a3a1e', '#dfe3dc', '#3f6e8a'][i], 0.25), 8.96 + i * 0.14, 0.79, 20.1, 0.035, 0.15);
      k.box(glow('#dff4e6', 1.6), 9.6, 2.42, 21.7, 0.1, 0.05, 0.9);
      k.lamp(9.3, 2.1, 21.7, '#cfeede', 5, 7);
    },
    huerta(k) {
      const soil = paint('#33251a', 1);
      const era = (x: number, z: number, w: number, d: number, crop: number) => {
        for (const s of [-1, 1]) {
          k.box(wood, x, 0.24, z + s * (d / 2 - 0.03), w, 0.46, 0.06);
          k.box(wood, x + s * (w / 2 - 0.03), 0.24, z, 0.06, 0.46, d);
        }
        k.box(soil, x, 0.22, z, w - 0.1, 0.4, d - 0.1);
        const nx = Math.round((w - 0.3) / 0.42);
        const nz = Math.round((d - 0.3) / 0.42);
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) plant(x + (i + 0.5 - nx / 2) * 0.44, z + (j + 0.5 - nz / 2) * 0.44, crop, i * 7 + j * 3);
      };
      const leaf = ['#5f8a3a', '#3f6b34', '#7a9a45'].map((c) => paint(c, 0.8));
      const plant = (x: number, z: number, crop: number, n: number) => {
        const s = 0.85 + (n % 5) * 0.07;
        if (crop === 0) {
          // Lechugas: hojas abiertas en roseta.
          for (let a = 0; a < 6; a++) {
            const t = (a / 6) * Math.PI * 2 + n;
            k.put(new THREE.CircleGeometry(0.11 * s, 6), leaf[a % 2 ? 2 : 0], x + Math.cos(t) * 0.07, 0.5, z + Math.sin(t) * 0.07, -0.9, -t + Math.PI / 2, 0);
          }
        } else if (crop === 1) {
          // Maíz: tallo alto con hojas largas.
          k.can(leaf[1], x, 0.42 + 0.55 * s, z, 0.018, 1.1 * s, 0.01);
          for (let a = 0; a < 5; a++) k.put(new THREE.PlaneGeometry(0.07, 0.5 * s).translate(0, 0.22, 0), leaf[a % 3], x, 0.6 + a * 0.17, z, 0.75, n + a * 2.4, 0);
          k.can(paint('#d9b13e', 0.7), x + 0.04, 0.95, z, 0.03, 0.18, 0.02);
        } else {
          // Tomate con tutor.
          k.box(dark, x, 0.75, z, 0.025, 0.75, 0.025);
          for (let a = 0; a < 6; a++) k.put(new THREE.IcosahedronGeometry(0.1 * s, 0), leaf[a % 3], x + Math.sin(a * 2.1 + n) * 0.1, 0.5 + a * 0.1, z + Math.cos(a * 2.1 + n) * 0.1);
          for (let a = 0; a < 3; a++) k.put(new THREE.SphereGeometry(0.035, 8, 6), paint('#b5301f', 0.35), x + Math.sin(a * 2.6 + n) * 0.17, 0.58 + a * 0.12, z + Math.cos(a * 2.6 + n) * 0.17);
        }
      };
      era(9.7, 14.4, 1.6, 2.2, 1);
      era(9.7, 17.4, 1.6, 2.2, 2);
      era(7.4, 13.8, 1.8, 1.2, 0);
      // Caneca para la lluvia y regadera.
      k.can(paint('#3f5f78', 0.5), 10.15, 0.45, 15.9, 0.3, 0.9);
      k.can(paint('#1c2c33', 0.08), 10.15, 0.88, 15.9, 0.27, 0.03);
      k.can(paint('#7d8583', 0.45, 0.7), 9.5, 0.17, 15.9, 0.13, 0.28);
      k.put(new THREE.CylinderGeometry(0.02, 0.03, 0.34, 8), paint('#7d8583', 0.45, 0.7), 9.3, 0.27, 15.9, 0, 0, 0.9);
    },
    vigia(k) {
      const { x, y, z } = TOWER;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(dark, x + sx * 1.15, (y + 2.1) / 2, z + sz * 1, 0.15, y + 2.1, 0.15);
      for (let i = 0; i < 8; i++) k.box(wood, x - 1.1 + i * 0.315, y - 0.05, z, 0.29, 0.1, 2.2);
      k.box(dark, x, y - 0.16, z - 1, 2.4, 0.14, 0.12);
      k.box(dark, x, y - 0.16, z + 1, 2.4, 0.14, 0.12);
      for (const s of [-1, 1]) k.box(dark, x, 1.45, z + 1.02, 0.09, 3.3, 0.05, 0, s * 0.62);
      // Baranda, sacos y techo de zinc.
      for (const up of [0.45, 0.92]) {
        k.box(wood, x, y + up, z - 1.03, 2.45, 0.1, 0.05);
        k.box(wood, x + 1.16, y + up, z, 0.05, 0.1, 2.1);
      }
      for (let i = 0; i < 4; i++) k.box(paint('#9c8b68', 0.97), x - 0.85 + i * 0.57, y + 0.14, z - 0.85, 0.55, 0.24, 0.3, 0.05 * (i % 2));
      k.put(new THREE.PlaneGeometry(3, 2.7, 60, 1).rotateX(-Math.PI / 2), paint('#7a4a34', 0.7, 0.35), x, y + 2.2, z, 0.1);
      // Peldaños de tabla sobre zancas, con pasamanos.
      const steps = SOLID.vigia.filter((o) => /_\d+$/.test(o.id));
      for (const s of steps) k.box(wood, s.x, s.h - 0.03, s.z, 1.1, 0.06, s.d + 0.04);
      const a = steps[0];
      const b = steps[steps.length - 1];
      const run = Math.hypot(a.z - b.z, b.h - a.h);
      const tilt = Math.atan2(b.h - a.h, a.z - b.z);
      for (const s of [-1, 1]) k.box(dark, a.x + s * 0.55, (a.h + b.h) / 2 - 0.12, (a.z + b.z) / 2, 0.06, 0.24, run + 0.3, 0, 0, tilt);
      k.box(dark, a.x + 0.55, (a.h + b.h) / 2 + 0.85, (a.z + b.z) / 2, 0.06, 0.06, run + 0.2, 0, 0, tilt);
      for (const t of [0, 0.33, 0.66, 1]) k.box(dark, a.x + 0.55, a.h + (b.h - a.h) * t + 0.4, a.z + (b.z - a.z) * t, 0.05, 0.9, 0.05);
      k.can(glow('#ffc36b', 1.8), x + 0.9, y + 1.75, z + 0.8, 0.06, 0.16);
      k.lamp(x + 0.8, y + 1.6, z + 0.7, '#ffbd6a', 4, 8);
    },
  };

  const stool = (k: Kit, x: number) => {
    k.can(wood, x, 0.43, 24.35, 0.19, 0.05);
    for (let i = 0; i < 3; i++) k.box(dark, x + Math.sin(i * 2.1) * 0.12, 0.2, 24.35 + Math.cos(i * 2.1) * 0.12, 0.045, 0.42, 0.045);
  };

  // El rincón de cada quien va donde dice CORNERS (survivors.ts).
  const corner: Record<PersonId, (k: Kit) => void> = {
    rosa(k) {
      k.box(wood, 9.95, 0.8, 24.6, 0.5, 0.05, 1.1);
      for (const s of [-1, 1]) k.box(dark, 9.95, 0.4, 24.6 + s * 0.48, 0.44, 0.8, 0.06);
      k.box(paint('#6b4a2c'), 9.95, 0.94, 24.4, 0.28, 0.22, 0.46);
      const green = paint('#2f7a4d', 0.7);
      k.box(green, 9.8, 0.94, 24.4, 0.02, 0.15, 0.05);
      k.box(green, 9.8, 0.94, 24.4, 0.02, 0.05, 0.15);
      for (let i = 0; i < 3; i++) k.can(paint('#ece8da', 0.95), 9.95, 0.87, 24.78 + i * 0.13, 0.055, 0.09);
    },
    abelardo(k) {
      for (const s of [-1, 1]) for (const e of [-1, 1]) k.box(dark, -5.6 + s * 0.6, 0.38, 13.9 + e * 0.17, 0.06, 0.8, 0.06, 0, 0, e * 0.32);
      for (let i = 0; i < 3; i++) k.box(wood, -5.6, 0.79 + (i === 2 ? 0.06 : 0), 13.75 + (i % 2) * 0.26, 1.75, 0.05, 0.22, i * 0.03);
      k.put(new THREE.SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), paint('#d8a62a', 0.5), -5.15, 0.87, 13.82);
      k.can(paint('#d8a62a', 0.5), -5.15, 0.87, 13.82, 0.19, 0.02);
      k.box(metal, -6, 0.85, 13.98, 0.5, 0.02, 0.1, 0.4);
    },
    yuli(k) {
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; k.box(paint('#7a746a', 0.95), 7.1 + Math.cos(a) * 0.38, 0.13, 29.4 + Math.sin(a) * 0.38, 0.24, 0.24, 0.2, -a); }
      k.can(glow('#ff5a14', 1.8), 7.1, 0.12, 29.4, 0.26, 0.06);
      k.put(new THREE.CylinderGeometry(0.34, 0.27, 0.5, 18, 1, true), paint('#34332f', 0.45, 0.6), 7.1, 0.55, 29.4);
      k.can(paint('#b5762c', 0.35), 7.1, 0.7, 29.4, 0.32, 0.02);
      for (let i = 0; i < 4; i++) k.box(paint(i % 2 ? '#e0c260' : '#6f9a3c', 0.6), 7.1 + Math.cos(i * 1.7) * 0.17, 0.72, 29.4 + Math.sin(i * 1.7) * 0.17, 0.09, 0.05, 0.07, i);
      k.box(wood, 7.25, 0.95, 29.4, 0.04, 0.6, 0.04, 0, -0.4);
      k.plume(0.18, 0.2, 0, 8, 7.1, 0.9, 29.4);
    },
    tomas(k) {
      k.box(wood, -3.4, 0.74, 25.2, 1.3, 0.05, 0.6);
      for (const s of [-1, 1]) k.box(dark, -3.4 + s * 0.58, 0.37, 25.2, 0.06, 0.74, 0.54);
      k.box(paint('#3b4038', 0.6, 0.3), -3.6, 0.96, 25.25, 0.6, 0.38, 0.34);
      k.box(glow('#ffc864', 1.6), -3.7, 1.02, 25.07, 0.24, 0.1, 0.01);
      for (const x of [-3.48, -3.4]) k.can(metal, x, 0.9, 25.06, 0.025, 0.04);
      k.put(new THREE.TorusGeometry(0.1, 0.02, 6, 16, Math.PI), paint('#222422'), -3, 0.83, 25.15, 0, 0.5, 0);
      stool(k, -3.4);
      // Antena alta: se ve desde la calle.
      k.can(metal, -2.65, 2.7, 25.5, 0.035, 5.4, 0.02);
      for (let i = 0; i < 4; i++) k.box(metal, -2.65, 4.1 + i * 0.36, 25.5, 1.3 - i * 0.24, 0.025, 0.025, 0.5);
      k.box(glow('#ff4a3a', 2.4), -2.65, 5.44, 25.5, 0.06, 0.06, 0.06);
    },
    hernan(k) {
      for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) k.put(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 9).rotateX(Math.PI / 2), i % 2 ? dark : wood, 3.95 + i * 0.22 + r * 0.11, 0.12 + r * 0.19, 13.8);
      k.can(dark, 4.8, 0.32, 13.8, 0.16, 0.64, 0.19);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05;
        k.box(wood, 4.8 + Math.cos(a) * 0.08, 0.72, 13.8 + Math.sin(a) * 0.08, 0.015, 0.7, 0.015, 0, -Math.cos(a) * 0.1);
        k.box(paint(i % 2 ? '#c9483a' : '#e4dcc4', 0.9), 4.8 + Math.cos(a) * 0.12, 1.02, 13.8 + Math.sin(a) * 0.12, 0.05, 0.13, 0.01, a);
      }
    },
    wilmer(k) {
      // Banco con una torreta abierta y resortes.
      k.box(wood, -9.3, 0.84, 21.6, 0.6, 0.06, 1.4);
      for (const s of [-1, 1]) k.box(dark, -9.3, 0.41, 21.6 + s * 0.6, 0.5, 0.82, 0.07);
      k.can(metal, -9.3, 0.94, 21.3, 0.15, 0.14, 0.18);
      k.box(paint('#4a5250', 0.5, 0.5), -9.3, 1.08, 21.3, 0.2, 0.16, 0.2, 0.4);
      k.box(metal, -9.14, 1.09, 21.37, 0.34, 0.04, 0.04, 0.4);
      for (let i = 0; i < 3; i++) k.put(new THREE.TorusGeometry(0.06, 0.014, 6, 14).rotateX(Math.PI / 2), metal, -9.3, 0.89, 21.75 + i * 0.16);
      k.box(paint('#c9622a', 0.7), -9.35, 0.97, 22.18, 0.3, 0.2, 0.18);
    },
    luzdary(k) {
      // Tablero con el mural a medio pintar: la loma, las casas y el cable.
      for (const s of [-1, 1]) k.box(dark, -7.4 + s * 0.68, 0.85, 28.2, 0.07, 1.7, 0.07);
      k.box(paint('#d9cfb4', 0.95), -7.4, 1.05, 28.16, 1.5, 1.15, 0.05);
      k.box(paint('#3f7f9a', 0.95), -7.4, 1.42, 28.125, 1.4, 0.34, 0.01);
      ['#c9622a', '#d9a62f', '#3f7a5a', '#a33b46', '#7a5a9a', '#d9a62f', '#c9622a'].forEach((c, i) => k.box(paint(c, 0.95), -7.94 + (i % 4) * 0.34 + Math.floor(i / 4) * 0.17, 0.66 + Math.floor(i / 4) * 0.26, 28.12, 0.28, 0.24, 0.012));
      k.box(dark, -7.4, 1.38, 28.115, 1.35, 0.015, 0.01, 0, 0, 0.12);
      k.box(paint('#9e2420', 0.8), -7.2, 1.33, 28.11, 0.16, 0.12, 0.012);
      ['#a33b46', '#d9a62f', '#3f7f9a'].forEach((c, i) => { k.can(metal, -7.9 + i * 0.24, 0.09, 27.96, 0.08, 0.18); k.can(paint(c, 0.6), -7.9 + i * 0.24, 0.185, 27.96, 0.07, 0.01); });
    },
    blanca(k) {
      stool(k, 3.4);
      // Telar con la ruana a medio tejer.
      for (const s of [-1, 1]) k.box(dark, 3.4 + s * 0.66, 0.78, 25.2, 0.08, 1.56, 0.08);
      for (const y of [0.22, 1.5]) k.box(dark, 3.4, y, 25.2, 1.4, 0.09, 0.09);
      for (let i = 0; i < 16; i++) k.box(paint('#e4dcc4', 0.95), 2.85 + i * 0.073, 0.86, 25.2, 0.012, 1.2, 0.01);
      ['#7a2f3a', '#d9c9a0', '#7a2f3a', '#2f5a58', '#d08a3a', '#7a2f3a'].forEach((c, i) => k.box(paint(c, 0.98), 3.4, 0.35 + i * 0.12, 25.2, 1.14, 0.12, 0.035));
      k.can(paint('#8a6a42', 0.95), 4.35, 0.14, 25.1, 0.2, 0.28, 0.24);
      ['#7a2f3a', '#2f5a58', '#d08a3a'].forEach((c, i) => k.put(new THREE.SphereGeometry(0.1, 10, 8), paint(c, 0.98), 4.35 + Math.cos(i * 2.1) * 0.1, 0.32, 25.1 + Math.sin(i * 2.1) * 0.1));
    },
  };

  const chalk = keep(new THREE.MeshBasicMaterial({ color: '#d8cfae', transparent: true, opacity: 0.5, depthWrite: false }));
  const built = {} as Record<ZoneId, { made: THREE.Group; lot: THREE.Group | null }>;
  const merged: MergedWorld[] = [];
  for (const zone of REFUGE_ZONES) {
    const made = new THREE.Group();
    make[zone.id](kit(made));
    merged.push(mergeStatic(made, []));
    root.add(made);
    let lot: THREE.Group | null = null;
    if (zone.cost) {
      lot = new THREE.Group();
      const [w, d] = zone.lot;
      const line = (x: number, z: number, lw: number, ld: number) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(lw, ld).rotateX(-Math.PI / 2), chalk);
        m.position.set(zone.x + x, 0.055, zone.z + z);
        lot!.add(m);
      };
      for (const s of [-1, 1]) { line(0, (s * d) / 2, w, 0.07); line((s * w) / 2, 0, 0.07, d); }
      const side = zone.x < 0 ? 1 : -1;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.1, 0.07), dark);
      post.position.set(zone.x + side * (w / 2 - 0.2), 0.55, zone.z);
      lot.add(post, makeSign(zone.name.toUpperCase(), 1.25, '#4a3a28', zone.x + side * (w / 2 - 0.12), 1.15, zone.z, (side * Math.PI) / 2));
      root.add(lot);
    }
    built[zone.id] = { made, lot };
  }

  const corners = SURVIVORS.map((s) => {
    const made = new THREE.Group();
    corner[s.id](kit(made));
    merged.push(mergeStatic(made, []));
    root.add(made);
    return { id: s.id, made };
  });

  return {
    group: root,
    show(zones, done) {
      for (const c of corners) c.made.visible = helped(done, c.id);
      for (const z of REFUGE_ZONES) {
        const on = zones.includes(z.id);
        built[z.id].made.visible = on;
        if (built[z.id].lot) built[z.id].lot!.visible = !on;
      }
    },
    update(time) {
      for (const [i, l] of lights.entries()) if (l.fire) l.light.intensity = l.power * (0.86 + 0.1 * Math.sin(time * 9 + i * 3) + 0.07 * Math.sin(time * 23 + i));
    },
    dispose() {
      for (const m of merged) m.dispose();
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        for (const k of [m.material ?? []].flat() as THREE.MeshStandardMaterial[]) if (k.name === 'letrero') { k.map?.dispose(); k.dispose(); }
      });
      for (const m of owned) m.dispose();
      root.removeFromParent();
    },
  };
}
