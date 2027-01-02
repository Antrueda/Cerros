import assert from 'node:assert/strict';
import test from 'node:test';
import { DISTRICTS } from './districts';
import { SIGNAL, startNight, stepSignal } from './hordes';
import { NavGrid } from './nav';
import { zoneObstacles } from './refuge';
import { inYard, REFUGE_ZONES, resolveCircleAABB } from './rules';
import { calm, chapter, guardPost, MAST, PIECE_LIST, PIECES, pieceOut, RADIO, storyGoals, storyObstacles } from './story';
import { cornerObstacles, missionObstacles, MISSIONS, pointId, SURVIVORS } from './survivors';
import type { DistrictId } from './types';

const goals = (d: DistrictId, done: Set<string>) => storyGoals(d, done, DISTRICTS[d].passages);

test('la historia avanza de la voz al final, con los barrios en cualquier orden', () => {
  for (const order of [['centro', 'chapinero', 'bolivar'], ['bolivar', 'centro', 'chapinero'], ['chapinero', 'bolivar', 'centro']] as const) {
    const done = new Set<string>();
    assert.equal(chapter(done), 'voz');
    done.add('his_voz');
    for (const d of order) {
      assert.equal(chapter(done), 'piezas');
      assert.equal(pieceOut(d, done), false);
      MISSIONS[d].points.forEach((_, i) => done.add(pointId(d, i)));
      done.add(`mis_${d}`);
      assert.ok(pieceOut(d, done));
      assert.deepEqual([goals(d, done)[0].x, goals(d, done)[0].z], [PIECES[d].at.x, PIECES[d].at.z]);
      done.add(`pie_${d}`);
    }
    assert.equal(chapter(done), 'antena');
    assert.match(goals('monserrate', done)[0].label, /fogatas/);
    done.add('mis_monserrate');
    assert.equal(goals('monserrate', done)[0].x, MAST.x);
    done.add('his_antena');
    assert.ok(calm(chapter(done)));
    done.add('his_noche');
    assert.equal(chapter(done), 'decidir');
    done.add('fin_barrio');
    assert.equal(chapter(done), 'libre');
    assert.deepEqual(goals('centro', done), []);
  }
});

test('desde cualquier barrio y en cualquier momento hay a dónde ir', () => {
  const marks = ['his_voz', 'pie_bolivar', 'pie_centro', 'pie_chapinero', 'mis_monserrate', 'his_antena', 'his_noche'];
  for (let n = 0; n <= marks.length; n++) for (const d of Object.keys(DISTRICTS) as DistrictId[]) {
    const list = goals(d, new Set(marks.slice(0, n)));
    assert.ok(list.length > 0, `${d} tras ${marks[n - 1]}`);
    for (const g of list) assert.ok(Number.isFinite(g.x + g.z) && g.label);
  }
  // Lo que ya se hizo antes de que existiera la historia cuenta.
  assert.ok(pieceOut('centro', new Set(['mis_centro', 'his_voz'])));
});

test('se llega al radio, a las piezas y a la antena, y no estorban', () => {
  const near = (d: DistrictId, obs: Parameters<typeof resolveCircleAABB>[4], x: number, y: number, z: number, from: { x: number; y?: number; z: number }) => {
    const r = resolveCircleAABB(x, z, y, 0.45, obs);
    assert.ok(Math.hypot(r.x - x, r.z - z) < 0.01, `${d} tapado en ${x}, ${z}`);
    const nav = new NavGrid(obs);
    assert.ok(nav.next(nav.field(x, y, z), from.x, from.y ?? 0, from.z), `${d} sin camino a ${x}, ${z}`);
  };
  const all = new Set(SURVIVORS.map((s) => `sob_${s.id}`));
  near('centro', [...DISTRICTS.centro.obstacles, ...zoneObstacles(REFUGE_ZONES.map((z) => z.id)), ...cornerObstacles(all), ...storyObstacles('centro')], RADIO.x, 0, RADIO.z - 1.2, { x: 0, z: 16.6 });
  for (const d of PIECE_LIST) {
    const { x, y, z } = PIECES[d].at;
    const p = MISSIONS[d].points[d === 'centro' ? 0 : 2];
    near(d, [...DISTRICTS[d].obstacles, ...missionObstacles(d)], x, y, z, { x: p.x + 1.6, y: p.y, z: p.z + 1.4 });
  }
  near('monserrate', [...DISTRICTS.monserrate.obstacles, ...missionObstacles('monserrate'), ...storyObstacles('monserrate')], MAST.x + 1.6, MAST.y, MAST.z, { x: -50, y: 12, z: -38 });
});

test('cada vecino tiene su puesto en el muro y nadie cae al patio', () => {
  const all = new Set(SURVIVORS.map((s) => `sob_${s.id}`));
  const posts = SURVIVORS.map((s) => guardPost(s.id, all));
  assert.equal(new Set(posts.map((p) => p.x)).size, SURVIVORS.length);
  for (const p of posts) {
    assert.ok(DISTRICTS.centro.obstacles.some((o) => o.id.startsWith('ref_front') && Math.abs(p.x - o.x) < o.w / 2 && Math.abs(p.z - o.z) < o.d / 2 && o.h === p.y));
    assert.ok(Math.abs(p.x) > 3.4);
  }
  assert.ok(inYard(RADIO.x, RADIO.z));
});

test('la señal se cae dos veces, se detiene con alguien adentro y termina', () => {
  const s = startNight().signal!;
  let t = 0, falls = 0, boss = 0;
  const run = (secs: number, inside = false) => { for (let i = 0; i < secs * 20; i++) { t += 0.05; if (stepSignal(s, 0.05, 5, inside) === 'pesado') boss++; } };
  run(5, true);
  assert.equal(s.left, SIGNAL.secs);
  while (s.left > 0 && t < 400) {
    run(1);
    if (s.off) { falls++; const at = s.left; run(3); assert.equal(s.left, at); s.off = false; }
  }
  assert.deepEqual([s.left, falls, boss], [0, 2, 1]);
  assert.equal(stepSignal(s, 99, 0, false), null);
});
