import { test } from 'node:test';
import assert from 'node:assert/strict';
import { facadeGrid, seeded } from './city';

test('la fachada cubre el muro con piezas de escala razonable', () => {
  for (const len of [1.5, 4, 7.3, 14, 22]) {
    for (const h of [2.8, 3.6, 5, 7.5, 12]) {
      const g = facadeGrid(len, h);
      assert.ok(g.cols >= 1 && g.floors >= 1);
      assert.ok(Math.abs(g.cols * 2 * g.sx - len) < 1e-6, `largo ${len}`);
      assert.ok(g.sy > 0.5 && g.sy < 1.7, `alto ${h}: ${g.sy}`);
    }
  }
});

test('la ciudad sale igual en cada partida', () => {
  const a = seeded(7), b = seeded(7);
  for (let i = 0; i < 50; i++) {
    const v = a();
    assert.equal(v, b());
    assert.ok(v >= 0 && v < 1);
  }
});
