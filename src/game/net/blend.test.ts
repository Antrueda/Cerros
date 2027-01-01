import assert from 'node:assert/strict';
import test from 'node:test';
import { blend, InOrder, Timeline } from './blend';

test('mezcla posiciones, gira por el lado corto y no devuelve los gestos', () => {
  const a = { x: 0, yaw: 3, melee: 0.9, step: null as { t: number } | null, w: 'bat' };
  const b = { x: 2, yaw: -3, melee: 0.1, step: { t: 0.2 }, w: 'machete' };
  const m = blend(a, b, 0.25);
  assert.equal(m.x, 0.5);
  assert.ok(m.yaw > 3 && m.yaw < 3.1);
  assert.equal(m.melee, 0.1);
  assert.equal(m.step, null);
  assert.equal(blend(a, b, 0.75).w, 'machete');
});

test('la línea de tiempo suaviza aunque las fotos lleguen a destiempo', () => {
  const line = new Timeline<{ x: number }>();
  // El otro reloj va 5000 ms adelante y cada foto tarda entre 40 y 80 ms.
  for (let i = 0; i < 10; i++) line.push(5000 + i * 50, { x: i }, i * 50 + 40 + (i % 2) * 40);
  const at = line.sample(450 + 40)!.x;
  assert.ok(Math.abs(at - (450 - 110) / 50) < 0.1, String(at));
  assert.equal(line.sample(9999)!.x, 9);
});

test('los sucesos salen en orden y una sola vez', () => {
  const q = new InOrder();
  assert.deepEqual(q.take(1, 'b'), []);
  assert.deepEqual(q.take(0, 'a'), ['a', 'b']);
  assert.deepEqual(q.take(0, 'a'), []);
  assert.deepEqual(q.take(2, 'c'), ['c']);
});
