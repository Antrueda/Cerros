import assert from 'node:assert/strict';
import test from 'node:test';
import { DISTRICTS, groundAt } from './districts';
import { NavGrid } from './nav';
import { STAIRS } from './stairs';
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

for (const d of all) test(`todo lo que hay en ${d.name} se alcanza a pie desde la entrada`, () => {
  const nav = new NavGrid(d.obstacles);
  const from = d.passages[0].arrive;
  const field = nav.field(from.x, 0, from.z);
  const spots: Array<[string, number, number, number]> = [
    ...d.loot.map((l): [string, number, number, number] => [l.id, l.x, l.z, l.y ?? 0]),
    ...d.notes.map((n): [string, number, number, number] => [n.id, n.x, n.z, n.y ?? 0]),
    ...[...d.residents, ...d.ambush, ...(d.crowd ?? [])].map(([t, x, z]): [string, number, number, number] => [`${t} ${x},${z}`, x, z, 0]),
    ...d.flares.map(([x, z]): [string, number, number, number] => [`bengala ${x},${z}`, x, z, groundAt(d, x, z)]),
    ['banco', d.bench.x, d.bench.z, groundAt(d, d.bench.x, d.bench.z)], ['guardia', d.guard.x, d.guard.z, 0],
    ...d.ziplines.flatMap((z): Array<[string, number, number, number]> => [[`${z.id} sale`, z.startX, z.startZ, z.startY], [`${z.id} llega`, z.endX, z.endZ, groundAt(d, z.endX, z.endZ)]]),
  ];
  const bad: string[] = [];
  // A estos se llega trepando o por un puente, que el mapa de los enemigos no conoce; el banco es un mueble.
  const climb = new Set(['ropa_gorra', 'ropa_chaleco', 'note_azoteas', ...(d.id === 'centro' ? ['banco'] : [])]);
  for (const [name, x, z, y] of spots) {
    if (climb.has(name)) continue;
    if (field[NavGrid.cell(x, z)] >= 0x3fffffff) bad.push(`${name} no se alcanza`);
    else if (!/^(errante|chasqueador|bruto|saqueador)/.test(name) && Math.abs(nav.floor(x, z) - y) >= 0.1) bad.push(`${name}: altura ${y}, piso ${nav.floor(x, z)}`);
  }
  assert.deepEqual(bad, []);
});

for (const d of all) test(`de ${d.name} no se sale por un hueco`, () => {
  const nav = new NavGrid(d.obstacles);
  const { x, z } = d.passages[0].arrive;
  const field = nav.field(x, 0, z);
  for (let a = 0; a < 360; a += 1) {
    const r = 104.5 / Math.max(Math.abs(Math.cos((a * Math.PI) / 180)), Math.abs(Math.sin((a * Math.PI) / 180)));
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

test('por la tabla se cruza el callejón de azotea en azotea', () => {
  const d = DISTRICTS.centro;
  let y = 3.5;
  for (let x = 42; x < 49; x += 0.1) {
    const r = resolveCircleAABB(x, 13.4, y, 0.45, d.obstacles);
    assert.ok(Math.hypot(r.x - x, r.z - 13.4) < 0.01 && r.floorY > 3.4, `se cae en ${x}`);
    y = r.floorY;
  }
});

test('las escaleras tienen escalones de tamaño real', () => {
  for (const d of all) {
    const steps = d.obstacles.filter((o) => STAIRS.test(o.id));
    assert.ok(steps.length > 10);
    for (const s of steps) {
      const alongX = s.w < s.d;
      const run = Math.min(s.w, s.d);
      const next = [-1, 1].map((k) => floorUnder(s.x + (alongX ? k * run : 0), s.z + (alongX ? 0 : k * run), 99, d.obstacles) - s.h).sort((a, b) => a - b);
      assert.ok(next[0] > -0.21 && next[1] > 0.1 && next[1] < 0.21, `${s.id}: ${next}`);
    }
  }
});
