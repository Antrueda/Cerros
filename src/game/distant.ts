import * as THREE from 'three';
// @ts-expect-error: three trae este archivo sin tipos.
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

/** Versión de lejos: los mismos vértices con menos triángulos. `error`: cuánto puede cambiar la forma, en metros. */
export async function distant(geo: THREE.BufferGeometry, share: number, error: number): Promise<THREE.BufferGeometry> {
  await MeshoptSimplifier.ready;
  const { position } = geo.attributes;
  const flat = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) flat.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
  const idx = Uint32Array.from(geo.index ? geo.index.array : Array(position.count).keys());
  // Las costuras de textura no deben frenar la reducción: de lejos no se notan.
  const [less] = MeshoptSimplifier.simplify(idx, flat, 3, Math.floor((idx.length * share) / 3) * 3, error, ['Permissive', 'ErrorAbsolute']);
  const far = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) far.setAttribute(name, a);
  far.setIndex(new THREE.BufferAttribute(less, 1));
  far.boundingSphere = geo.boundingSphere;
  return far;
}
