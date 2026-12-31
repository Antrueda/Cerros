import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_LOADOUT, equip, normalizeLoadout, WEAPON_META, WEAPON_SLOTS } from './rules';
import type { Loadout } from './types';

test('cada arma cabe en un solo espacio', () => {
  assert.deepEqual(WEAPON_SLOTS.flatMap((s) => s.weapons).sort(), Object.keys(WEAPON_META).sort());
});

test('equipar cambia solo su espacio', () => {
  assert.deepEqual(equip(DEFAULT_LOADOUT, 'bow'), { golpe: 'machete', corta: 'pistol', larga: 'bow' });
  assert.deepEqual(equip(DEFAULT_LOADOUT, 'hacha'), { golpe: 'hacha', corta: 'pistol', larga: 'shotgun' });
});

test('una partida vieja o dañada queda con tres armas y la de la mano incluida', () => {
  assert.deepEqual(normalizeLoadout(undefined, 'ballesta'), { golpe: 'machete', corta: 'pistol', larga: 'ballesta' });
  assert.deepEqual(normalizeLoadout({ larga: 'nada' } as unknown as Loadout, 'bat'), { golpe: 'bat', corta: 'pistol', larga: 'shotgun' });
});
