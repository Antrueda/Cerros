import assert from 'node:assert/strict';
import test from 'node:test';
import { DISTRICTS, groundAt } from './districts';
import { NavGrid } from './nav';
import { floorUnder, resolveCircleAABB, ridePoint, zipBar, zipSpan } from './rules';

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

test('colgado de la tirolesa no se choca con nada', () => {
  for (const d of all) {
    for (const z of d.ziplines.filter((l) => !l.cabin)) {
      const { from, to } = zipSpan(z);
      for (let s = from; s <= to; s += 0.1) {
        const bar = zipBar(z, s);
        const feet = bar.y - 2.05;
        for (const ob of d.obstacles) {
          const near = Math.abs(bar.x - ob.x) < ob.w / 2 + 0.3 && Math.abs(bar.z - ob.z) < ob.d / 2 + 0.3;
          assert.ok(!near || (ob.y ?? 0) > bar.y || (ob.y ?? 0) + ob.h < feet, `${z.id} a ${s.toFixed(1)} m roza ${ob.id}`);
        }
      }
      const end = zipBar(z, to);
      assert.ok(end.y - 1.93 - floorUnder(end.x, end.z, end.y, d.obstacles) < 0.7, `${z.id} suelta desde muy alto`);
    }
  }
});

test('las escaleras tienen escalones de tamaño real', () => {
  for (const d of all) {
    const steps = d.obstacles.filter((o) => /^(grada|mons_step|roof_step|azo_(step|n|alto_paso)|bas_grada)_/.test(o.id));
    assert.ok(steps.length > 10);
    for (const s of steps) {
      const alongX = s.w < s.d;
      const run = Math.min(s.w, s.d);
      const next = [-1, 1].map((k) => floorUnder(s.x + (alongX ? k * run : 0), s.z + (alongX ? 0 : k * run), 99, d.obstacles) - s.h).sort((a, b) => a - b);
      assert.ok(next[0] > -0.21 && next[1] > 0.1 && next[1] < 0.21, `${s.id}: ${next}`);
    }
  }
});
