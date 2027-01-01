import assert from 'node:assert/strict';
import test from 'node:test';
import { DISTRICTS } from './districts';
import { NavGrid } from './nav';
import { missionObstacles } from './survivors';
import { caravanRoute, pickStreet, spotNear, TRADES } from './street';
import { createInitialInventory } from './rules';

test('no se repite lo mismo y de día no hay apagón', () => {
  for (let r = 0; r < 1; r += 0.01) {
    assert.notEqual(pickStreet('caravana', true, r), 'caravana');
    assert.notEqual(pickStreet(null, false, r), 'apagon');
  }
  const all = new Set(Array.from({ length: 100 }, (_, i) => pickStreet(null, true, i / 100)));
  assert.equal(all.size, 5);
});

test('solo se eligen puntos a la distancia pedida', () => {
  assert.deepEqual(spotNear([[1, 0], [10, 0], [90, 0]] as const, 0, 0, 5, 50, 0.9), [10, 0]);
  assert.equal(spotNear([[1, 0]] as const, 0, 0, 5, 50, 0), null);
});

test('la caravana cruza cada barrio por donde se puede caminar', () => {
  for (const d of Object.values(DISTRICTS)) {
    const nav = new NavGrid([...d.obstacles, ...missionObstacles(d.id)]);
    let found = 0;
    for (const [px, pz] of d.flares) for (const r of [0, 0.5, 0.99]) {
      const way = caravanRoute(d.flares, px, pz, r);
      if (!way) continue;
      found++;
      const [[ax, az], [bx, bz]] = way;
      assert.ok(nav.next(nav.field(bx, nav.floor(bx, bz), bz), ax, nav.floor(ax, az), az), `${d.id}: ${way}`);
    }
    assert.ok(found > 0, d.id);
  }
});

test('lo que se cambia existe en el inventario', () => {
  const inv = createInitialInventory() as unknown as Record<string, unknown>;
  for (const t of TRADES) for (const k of [t.give, t.get]) assert.equal(typeof inv[k], 'number', k);
});

test('a las tapas de alcantarilla y a alguna caja de luz se llega caminando', () => {
  for (const d of Object.values(DISTRICTS)) {
    const nav = new NavGrid([...d.obstacles, ...missionObstacles(d.id)]);
    const from = d.passages[0].arrive;
    const field = nav.field(from.x, 0, from.z);
    const ok = (x: number, z: number) => nav.next(field, x, nav.floor(x, z), z) !== null;
    for (const [x, z] of d.look.manholes) assert.ok(ok(x, z), `${d.id} tapa ${x},${z}`);
    for (const [x, z] of d.look.lamps) {
      const s = x < 0 ? 1 : -1;
      if (nav.clear(x + s * 0.75, z, x + s * 1.95, z)) assert.ok(ok(x + s * 1.95, z), `${d.id} caja ${x},${z}`);
    }
  }
});
