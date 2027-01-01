import * as THREE from 'three';
import { DOME, FIELD } from './bolivar';
import type { District } from './districts';

/** Lo que no sale de cajas: la cancha con sus arcos, el domo del museo y la cabina que se cayó en Juan Pablo II. */
export function makeBarrio(d: District): THREE.Group {
  const g = new THREE.Group();
  const mat = (color: number, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });
  const [turf, chalk, steel, red, cream, panel] = [mat(0x3d6b3c, 1), mat(0xbdb8a6), mat(0x4a5250, 0.6), mat(0x9e2420, 0.6), mat(0xb8ab8c, 0.7), mat(0x8fa3a6, 0.4)];
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, to: THREE.Object3D = g) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  };
  const { x, z, w, d: deep, y } = FIELD;
  add(new THREE.BoxGeometry(w, 0.05, deep), turf, x, y + 0.03, z);
  const line = (dx: number, dz: number, a: number, b: number) => add(new THREE.BoxGeometry(a, 0.012, b), chalk, x + dx, y + 0.062, z + dz);
  for (const s of [-1, 1]) {
    line(0, s * (deep / 2 - 0.5), w - 1, 0.1);
    line(s * (w / 2 - 0.5), 0, 0.1, deep - 1);
    // Arco con sus dos parales.
    for (const k of [-1, 1]) add(new THREE.CylinderGeometry(0.05, 0.05, 2, 8), chalk, x + s * (w / 2 - 0.5), y + 1, z + k * 1.5);
    add(new THREE.CylinderGeometry(0.05, 0.05, 3, 8).rotateX(Math.PI / 2), chalk, x + s * (w / 2 - 0.5), y + 2, z);
  }
  line(0, 0, 0.1, deep - 1);
  add(new THREE.RingGeometry(2, 2.1, 32).rotateX(-Math.PI / 2), chalk, x, y + 0.07, z);

  // Domo de la terraza: costillas de metal, abierto para caminar por debajo.
  for (let i = 0; i < 6; i++) add(new THREE.TorusGeometry(3.6, 0.07, 6, 24, Math.PI).rotateY((i * Math.PI) / 6), steel, DOME.x, DOME.y, DOME.z);
  add(new THREE.SphereGeometry(3.55, 18, 5, 0, Math.PI * 2, 0, 0.7), panel, DOME.x, DOME.y, DOME.z);

  // La cabina caída, de lado, encima de su obstáculo.
  const o = d.obstacles.find((q) => q.id === 'cab_caida')!;
  const cabin = new THREE.Group();
  cabin.position.set(o.x, (o.y ?? 0) + 1, o.z);
  cabin.rotation.set(0, Math.PI / 2, 0.12);
  add(new THREE.BoxGeometry(0.16, 1.9, 3.2), red, 1, 0, 0, cabin);
  add(new THREE.BoxGeometry(2, 1.7, 0.08), cream, 0, 0, 1.58, cabin);
  add(new THREE.BoxGeometry(2, 1.7, 0.08), cream, 0, 0, -1.58, cabin);
  add(new THREE.BoxGeometry(1.2, 0.14, 3.2), steel, 0, 0.94, 0, cabin);
  g.add(cabin);
  return g;
}
