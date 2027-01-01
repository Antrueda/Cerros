import assert from 'node:assert/strict';
import test from 'node:test';
import { rayBody } from './aim';
import { DISTRICTS } from './districts';
import { DEFAULT_CHARACTER, GARMENTS, hasPerk, resolveCircleAABB } from './rules';
import type { GarmentId } from './types';
import { WARDROBE_POS, WORLD_OBSTACLES } from './worldData';

test('una prenda solo ayuda si se encontró y se lleva puesta', () => {
  const outfit = { ...DEFAULT_CHARACTER.outfit, shoes: 'tenis' as const };
  assert.equal(hasPerk('tenis', outfit, []), false);
  assert.equal(hasPerk('tenis', outfit, ['tenis']), true);
  assert.equal(hasPerk('botas', outfit, ['botas', 'tenis']), false);
});

test('cada prenda mejorada está en un lugar libre y al alcance', () => {
  for (const id of Object.keys(GARMENTS) as GarmentId[]) {
    const seeds = Object.values(DISTRICTS).flatMap((d) => d.loot.filter((l) => l.garment === id).map((s) => ({ s, d })));
    assert.equal(seeds.length, 1, id);
    const { s, d } = seeds[0];
    const at = resolveCircleAABB(s.x, s.z, s.y ?? 0, 0.44, d.obstacles);
    assert.ok(Math.hypot(at.x - s.x, at.z - s.z) < 0.01, `${id} dentro de un obstáculo`);
    assert.ok(Math.abs(at.floorY - (s.y ?? 0)) < 0.01, `${id} flota o está enterrada`);
    for (const o of d.loot) if (o !== s) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) > 2.4 || Math.abs((o.y ?? 0) - (s.y ?? 0)) > 2.2, `${id} tapa ${o.id}`);
  }
  const w = resolveCircleAABB(WARDROBE_POS.x, WARDROBE_POS.z, 0, 0.44, WORLD_OBSTACLES);
  assert.ok(Math.hypot(w.x - WARDROBE_POS.x, w.z - WARDROBE_POS.z) < 0.01);
});

test('el disparo a la cabeza sigue a la cabeza animada', () => {
  const body = { x: 0, y: 0, z: 0, yaw: 0, scale: 1, head: { x: 0.1, y: 1.35, z: 0.5 } };
  assert.equal(rayBody({ x: 0.1, y: 1.35, z: 5 }, { x: 0, y: 0, z: -1 }, body)?.zone, 'head');
  assert.equal(rayBody({ x: 0, y: 1.66, z: 5 }, { x: 0, y: 0, z: -1 }, body), null);
});
