import assert from 'node:assert/strict';
import test from 'node:test';
import { NavGrid } from './nav';
import { resolveCircleAABB } from './rules';
import { ENEMY_SPAWN_POINTS, INTERACTIVE_DOORS, WORLD_OBSTACLES } from './worldData';

/** Camina con las mismas colisiones del juego y devuelve los segundos que tarda, o Infinity. */
function walk(from: [number, number], to: [number, number, number?], radius = 0.45, obstacles = WORLD_OBSTACLES) {
  const nav = new NavGrid(obstacles);
  const field = nav.field(to[0], to[2] ?? 0, to[1]);
  let [x, z] = from;
  let y = 0;
  for (let t = 0; t < 90; t += 0.03) {
    if (Math.hypot(to[0] - x, to[1] - z) < 1.6) return { t, y };
    const p = nav.clear(x, z, to[0], to[1]) ? { x: to[0], z: to[1] } : nav.next(field, x, y, z);
    if (!p) return { t: Infinity, y };
    const d = Math.hypot(p.x - x, p.z - z) || 1;
    const r = resolveCircleAABB(x + ((p.x - x) / d) * 4.5 * 0.03, z + ((p.z - z) / d) * 4.5 * 0.03, y, radius, obstacles);
    x = r.x; z = r.z; y = r.floorY;
  }
  return { t: Infinity, y };
}

test('desde cada punto de aparición se llega a quien juega', () => {
  const goals: Array<[number, number]> = [[0, 16.6], [8.8, 8], [0.6, 4.4], [32, -8], [-20, 5.5]];
  for (const s of ENEMY_SPAWN_POINTS) {
    for (const g of goals) {
      for (const r of [0.45, 0.68]) assert.ok(walk([s.x, s.z], g, r).t < 45, `de ${s.x},${s.z} a ${g} con radio ${r}`);
    }
  }
});

test('se suben las escaleras de Monserrate', () => {
  const end = walk([-6, -29], [0, -53, 6.4]);
  assert.ok(end.t < 45);
  assert.ok(Math.abs(end.y - 6.4) < 0.1);
});

test('sin camino se avisa en vez de atravesar el muro', () => {
  const door = INTERACTIVE_DOORS[0];
  const shut = [...WORLD_OBSTACLES, { id: 'p', x: door.hingeX, z: door.hingeZ + door.d / 2, w: door.w, d: door.d, h: door.h, kind: 'wall' as const }];
  assert.equal(walk([-12, -4], [-20, 5.5], 0.45, shut).t, Infinity);
});

test('calcular el recorrido de todo el mapa es barato', () => {
  const nav = new NavGrid(WORLD_OBSTACLES);
  nav.field(0, 0, 0);
  const t = performance.now();
  for (let i = 0; i < 10; i++) nav.field(i, 0, i);
  assert.ok((performance.now() - t) / 10 < 40);
});
