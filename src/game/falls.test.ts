import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { finisherFall } from './falls';
import { Ragdoll } from './ragdoll';

const body = () => {
  const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);
  const pair = (n: string, x: number, y: number, z = 0) => ({ [`${n}_l`]: v(x, y, z), [`${n}_r`]: v(-x, y, z) });
  return {
    ...pair('thigh', 0.1, 0.92), ...pair('calf', 0.1, 0.5, 0.03), ...pair('foot', 0.1, 0.1), ...pair('ball', 0.1, 0.03, 0.13),
    ...pair('upperarm', 0.17, 1.42), ...pair('lowerarm', 0.2, 1.15, -0.02), ...pair('hand', 0.2, 0.9, 0.04), neck_01: v(0, 1.48), cabeza: v(0, 1.68, 0.03),
  } as ConstructorParameters<typeof Ragdoll>[0];
};
const drop = (power: number, x: number, z: number, ground = (_x: number, _z: number, _y: number) => 0, walls?: Parameters<Ragdoll['step']>[2]) => {
  const d = new Ragdoll(body(), 1, { x, z, power }, { x: 0, z: 0 });
  let n = 0;
  for (; n < 400 && !d.asleep; n++) d.step(1 / 60, ground, walls);
  return { d, secs: n / 60 };
};

test('un cuerpo cae hacia donde lo empujan, queda tendido y se duerme', () => {
  for (const [x, z] of [[0, -1], [0, 1], [1, 0], [-0.7, 0.7]]) for (const power of [0.15, 0.5, 1]) {
    const { d, secs } = drop(power, x, z);
    const head = d.point('cabeza');
    assert.ok(head.y < 0.35, `cabeza a ${head.y.toFixed(2)} con ${power} hacia ${x},${z}`);
    assert.ok(head.x * x + head.z * z > 0.2, `no cayó hacia el golpe: ${head.x.toFixed(2)}, ${head.z.toFixed(2)}`);
    assert.ok(Math.hypot(head.x, head.z) < 4.5, 'salió volando demasiado');
    assert.ok(secs < 4.2);
    for (const p of d.pos) assert.ok(Number.isFinite(p.x + p.y + p.z) && p.y > 0);
    // Los huesos no se estiran.
    assert.ok(Math.abs(d.point('thigh_l').distanceTo(d.point('calf_l')) - body().thigh_l.distanceTo(body().calf_l)) < 0.04);
  }
});

test('un muro detiene el cuerpo', () => {
  const { d } = drop(1, 0, 1, undefined, (x, z, _y, r) => ({ x, z: Math.min(z, 0.5 - r) }));
  for (const p of d.pos) assert.ok(p.z < 0.56, `pasó el muro: ${p.z}`);
});

test('al borde de un muro alto sigue cayendo', () => {
  const { d } = drop(1, 0, 1, (_x, z) => (z > 0.4 ? -2 : 0));
  assert.ok(d.point('cabeza').y < 0);
});

test('un remate por la espalda lo tira de bruces', () => {
  assert.ok(finisherFall('bruces', { x: 0, z: -1 }, 0).z > 0.99);
  assert.ok(finisherFall('vuela', { x: 1, z: 0 }, 0).power > finisherFall('desploma', { x: 1, z: 0 }, 0).power);
});
