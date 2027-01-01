import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyCraftRecipe, canCraftAt, CRAFTING_RECIPES, createInitialInventory, createInitialShelter, REFUGE_ZONES } from './rules';
import { zoneObstacles } from './refuge';
import { NavGrid } from './nav';
import { WORLD_OBSTACLES } from './worldData';

test('una zona se construye una vez y cobra sus materiales', () => {
  const inv = { ...createInitialInventory(), wood: 3, scrap: 2 };
  const one = applyCraftRecipe(inv, createInitialShelter(), 'zona_cocina');
  assert.ok(one.ok);
  assert.deepEqual(one.shelter.zones, ['dormitorio', 'taller', 'cocina']);
  assert.deepEqual([one.inventory.wood, one.inventory.scrap], [0, 0]);
  assert.equal(applyCraftRecipe({ ...one.inventory, wood: 9, scrap: 9 }, one.shelter, 'zona_cocina').ok, false);
  assert.equal(applyCraftRecipe({ ...inv, wood: 0 }, createInitialShelter(), 'zona_cocina').ok, false);
});

test('con todas las zonas se sigue llegando al banco, al armario y a cada lote', () => {
  const nav = new NavGrid([...WORLD_OBSTACLES, ...zoneObstacles(REFUGE_ZONES.map((z) => z.id))]);
  const goals: Array<[number, number]> = [[-5.4, 18.6], [-8.6, 24], [8.6, 24.6], [7.8, 16.2], [-7.5, 15.5], [8.6, 29.8], [-8.4, 27], [-9.4, 20.4]];
  for (const [gx, gz] of goals) {
    const field = nav.field(gx, 0, gz);
    let [x, z] = [0, 16.6];
    for (let i = 0; i < 200 && Math.hypot(gx - x, gz - z) > 1.2; i++) {
      const p = nav.clear(x, z, gx, gz) ? { x: gx, z: gz } : nav.next(field, x, 0, z);
      if (!p) break;
      x = p.x;
      z = p.z;
    }
    assert.ok(Math.hypot(gx - x, gz - z) <= 1.2, `no se llega a ${gx},${gz}; queda en ${x},${z}`);
  }
});

test('cada receta se hace en su lugar: lo urgente en cualquier parte, las obras solo en el refugio', () => {
  const at = (place: Parameters<typeof canCraftAt>[1]) => CRAFTING_RECIPES.filter((r) => canCraftAt(r.id, place)).map((r) => r.id);
  assert.deepEqual(at(null).sort(), ['bandage', 'bottle_decoy', 'molotov']);
  assert.ok(at('mesa').includes('melee_upgrade') && at('mesa').includes('mod_pistol_silencer') && !at('mesa').includes('turret_build'));
  assert.equal(at('refugio').length, CRAFTING_RECIPES.length);
});
