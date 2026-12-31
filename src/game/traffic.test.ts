import assert from 'node:assert/strict';
import test from 'node:test';
import { hasLineOfSight } from './aim';
import { DISTRICTS } from './districts';
import { NavGrid } from './nav';
import { BUS, BUS_PLANS } from './traffic';
import { resolveCircleAABB } from './rules';

for (const [name, x, z, flip] of [['centro', -4.2, -6.95, true], ['chapinero', 3.6, 10.5, false]] as const) test(`al TransMilenio de ${name} se entra por cada puerta y se recorre`, () => {
  const all = DISTRICTS[name].obstacles;
  const plan = BUS_PLANS[name === 'centro' ? 'dual' : 'bus'];
  const s = flip ? -1 : 1;
  for (const c of plan.doors) {
    let p = { x: x - 2.4 * s, z: z + c * s, floorY: 0 };
    for (let i = 0; i < 60; i++) p = resolveCircleAABB(p.x + 0.04 * s, p.z, p.floorY, 0.44, all);
    assert.ok(Math.abs(p.x - x) < 0.75 && p.floorY === BUS.floor, `puerta ${c}: ${JSON.stringify(p)}`);
  }
  // De la cola al frente sin salirse, y los enemigos también caben.
  const aisle = x - 0.37 * s;
  let p = { x: aisle, z: z + (-plan.half + 1.5) * s, floorY: BUS.floor };
  for (let i = 0; i < (plan.half * 2 - 3.4) / 0.05; i++) p = resolveCircleAABB(p.x, p.z + 0.05 * s, p.floorY, 0.44, all);
  assert.ok((p.z - z) * s > plan.half - 2 && Math.abs(p.x - x) < 0.8, JSON.stringify(p));
  const nav = new NavGrid(all);
  const field = nav.field(x - 3 * s, 0, z);
  assert.ok(field[NavGrid.cell(aisle, z + (plan.half - 2) * s)] < 0x3fffffff);
  assert.ok(field[NavGrid.cell(aisle, z + (-plan.half + 1.6) * s)] < 0x3fffffff);
  assert.equal(hasLineOfSight({ x: x + 4 * s, y: 2, z }, { x: aisle, y: 2, z }, all), true);
  assert.equal(hasLineOfSight({ x: x + 4 * s, y: 1.2, z }, { x: aisle, y: 1.2, z }, all), false);
});
