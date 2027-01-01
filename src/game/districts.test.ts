import assert from 'node:assert/strict';
import test from 'node:test';
import { DISTRICTS, groundAt } from './districts';
import { onRoof } from './bolivar';
import { NavGrid } from './nav';
import { STAIRS } from './stairs';
import { cableRuns, MISSIONS, missionObstacles, pointId, SURVIVORS } from './survivors';
import { floorUnder, resolveCircleAABB, ridePoint, roofObstacle, zipBar, zipSpan } from './rules';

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
  const nav = new NavGrid([...d.obstacles, ...missionObstacles(d.id)]);
  const from = d.passages[0].arrive;
  const field = nav.field(from.x, 0, from.z);
  const spots: Array<[string, number, number, number]> = [
    ...d.loot.map((l): [string, number, number, number] => [l.id, l.x, l.z, l.y ?? 0]),
    ...d.notes.map((n): [string, number, number, number] => [n.id, n.x, n.z, n.y ?? 0]),
    ...[...d.residents, ...d.ambush, ...(d.crowd ?? [])].map(([t, x, z]): [string, number, number, number] => [`${t} ${x},${z}`, x, z, 0]),
    ...d.flares.map(([x, z]): [string, number, number, number] => [`bengala ${x},${z}`, x, z, groundAt(d, x, z)]),
    ...d.benches.map((b, i): [string, number, number, number] => [`banco${i}`, b.x, b.z, b.y ?? 0]), ['guardia', d.guard.x, d.guard.z, 0],
    ...d.ziplines.flatMap((z): Array<[string, number, number, number]> => [[`${z.id} sale`, z.startX, z.startZ, z.startY], [`${z.id} llega`, z.endX, z.endZ, groundAt(d, z.endX, z.endZ)]]),
  ];
  // Lo de las misiones se usa desde al lado; a la gente se le habla de frente.
  const around = (x: number, z: number, y: number, name: string): Array<[string, number, number, number]> =>
    [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].map(([a, b]): [string, number, number, number] => [name, x + a, z + b, y]).filter(([, a, b]) => Math.abs(nav.floor(a, b) - y) < 0.1 && field[NavGrid.cell(a, b)] < 0x3fffffff).slice(0, 1);
  for (const s of SURVIVORS.filter((p) => p.district === d.id)) {
    spots.push([s.id, s.at.x, s.at.z, s.at.y ?? 0]);
    if (s.errand.kind === 'traer' && s.id !== 'tomas') spots.push([`encargo de ${s.id}`, s.errand.at.x, s.errand.at.z, s.errand.at.y ?? 0]);
    if (s.errand.kind === 'limpiar') spots.push(...s.errand.foes.map(([t, x, z]): [string, number, number, number] => [`${t} ${x},${z}`, x, z, 0]));
  }
  MISSIONS[d.id].points.forEach((p, i) => {
    const at = around(p.x, p.z, p.y ?? 0, `misión ${i}`);
    assert.ok(at.length, `misión ${i} de ${d.id} sin lugar al lado`);
    spots.push(...at, ...p.foes.map(([t, x, z]): [string, number, number, number] => [`${t} ${x},${z}`, x, z, 0]));
    for (const o of d.obstacles) assert.ok(Math.abs(o.x - p.x) > o.w / 2 + 0.3 || Math.abs(o.z - p.z) > o.d / 2 + 0.3 || (o.y ?? 0) + o.h <= (p.y ?? 0) + 0.05 || (o.y ?? 0) > (p.y ?? 0) + 2.4, `misión ${i} de ${d.id} metida en ${o.id}`);
  });
  const bad: string[] = [];
  // A estos se llega trepando o por un puente, que el mapa de los enemigos no conoce; el banco es un mueble.
  const climb = new Set(['ropa_gorra', 'ropa_chaleco', 'note_azoteas', ...(d.id === 'centro' ? ['banco0'] : []),
    // Pisos altos: el mapa solo guarda el de abajo. Se prueban subiendo las escaleras, más adelante.
    'gal_arriba', 'gal_arriba_2', 'apt_2', 'apt_3', 'apt_azotea', 'note_edificio', 'zip_edificio_parque sale',
    // Los techos y la terraza del museo, en Ciudad Bolívar.
    'cbo_techo_manitas', 'cbo_techo_paraiso', 'cbo_terraza', 'ropa_obra']);
  for (const [name, x, z, y] of spots) {
    if (climb.has(name)) continue;
    // Vigías y Trepadores: se paran en los techos.
    if (d.id === 'bolivar' && /^(saqueador|trepador)/.test(name) && onRoof(x, z)) continue;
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
  for (const d of all) for (const up of d.ziplines.filter((z) => z.cabin && z.endY > z.startY)) for (let i = 0; i <= 100; i++) {
    const down = d.ziplines.find((z) => z.cabin?.rope === up.cabin!.rope && z !== up)!;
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

test('se sube a cada piso alto con las colisiones del juego', () => {
  const d = DISTRICTS.chapinero;
  const obstacles = [...d.obstacles, ...d.interiors.flatMap((f) => roofObstacle(f) ?? [])];
  const walk = (name: string, path: Array<[number, number]>, end: number) => {
    let [x, z] = path[0];
    let y = 0;
    for (const [tx, tz] of path.slice(1)) {
      for (let n = 0; Math.hypot(tx - x, tz - z) > 0.15; n++) {
        assert.ok(n < 900, `${name}: atascado en ${x.toFixed(1)},${z.toFixed(1)} a ${y.toFixed(1)} m camino a ${tx},${tz}`);
        const k = Math.min(1, 0.05 / Math.hypot(tx - x, tz - z));
        const r = resolveCircleAABB(x + (tx - x) * k, z + (tz - z) * k, y, 0.45, obstacles);
        x = r.x; z = r.z; y = r.floorY;
      }
    }
    assert.ok(Math.abs(y - end) < 0.05, `${name}: terminó a ${y} m`);
  };
  const up: Array<[number, number]> = [[56, -15], [56, -19.4], [55, -19.4], [49.55, -19.3], [49.55, -26.4], [49.55, -32], [51.35, -32]];
  const lobby: Array<[number, number]> = [...up.slice(0, 5), [49.55, -32.4], [53.6, -32.4], [54, -26]];
  walk('nota del edificio', [...lobby, [55.4, -22]], 3.2);
  walk('segundo piso', [...lobby, [60, -25], [61.8, -20.4]], 3.2);
  walk('tercer piso', [...up, [51.35, -19.4], [54.8, -19.4], [55, -26], [58.4, -26], [61.6, -31.6]], 6.4);
  const roof: Array<[number, number]> = [...up, [51.35, -19.4], [53.15, -19.3], [53.15, -26.4]];
  walk('azotea', [...roof, [61.8, -29.4], [61.8, -32]], 9.6);
  walk('cable', [...roof, [60, -19]], 9.6);
  const gal: Array<[number, number]> = [[-44, 3], [-48.4, 3], [-48.4, -2.1], [-55.6, -2.1]];
  walk('local de arriba', [...gal, [-55.6, -5], [-48.4, -5.4]], 3.2);
  walk('por el puente', [...gal, [-56, 9.8], [-61.6, 11.6]], 3.2);
});

test('en Ciudad Bolívar se llega por los techos a la calle de arriba y por la escalera a la terraza', () => {
  const d = DISTRICTS.bolivar;
  const obstacles = [...d.obstacles, ...d.interiors.flatMap((f) => roofObstacle(f) ?? [])];
  const walk = (name: string, path: Array<[number, number]>, from: number, end: number) => {
    let [x, z] = path[0];
    let y = from;
    for (const [tx, tz] of path.slice(1)) for (let n = 0; Math.hypot(tx - x, tz - z) > 0.15; n++) {
      assert.ok(n < 900, `${name}: atascado en ${x.toFixed(1)},${z.toFixed(1)} a ${y.toFixed(1)} m camino a ${tx},${tz}`);
      const k = Math.min(1, 0.05 / Math.hypot(tx - x, tz - z));
      const r = resolveCircleAABB(x + (tx - x) * k, z + (tz - z) * k, y, 0.45, obstacles);
      x = r.x; z = r.z; y = r.floorY;
    }
    assert.ok(Math.abs(y - end) < 0.05, `${name}: terminó a ${y} m`);
  };
  // De cada azotea, por su tabla, a la hilera pegada al corte y de ahí a la calle siguiente.
  for (const [x, z, y] of [[-47.4, 34, 3.5], [-30, 34, 3.5], [-47.4, 4, 7], [-30, -26, 10.5], [-47.4, -56, 14], [-38.4, -56, 14]]) walk(`tabla ${x},${z}`, [[x, z + 16], [x, z + 4], [x, z - 2]], y + 3.5, y + 3.5);
  walk('terraza del museo', [[44, -82], [33, -82], [12, -86]], 17.5, 21.7);
  walk('plataforma del mirador', [[33.6, -65], [47, -65], [47, -60]], 17.5, 21);
});

test('el cable de Ciudad Bolívar arranca por tramos, al prender sus motores', () => {
  const line = (id: string) => DISTRICTS.bolivar.ziplines.find((z) => z.id === id)!.cabin!.needs;
  const on = (...i: number[]) => new Set(i.map((k) => pointId('bolivar', k)));
  assert.ok(!cableRuns('bolivar', line('cable_bajo_sube'), on(0)) && cableRuns('bolivar', line('cable_bajo_sube'), on(0, 1)));
  assert.ok(!cableRuns('bolivar', line('cable_alto_baja'), on(0, 1)) && cableRuns('bolivar', line('cable_alto_baja'), on(0, 1, 2)));
  assert.ok(DISTRICTS.monserrate.ziplines.filter((z) => z.cabin).every((z) => cableRuns('monserrate', z.cabin!.needs, on())));
});

test('las escaleras tienen escalones de tamaño real', () => {
  for (const d of all) {
    const solid = [...d.obstacles, ...d.interiors.flatMap((f) => roofObstacle(f) ?? [])];
    const steps = d.obstacles.filter((o) => STAIRS.test(o.id));
    assert.ok(steps.length > 10);
    for (const s of steps) {
      const alongX = s.w < s.d;
      const run = Math.min(s.w, s.d);
      const next = [-1, 1].map((k) => floorUnder(s.x + (alongX ? k * run : 0), s.z + (alongX ? 0 : k * run), s.h + 1, solid) - s.h).sort((a, b) => a - b);
      assert.ok(next[0] > -0.21 && next[1] > 0.1 && next[1] < 0.21, `${s.id}: ${next}`);
    }
  }
});
