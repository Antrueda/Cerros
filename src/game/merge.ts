import * as THREE from 'three';
import { distant } from './distant';

type Std = THREE.MeshStandardMaterial;
interface Bucket { mat: Std; cast: boolean; pos: number[]; nor: number[]; uv: number[]; col: number[]; surf: number[]; idx: number[] }

export interface MergedWorld {
  group: THREE.Group;
  /** Manzanas lejanas a la cámara: no hace falta reflejarlas. */
  away: THREE.Object3D[];
  /** Prepara las manzanas pesadas para verse de lejos. */
  thin(): Promise<void>;
  /** Cambia cada manzana a su versión liviana según lo lejos que esté la cámara. */
  view(from: THREE.Vector3): void;
  dispose(): void;
}

/** Desde aquí los detalles de una ventana miden menos que un píxel de celular. */
const FAR = 38;
/** Y desde aquí basta el bulto con sus ventanas. */
const AWAY = 72;

/** Lado de cada manzana en metros: lo que queda a la espalda no se dibuja. */
const BLOCK = 40;
const _v = new THREE.Vector3();
const _n = new THREE.Matrix3();
const _c = new THREE.Color();

/** Dos materiales se dibujan juntos si solo cambian de color, aspereza o metal: eso pasa a cada vértice. */
export function sameLook(m: Std): string {
  const map = (t?: THREE.Texture | null) => (t ? t.id : 0);
  return [m.type, map(m.map), map(m.normalMap), map(m.bumpMap), map(m.roughnessMap), map(m.emissiveMap), m.side, m.emissive ? _c.copy(m.emissive).multiplyScalar(m.emissiveIntensity).getHexString() : ''].join('|');
}

function surfacePerVertex(mat: Std) {
  if (!mat.isMeshStandardMaterial) return;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aSurface;\nvarying vec2 vSurface;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurface = aSurface;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSurface;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vSurface.x / max(roughness, 1e-3);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vSurface.y;');
  };
  mat.customProgramCacheKey = () => 'junto';
}

const mergeable = (o: THREE.Object3D): o is THREE.Mesh => {
  const m = o as THREE.Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
  if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh) return false;
  return [m.material].flat().every((k) => /^Mesh(Standard|Basic)Material$/.test(k.type) && !k.transparent && k.onBeforeCompile === THREE.Material.prototype.onBeforeCompile);
};

/**
 * Junta en pocas mallas todo lo que no se mueve de `root`. Los originales quedan ocultos en su sitio,
 * así quien los creó los sigue soltando igual. `keep` son las ramas que se animan o cambian.
 */
