import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AutoQuality, liveQuality, QUALITY, QUALITY_LEVELS } from './quality';
import { mergeStatic } from './merge';
import { LightPool } from './lights';

test('la calidad baja al trabarse y no vuelve a un nivel que ya se trabó', () => {
  const q = new AutoQuality('media');
  for (let i = 0; i < 4; i++) assert.equal(q.judge(60), false);
  assert.equal(q.judge(60), true);
  assert.equal(q.level, 'alta');
  assert.equal(q.judge(25), true);
  for (let i = 0; i < 30; i++) q.judge(60);
  assert.equal(q.level, 'media');
  q.judge(20);
  q.judge(20);
  assert.equal(q.level, 'baja');
});

test('juntar mallas conserva posición, color y triángulos, y respeta lo que se mueve', () => {
  const root = new THREE.Group();
  const add = (color: number, x: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color }));
    m.position.x = x;
    root.add(m);
    return m;
  };
  add(0xff0000, 2);
  add(0x00ff00, 5).scale.x = -1;
  const door = add(0x0000ff, 1);
  const w = mergeStatic(root, [door]);
  assert.equal(w.group.children.length, 1);
  const geo = (w.group.children[0] as THREE.Mesh).geometry;
  assert.equal(geo.index!.count, 72);
  geo.computeBoundingBox();
  assert.deepEqual([geo.boundingBox!.min.x, geo.boundingBox!.max.x], [1.5, 5.5]);
  // Las caras del espejo siguen mirando hacia afuera.
  const { position: p, normal: n } = geo.attributes;
  const v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, geo.index!.getX(36 + k)));
  const out = v[1].sub(v[0]).cross(v[2].sub(v[0]));
  assert.ok(out.dot(new THREE.Vector3().fromBufferAttribute(n, geo.index!.getX(36))) > 0);
  assert.ok(door.layers.isEnabled(0));
});

test('las luces del grupo siguen a las más cercanas', () => {
  const scene = new THREE.Scene();
  for (const x of [0, 10, 20, 90]) {
    const l = new THREE.PointLight(0xffffff, 5, 8);
    l.position.x = x;
    scene.add(l);
  }
  const pool = new LightPool(scene);
  pool.resize(2);
  pool.collect();
  scene.updateMatrixWorld();
  const run = (x: number) => { for (let i = 0; i < 60; i++) pool.update(x, 0, 0, 0.1); };
  const lit = () => scene.children.filter((o) => (o as THREE.PointLight).layers.isEnabled(0) && (o as THREE.PointLight).intensity > 4.9).map((o) => o.position.x).sort((a, b) => a - b);
  run(1);
  assert.deepEqual(lit(), [0, 10]);
  run(88);
  assert.deepEqual(lit(), [20, 90]);
});

test('a mitad de partida no cambia nada que obligue a recompilar', () => {
  for (const built of QUALITY_LEVELS) for (const now of QUALITY_LEVELS) {
    const q = liveQuality(built, now);
    assert.equal(q.lights, QUALITY[built].lights);
    assert.equal(q.shadow > 0, QUALITY[built].shadow > 0);
  }
  assert.equal(liveQuality('media', 'baja').pixels, 1);
});
