import assert from 'node:assert/strict';
import test from 'node:test';
import { DISTRICTS } from './districts';
import { NavGrid } from './nav';
import { ceilingAbove, createInitialInventory, createInitialShelter, findVaultTarget, GATES, repairGate, resolveCircleAABB, roofObstacle } from './rules';

test('los techos sostienen por encima y dejan el interior libre por debajo', () => {
  for (const d of Object.values(DISTRICTS)) {
    for (const f of d.interiors.filter((i) => i.ceilingY)) {
      const roof = roofObstacle(f)!;
      const all = [...d.obstacles, roof];
      const top = roof.y! + roof.h;
      assert.equal(resolveCircleAABB(f.x, f.z, f.ceilingY!, 0.44, all).floorY, top, f.id);
      const inside = resolveCircleAABB(f.x, f.z, f.y, 0.44, [roof]);
      assert.deepEqual([inside.x, inside.z, inside.floorY], [f.x, f.z, 0], f.id);
      assert.equal(ceilingAbove(f.x, f.z, f.y, 0.44, [roof]), roof.y, f.id);
    }
  }
});

test('desde adentro no se trepa a través del techo', () => {
  const f = DISTRICTS.centro.interiors.find((i) => i.id === 'floor_farmacia')!;
  const roof = roofObstacle(f)!;
  const x = f.x - f.w / 2 + 0.6;
  assert.ok(findVaultTarget(x, f.z, 1.8, -1, 0, DISTRICTS.centro.obstacles));
  assert.equal(findVaultTarget(x, f.z, 1.8, -1, 0, [...DISTRICTS.centro.obstacles, roof]), null);
});

test('el portón cierra el refugio y se repara con materiales', () => {
  const walls = DISTRICTS.centro.obstacles;
  const reach = (obstacles: typeof walls) => {
    const nav = new NavGrid(obstacles);
    return nav.next(nav.field(0, 0, 18), 0, 0, 4) !== null;
  };
  assert.equal(reach(walls), true);
  assert.equal(reach([...walls, ...GATES.map((g) => g.obstacle)]), false);
  const down = { ...createInitialShelter(), integrity: 0 };
  const fixed = repairGate({ ...createInitialInventory(), wood: 1, scrap: 1 }, down);
  assert.deepEqual([fixed.ok, fixed.shelter.integrity, fixed.inventory.wood, fixed.inventory.scrap], [true, 35, 0, 0]);
  assert.equal(repairGate(fixed.inventory, fixed.shelter).ok, false);
});
