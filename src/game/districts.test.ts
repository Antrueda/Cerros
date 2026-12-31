import assert from 'node:assert/strict';
import test from 'node:test';
import { DISTRICTS, groundAt } from './districts';
import { NavGrid } from './nav';
import { resolveCircleAABB, ridePoint } from './rules';

const all = Object.values(DISTRICTS);

test('cada paso tiene su regreso y se llega a un lugar libre', () => {
  for (const d of all) {
    for (const p of d.passages) {
      const back = DISTRICTS[p.to].passages.find((q) => q.to === d.id);
      assert.ok(back, `${d.id} → ${p.to} sin regreso`);
      const r = resolveCircleAABB(p.arrive.x, p.arrive.z, p.y ?? 0, 0.45, d.obstacles);
      assert.ok(Math.hypot(r.x - p.arrive.x, r.z - p.arrive.z) < 0.01 && r.floorY === (p.y ?? 0), `llegada tapada en ${d.id}`);
    }
  }
});

for (const d of [DISTRICTS.chapinero, DISTRICTS.monserrate]) test(`todo lo que hay en ${d.name} se alcanza a pie desde la entrada`, () => {
  const nav = new NavGrid(d.obstacles);
  const from = d.passages[0].arrive;
  const field = nav.field(from.x, 0, from.z);
  const spots: Array<[string, number, number, number]> = [
    ...d.loot.map((l): [string, number, number, number] => [l.id, l.x, l.z, l.y ?? 0]),
    ...d.notes.map((n): [string, number, number, number] => [n.id, n.x, n.z, n.y ?? 0]),
    ...[...d.residents, ...d.ambush, ...(d.crowd ?? [])].map(([t, x, z]): [string, number, number, number] => [`${t} ${x},${z}`, x, z, 0]),
    ...d.flares.map(([x, z]): [string, number, number, number] => ['bengala', x, z, groundAt(d, x, z)]),
    ['banco', d.bench.x, d.bench.z, groundAt(d, d.bench.x, d.bench.z)], ['guardia', d.guard.x, d.guard.z, 0],
    ...d.ziplines.flatMap((z): Array<[string, number, number, number]> => [[`${z.id} sale`, z.startX, z.startZ, z.startY], [`${z.id} llega`, z.endX, z.endZ, groundAt(d, z.endX, z.endZ)]]),
  ];
  for (const [name, x, z, y] of spots) {
    assert.ok(field[NavGrid.cell(x, z)] < 0x3fffffff, `${name} no se alcanza`);
    if (!/^(errante|chasqueador|bruto|saqueador)/.test(name)) assert.ok(Math.abs(nav.floor(x, z) - y) < 0.1, `${name}: altura ${y}, piso ${nav.floor(x, z)}`);
  }
});

for (const d of [DISTRICTS.chapinero, DISTRICTS.monserrate]) test(`de ${d.name} no se sale por un hueco`, () => {
  const nav = new NavGrid(d.obstacles);
  const { x, z } = d.passages[0].arrive;
  const field = nav.field(x, 0, z);
  for (let a = 0; a < 360; a += 1) {
    const r = 63;
    const c = NavGrid.cell(Math.cos((a * Math.PI) / 180) * r, Math.sin((a * Math.PI) / 180) * r);
    assert.ok(field[c] === 0x3fffffff, `fuga hacia ${a}°`);
  }
});

test('los hallazgos no se confunden entre barrios', () => {
  const ids = all.flatMap((d) => [...d.loot, ...d.notes].map((l) => l.id));
  assert.equal(new Set(ids).size, ids.length);
});

test('las cabinas pasan por encima del cerro y se cruzan a la misma altura', () => {
  const d = DISTRICTS.monserrate;
  const [up, down] = d.ziplines;
  for (let i = 0; i <= 100; i++) {
    const p = ridePoint(up, i / 100);
    assert.ok(p.y >= groundAt(d, p.x - 2.2, p.z) - 0.01 && p.y >= groundAt(d, p.x + 2.2, p.z) - 0.01, `choca en z ${p.z}`);
    const q = ridePoint(down, 1 - i / 100);
    assert.ok(Math.abs(p.y - q.y) < 1e-6 && Math.abs(p.z - q.z) < 1e-6);
  }
});
