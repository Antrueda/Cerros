import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BoxObstacle } from './types';
import { BUS, BUS_PLANS } from './traffic';

const RED = '#a3201c';
const YELLOW = '#d9a312';

/** Junta cajas de colores en una sola malla. */
class Boxes {
  private parts: THREE.BufferGeometry[] = [];
  add(x: number, y: number, z: number, w: number, h: number, d: number, color: string, tiltX = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (tiltX) g.rotateX(tiltX);
    g.translate(x, y, z);
    const c = new THREE.Color(color).multiplyScalar(0.62);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
    this.parts.push(g);
  }
  mesh(mat: THREE.Material) {
    const geo = mergeGeometries(this.parts)!;
    projectUv(geo);
    const m = new THREE.Mesh(geo, mat);
    this.parts.forEach((g) => g.dispose());
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

/** Interior y fuelle: el modelo solo trae el cascarón. */
function busInside(kind: 'bus' | 'dual', mat: THREE.Material): THREE.Mesh {
  const { half, doors, seats } = BUS_PLANS[kind];
  const b = new Boxes();
  const W = BUS.half;
  const F = BUS.floor;
  const inner = W - 0.1;
  b.add(0, F - 0.06, 0, inner * 2, 0.12, half * 2 - 0.2, '#3a3d3f');
  b.add(-0.35, F + 0.004, 0, 0.7, 0.01, half * 2 - 1.6, '#4a4e50');
  b.add(0, BUS.roof - 0.06, 0, inner * 2, 0.05, half * 2 - 0.3, '#b9b6ab');
  // Forro bajo las ventanas; del lado de las puertas se corta en cada una.
  b.add(inner - 0.01, F + 0.52, 0, 0.04, 1.04, half * 2 - 0.3, '#a9a69b');
  const edges = [-half + 0.15, ...doors.flatMap((c) => [c - BUS.doorHalf, c + BUS.doorHalf]).sort((p, q) => p - q), half - 0.15];
  for (let i = 0; i < edges.length; i += 2) if (edges[i + 1] - edges[i] > 0.1) b.add(-inner + 0.01, F + 0.52, (edges[i] + edges[i + 1]) / 2, 0.04, 1.04, edges[i + 1] - edges[i], '#a9a69b');
  for (const c of doors) {
    b.add(-W + 0.12, F - 0.04, c, 0.3, 0.09, BUS.doorHalf * 2, '#d9a312');
    for (const s of [-1, 1]) {
      // Hojas plegadas contra el marco y baranda de la entrada.
      b.add(-W + 0.24, 1.5, c + s * (BUS.doorHalf - 0.03), 0.42, 1.8, 0.05, '#2a2d2f');
      b.add(-W + 0.62, 1.7, c + s * (BUS.doorHalf + 0.12), 0.035, 2.2, 0.035, YELLOW);
    }
  }
  const seat = (x: number, z: number, faded: boolean) => {
    const color = faded ? '#7d2a22' : '#a3322a';
    b.add(x, F + 0.44, z, 0.38, 0.07, 0.42, color);
    b.add(x, F + 0.74, z - 0.22, 0.38, 0.6, 0.06, color, -0.12);
    b.add(x, F + 0.2, z - 0.02, 0.06, 0.4, 0.06, '#55585a');
  };
  for (const [from, to] of seats) {
    const n = Math.floor((to - from) / 0.8);
    for (let i = 0; i < n; i++) for (const [j, x] of [0.62, 1.03].entries()) seat(x, from + ((i + 0.55) * (to - from)) / n, (i * 3 + j) % 4 === 0);
    for (const z of [from, to]) b.add(0.4, 1.7, z, 0.035, 2.2, 0.035, YELLOW);
  }
  for (const x of [-0.95, -0.48, 0, 0.48, 0.95]) seat(x, -half + 0.6, x === 0);
  for (const x of [-0.75, 0.42]) b.add(x, 2.45, 0, 0.03, 0.03, half * 2 - 2.4, YELLOW);
  // Puesto del conductor.
  seat(0.7, half - 1.5, false);
  b.add(0.35, F + 0.5, half - 0.45, 1.5, 0.7, 0.4, '#2a2d2f');
  b.add(0.7, F + 0.9, half - 0.78, 0.44, 0.05, 0.4, '#1c1e20', 0.5);
  b.add(0.72, F + 0.75, half - 2.1, 0.95, 1.5, 0.05, '#8d8b82');
  if (kind === 'dual') {
    // Fuelle: láminas de caucho que suben y bajan.
    for (let i = 0; i <= 8; i++) {
      const z = -3.87 + i * 0.1125;
      const grow = i % 2 ? 0.05 : 0;
      for (const s of [-1, 1]) b.add(s * (W - 0.04 + grow / 2), 1.65, z, 0.12, 2.45, 0.115, i % 2 ? '#232526' : '#16181a');
      b.add(0, BUS.roof + 0.06 + grow / 2, z, W * 2, 0.14, 0.115, i % 2 ? '#232526' : '#16181a');
    }
    b.add(0, F + 0.012, -3.42, inner * 2, 0.02, 1, '#77797a');
  }
  return b.mesh(mat);
}

/** Letrero luminoso de la ruta. */
function routeSign(text: string): THREE.Mesh {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 64;
  const cx = cv.getContext('2d')!;
  cx.fillStyle = '#0b0b09';
  cx.fillRect(0, 0, 512, 64);
  cx.fillStyle = '#d98a1e';
  cx.font = '700 44px monospace';
  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillText(text, 256, 34);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.24), new THREE.MeshBasicMaterial({ map }));
}

