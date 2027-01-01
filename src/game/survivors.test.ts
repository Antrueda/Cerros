import assert from 'node:assert/strict';
import test from 'node:test';
import { DISTRICTS } from './districts';
import { NavGrid } from './nav';
import { zoneObstacles } from './refuge';
import { createInitialInventory, REFUGE_ZONES, resolveCircleAABB, type ZoneId } from './rules';
import { cacheKnown, CHORES, CLUES, cornerObstacles, goalsFor, MISSIONS, nextChore, nextGoal, payErrand, pointId, SURVIVORS, whereIs } from './survivors';
import { WARDROBE_POS, WORKBENCH_POS } from './worldData';

const nobody = new Set<string>();
const loot = (d: keyof typeof DISTRICTS) => DISTRICTS[d].loot;

test('cada persona cabe en el refugio aunque estén todas las zonas', () => {
  const all = new Set(SURVIVORS.map((s) => `sob_${s.id}`));
  const obs = [...DISTRICTS.centro.obstacles, ...zoneObstacles(REFUGE_ZONES.map((z) => z.id)), ...cornerObstacles(all)];
  const nav = new NavGrid(obs);
  const field = nav.field(0, 0, 16.6);
  for (const { id, home } of SURVIVORS) {
    const r = resolveCircleAABB(home.x, home.z, 0, 0.35, obs);
    assert.ok(Math.hypot(r.x - home.x, r.z - home.z) < 0.01, `${id} queda metido en un mueble`);
    assert.ok(field[NavGrid.cell(home.x, home.z)] < 0x3fffffff, `no se llega a ${id}`);
    for (const p of [WARDROBE_POS, WORKBENCH_POS]) assert.ok(Math.hypot(p.x - home.x, p.z - home.z) > 2.4, `${id} estorba`);
  }
  const solid = cornerObstacles(all);
  for (const c of solid) for (const o of obs) if (o.id !== c.id) assert.ok(Math.abs(c.x - o.x) >= (c.w + o.w) / 2 || Math.abs(c.z - o.z) >= (c.d + o.d) / 2 || (o.y ?? 0) >= c.h || (o.y ?? 0) + o.h < 0.2, `${c.id} choca con ${o.id}`);
});

test('las pistas apuntan a alijos raros que existen', () => {
  for (const d of Object.values(DISTRICTS)) for (const n of d.notes) {
    const id = CLUES[n.id];
    if (id) assert.ok(d.loot.some((l) => l.id === id && l.rare), `${n.id} → ${id}`);
  }
  const notes = new Set(Object.values(DISTRICTS).flatMap((d) => d.notes.map((n) => n.id)));
  for (const n of Object.keys(CLUES)) assert.ok(notes.has(n), n);
  assert.ok(!cacheKnown('bol_capitolio', nobody, []));
  assert.ok(cacheKnown('bol_capitolio', nobody, ['note_plaza']));
  assert.ok(cacheKnown('bol_capitolio', new Set(['sob_tomas']), []));
});

test('el indicador va de encargo a pista, llamado y misión, hasta que no queda nada', () => {
  const done = new Set<string>();
  const kinds = (notes: string[] = []) => goalsFor('centro', done, notes, loot('centro')).map((g) => g.kind);
  assert.equal(kinds()[0], 'auxilio');
  assert.equal(kinds(['note_plaza'])[0], 'pista');
  done.add('hab_rosa');
  const bag = SURVIVORS[0].errand;
  assert.ok(bag.kind === 'traer');
  const g = nextGoal(goalsFor('centro', done, ['note_plaza'], loot('centro')), 0, 0)!;
  assert.deepEqual([g.kind, g.x, g.z], ['encargo', bag.at.x, bag.at.z]);
  done.add('enc_rosa');
  assert.match(nextGoal(goalsFor('centro', done, [], loot('centro')), 0, 0)!.label, /Volver con Rosa/);
  for (const s of SURVIVORS) done.add(`sob_${s.id}`);
  assert.equal(kinds()[0], 'mision');
  MISSIONS.centro.points.forEach((_, i) => done.add(pointId('centro', i)));
  assert.equal(nextGoal(goalsFor('centro', done, [], loot('centro')), 0, 0), null);
});

test('quien recibe ayuda espera a que no lo vean y aparece en el refugio', () => {
  const [rosa, , yuli] = SURVIVORS;
  const done = new Set(['sob_yuli']);
  assert.equal(whereIs(yuli, 'chapinero', done, new Set(['yuli'])), yuli.at);
  assert.equal(whereIs(yuli, 'chapinero', done, nobody), null);
  assert.equal(whereIs(yuli, 'centro', done, nobody), yuli.home);
  assert.equal(whereIs(rosa, 'centro', done, nobody), rosa.at);
});

test('el encargo de materiales cobra lo justo y no deja a deber', () => {
  const s = SURVIVORS.find((p) => p.id === 'abelardo')!;
  const inv = { ...createInitialInventory(), wood: 10, scrap: 7 };
  assert.equal(payErrand(s, inv), null);
  const left = payErrand(s, { ...inv, scrap: 9 })!;
  assert.deepEqual([left.wood, left.scrap], [0, 1]);
});

test('en el refugio nadie usa una zona que no se ha construido', () => {
  for (const s of SURVIVORS) for (const zones of [[], ['cocina'], ['cocina', 'huerta', 'enfermeria']] as ZoneId[][]) {
    let i = -1;
    const seen = new Set<number>();
    for (let k = 0; k < 8; k++) {
      i = nextChore(s.id, i, zones);
      const { zone } = CHORES[s.id][i];
      assert.ok(!zone || zones.includes(zone), `${s.id} fue a ${zone}`);
      seen.add(i);
    }
    assert.equal(seen.size, CHORES[s.id].filter((c) => !c.zone || zones.includes(c.zone)).length);
  }
});
