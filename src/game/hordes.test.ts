import assert from 'node:assert/strict';
import test from 'node:test';
import { DISTRICTS } from './districts';
import { ALLEY_SPAWNS, gateFor, goalOf, goalText, goalWon, startGoal } from './hordes';
import { NavGrid } from './nav';
import { createInitialShelter, GATES } from './rules';

test('cada oleada trae su objetivo y la última los junta', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(goalOf), ['resistir', 'sirena', 'vecino', 'entradas', 'final', 'sirena']);
  assert.ok(startGoal(5, 0.99).siren?.on);
  assert.equal(startGoal(3).civil?.state, 'oculto');
});

test('el premio pide cumplir el objetivo', () => {
  const s = createInitialShelter();
  const siren = startGoal(2);
  assert.equal(goalWon(siren, s), false);
  siren.siren!.on = false;
  assert.equal(goalWon(siren, s), true);
  const civil = startGoal(3);
  civil.civil!.state = 'muerto';
  assert.equal(goalWon(civil, s), false);
  assert.equal(goalWon(startGoal(4), s), true);
  assert.equal(goalWon(startGoal(4), { ...s, sideHp: 0 }), false);
  assert.match(goalText(startGoal(4), { ...s, sideHp: 0 }), /Callejón caída/);
});

test('cada quien golpea la entrada que le toca', () => {
  assert.equal(gateFor(GATES, { x: 0, z: -10 }).id, 'porton');
  assert.equal(gateFor(GATES, { x: 15, z: 30 }).id, 'callejon');
  assert.equal(gateFor(GATES, { x: 0, z: -10, gate: 'callejon' }).id, 'callejon');
});

test('a los sitios de cada objetivo se llega caminando', () => {
  const open = new NavGrid(DISTRICTS.centro.obstacles);
  const yard = open.field(0, 0, 17);
  const spots = [0, 0.4, 0.7].flatMap((k) => [startGoal(2, k).siren!, startGoal(3, k).civil!]);
  for (const p of [...spots, ...ALLEY_SPAWNS.map(([x, z]) => ({ x, z }))]) assert.ok(open.next(yard, p.x, 0, p.z), `${p.x}, ${p.z}`);
  const shut = new NavGrid([...DISTRICTS.centro.obstacles, ...GATES.map((g) => g.obstacle)]);
  assert.equal(shut.next(shut.field(0, 0, 18), 15, 0, 30), null);
  // Una sola entrada abierta basta para entrar.
  for (const g of GATES) {
    const one = new NavGrid([...DISTRICTS.centro.obstacles, g.obstacle]);
    assert.ok(one.next(one.field(0, 0, 17), 15, 0, 30), g.id);
  }
});