/** Los modelos no traen coordenadas de textura: se proyectan para poder ensuciar la pintura. */
function projectUv(geo: THREE.BufferGeometry) {
  const { position, normal } = geo.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const up = Math.abs(normal.getY(i)) > 0.6;
    const side = Math.abs(normal.getX(i)) > Math.abs(normal.getZ(i));
    uv[i * 2] = (up || !side ? position.getX(i) : position.getZ(i)) / 3;
    uv[i * 2 + 1] = (up ? position.getZ(i) : position.getY(i)) / 3;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export interface VehicleVisual {
  group: THREE.Group;
  dispose(): void;
}

/** Pone los modelos donde el barrio tiene carros y buses. */
export async function loadVehicles(obstacles: BoxObstacle[]): Promise<VehicleVisual> {
  const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/vehiculos.glb`);
  const model = new Map(gltf.scene.children.map((o) => [o.name, o]));
  for (const root of model.values()) {
    root.updateWorldMatrix(true, true);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      // La posición viene comprimida: se pasa a metros antes de proyectar.
      const geo = m.geometry.clone();
      const p = geo.attributes.position;
      const flat = new Float32Array(p.count * 3);
      const v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(flat, i * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(flat, 3));
      geo.boundingBox = geo.boundingSphere = null;
      if ((m.material as THREE.Material).name === 'pintura') projectUv(geo);
      m.geometry = geo;
    });
  }
  const group = new THREE.Group();
  const paints = new Map<string, THREE.MeshStandardMaterial>();
  const plain = new THREE.MeshStandardMaterial({ name: 'pintura', vertexColors: true, roughness: 0.85 });
  const place = (into: THREE.Object3D, name: string, color: string, z = 0) =>
    model.get(name)!.traverse((o) => {
      const src = o as THREE.Mesh;
      if (!src.isMesh) return;
      let mat = src.material as THREE.MeshStandardMaterial;
      if (mat.name === 'pintura') {
        const base = mat;
        mat = paints.get(color) ?? base.clone();
        mat.color.set(color);
        paints.set(color, mat);
      }
      const mesh = new THREE.Mesh(src.geometry, mat);
      mesh.position.z = z;
      mesh.castShadow = mat.name !== 'vidrio_bus';
      mesh.receiveShadow = true;
      into.add(mesh);
    });

  for (const ob of obstacles) {
    if (!ob.car) continue;
    const { model: kind, turn, color } = ob.car;
    const g = new THREE.Group();
    g.position.set(ob.x, ob.y ?? 0, ob.z);
    g.rotation.y = (turn * Math.PI) / 2;
    if (kind === 'bus' || kind === 'dual') {
      const off = kind === 'dual' ? 2.45 : 0;
      place(g, 'bus_frente', RED, off);
      // En el dual el tramo del medio repite el que ya trae la cola.
      if (off) place(g, 'bus_medio', RED, off);
      place(g, 'bus_cola', RED, -off);
      g.add(busInside(kind, plain));
      const sign = routeSign(kind === 'dual' ? 'B74 PORTAL NORTE' : '8  GUATOQUE');
      sign.position.set(0, 2.6, BUS_PLANS[kind].half - 0.06);
      g.add(sign);
    } else {
      place(g, kind, color ?? YELLOW);
      const extra = new Boxes();
      if (kind === 'camion') {
        extra.add(0, 0.92, -1.15, 2.3, 0.14, 5.7, '#3a3a38');
        extra.add(0, 2.05, -1.15, 2.5, 2.1, 5.7, '#8f8a7c');
        for (let z = -3.7; z <= 1.6; z += 0.75) for (const s of [-1, 1]) extra.add(s * 1.26, 2.05, z, 0.04, 2.1, 0.07, '#6f6b60');
        for (const s of [-1, 1]) extra.add(s * 0.6, 2.05, -4.02, 1.14, 1.95, 0.05, '#77725f');
      } else if (!color) {
        extra.add(0, ob.h + 0.07, kind === 'logan' ? -0.15 : -0.2, 0.5, 0.15, 0.17, '#efeada');
      }
      if (kind === 'camion' || !color) g.add(extra.mesh(plain));
    }
    group.add(g);
  }
  return {
    group,
    dispose() {
      const mats = new Set<THREE.Material>();
      group.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        if (m.material) mats.add(m.material as THREE.Material);
      });
      gltf.scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      mats.forEach((m) => { (m as THREE.MeshBasicMaterial).name || (m as THREE.MeshBasicMaterial).map?.dispose(); m.dispose(); });
      group.removeFromParent();
    },
  };
}
