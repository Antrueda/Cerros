import assert from 'node:assert/strict';
import test from 'node:test';
import { pickFall } from './falls';

test('se cae hacia donde empuja el golpe', () => {
  const mira = 0; // mira a +Z
  const deFrente = pickFall({ x: 0, z: -1 }, mira, 0.3, 0);
  assert.equal(deFrente.kind, 'desploma');
  assert.ok(Math.abs(Math.cos(deFrente.yaw) - 1) < 1e-9, 'sigue mirando a quien lo golpeó y cae de espaldas');
  assert.equal(pickFall({ x: 0, z: -1 }, mira, 1, 0).kind, 'vuela');
  const porDetras = pickFall({ x: 0, z: 1 }, mira, 1, 0);
  assert.equal(porDetras.kind, 'bruces');
  assert.ok(Math.abs(Math.cos(porDetras.yaw) - 1) < 1e-9);
});