export function mergeStatic(root: THREE.Object3D, keep: Iterable<THREE.Object3D>): MergedWorld {
  const skip = new Set(keep);
  const buckets = new Map<string, Bucket>();
  const done: THREE.Mesh[] = [];
  root.updateWorldMatrix(true, true);
  const back = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const at = new THREE.Matrix4();
  const walk = (o: THREE.Object3D) => {
    if (!o.visible || skip.has(o)) return;
    if (mergeable(o)) { take(o); done.push(o); }
    o.children.forEach(walk);
  };
  const take = (mesh: THREE.Mesh) => {
    const { attributes, index, groups } = mesh.geometry;
    const { position, normal, uv, color } = attributes;
    at.multiplyMatrices(back, mesh.matrixWorld);
    _n.getNormalMatrix(at);
    const flip = at.determinant() < 0;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    _v.copy(mesh.geometry.boundingSphere!.center).applyMatrix4(at);
    const block = `${Math.round(_v.x / BLOCK)}_${Math.round(_v.z / BLOCK)}`;
    const mats = [mesh.material].flat() as Std[];
    const total = index ? index.count : position.count;
    for (const g of mats.length > 1 ? groups : [{ start: 0, count: total, materialIndex: 0 }]) {
      const mat = mats[g.materialIndex ?? 0];
      const key = `${sameLook(mat)}|${mesh.castShadow}|${block}`;
      let b = buckets.get(key);
      if (!b) buckets.set(key, (b = { mat, cast: mesh.castShadow, pos: [], nor: [], uv: [], col: [], surf: [], idx: [] }));
      const tinted = mat.vertexColors && color;
      const seen = new Map<number, number>();
      for (let i = g.start; i < g.start + g.count; i++) {
        // Un espejo da vuelta los triángulos.
        const at3 = (i - g.start) % 3;
        const j = flip ? i - at3 + 2 - at3 : i;
        const k = index ? index.getX(j) : j;
        let n = seen.get(k);
        if (n === undefined) {
          seen.set(k, (n = b.pos.length / 3));
          _v.fromBufferAttribute(position, k).applyMatrix4(at);
          b.pos.push(_v.x, _v.y, _v.z);
          _v.fromBufferAttribute(normal, k).applyMatrix3(_n).normalize();
          b.nor.push(_v.x, _v.y, _v.z);
          b.uv.push(uv ? uv.getX(k) : 0, uv ? uv.getY(k) : 0);
          b.surf.push(mat.roughness ?? 1, mat.metalness ?? 0);
          _c.copy(mat.color);
          b.col.push(_c.r * (tinted ? color.getX(k) : 1), _c.g * (tinted ? color.getY(k) : 1), _c.b * (tinted ? color.getZ(k) : 1));
        }
        b.idx.push(n);
      }
    }
  };
  walk(root);

  const group = new THREE.Group();
  const mats = new Map<string, Std>();
  for (const [key, b] of buckets) {
    const look = sameLook(b.mat);
    let mat = mats.get(look);
    if (!mat) {
      mat = b.mat.clone();
      mat.color.set(0xffffff);
      mat.vertexColors = true;
      surfacePerVertex(mat);
      mats.set(look, mat);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    geo.setAttribute('aSurface', new THREE.Float32BufferAttribute(b.surf, 2));
    geo.setIndex(b.idx);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `junto_${key}`;
    mesh.castShadow = b.cast;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  for (const m of done) {
    // Solo la malla: sus hijos pueden ser luces o piezas que sí se mueven.
    m.layers.disableAll();
    m.matrixAutoUpdate = false;
    m.geometry.dispose();
  }
  root.add(group);
  const blocks: { mesh: THREE.Mesh; near: THREE.BufferGeometry; far: THREE.BufferGeometry; away: THREE.BufferGeometry; rock: boolean }[] = [];
  /** Lo de la calle que no pasa de un piso: de lejos ni se ve. */
  const low = (group.children as THREE.Mesh[]).filter((m) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox!.max.y < 4.6 && m.geometry.index!.count < 9000; });
  let gone = false;
  const away: THREE.Object3D[] = [];
  return {
    group,
    away,
    async thin() {
      for (const mesh of [...group.children] as THREE.Mesh[]) {
        if (gone) return;
        const near = mesh.geometry;
        if (near.index!.count < 9000) continue;
        near.computeBoundingSphere();
        near.computeBoundingBox();
        const far = await distant(near, 0.3, 0.06);
        blocks.push({ mesh, near, far, away: await distant(far, 0.35, 0.3), rock: mesh.name.includes('roca') || (mesh.material as Std).name === 'roca' });
        // Un respiro entre manzanas, para no trabar la imagen.
        await new Promise((r) => setTimeout(r));
      }
    },
    view(from) {
      away.length = 0;
      for (const m of low) m.visible = m.geometry.boundingBox!.distanceToPoint(from) < AWAY;
      for (const b of blocks) {
        const gap = b.near.boundingBox!.distanceToPoint(from);
        if (gap > FAR) away.push(b.mesh);
        // Una roca pierde detalle sin que se note mucho antes que una fachada.
        const k = b.rock ? 0.4 : 1;
        b.mesh.geometry = gap > AWAY * k ? b.away : gap > FAR * k ? b.far : b.near;
      }
    },
    dispose() {
      gone = true;
      for (const b of blocks) { b.near.dispose(); b.far.dispose(); b.away.dispose(); }
      for (const m of group.children as THREE.Mesh[]) m.geometry.dispose();
      mats.forEach((m) => m.dispose());
      group.removeFromParent();
    },
  };
}

/** Objetos iguales regados por el mundo: cada pieza se dibuja una sola vez para todos. */
export class Repeats {
  readonly group = new THREE.Group();
  private nodes: THREE.Object3D[];
  private parts: THREE.InstancedMesh[] = [];
  private state = '';

  /** `nodes` tienen las mismas piezas en el mismo orden; siguen siendo quienes dicen dónde y si se ven. */
  constructor(nodes: THREE.Object3D[]) {
    this.nodes = nodes;
    for (const child of nodes[0].children as THREE.Mesh[]) {
      const inst = new THREE.InstancedMesh(child.geometry, child.material, nodes.length);
      inst.castShadow = child.castShadow;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      this.parts.push(inst);
      this.group.add(inst);
    }
    for (const n of nodes) for (const c of n.children) c.layers.disableAll();
  }

  update(animated = false) {
    const state = this.nodes.map((n) => (n.visible ? 1 : 0)).join('');
    if (!animated && state === this.state) return;
    this.state = state;
    const shown = this.nodes.filter((n) => n.visible);
    for (const [k, inst] of this.parts.entries()) {
      shown.forEach((n, i) => { n.updateWorldMatrix(true, true); inst.setMatrixAt(i, n.children[k].matrixWorld); });
      inst.count = shown.length;
      inst.instanceMatrix.needsUpdate = true;
    }
    this.group.visible = shown.length > 0;
  }

  dispose() {
    this.group.removeFromParent();
    for (const p of this.parts) p.dispose();
  }
}
