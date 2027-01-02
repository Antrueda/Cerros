import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DISTRICTS } from './districts';
import { hear, surfaceAt } from './foley';
import { CLIPS } from './foleyClips';

const at = (id: keyof typeof DISTRICTS, x: number, z: number, y = 0) => surfaceAt(DISTRICTS[id], DISTRICTS[id].obstacles, x, z, y);

test('cada piso suena a lo que es', () => {
  const c = DISTRICTS.centro;
  assert.equal(at('centro', 1, -12), 'concreto');
  assert.equal(at('centro', (c.water!.minX + c.water!.maxX) / 2, (c.water!.minZ + c.water!.maxZ) / 2), 'agua');
  assert.equal(at('centro', c.look.manholes[0][0], c.look.manholes[0][1]), 'chapa');
  assert.equal(at('centro', c.look.sidewalks[0][0], c.look.sidewalks[0][1]), 'losa');
  assert.equal(at('chapinero', -13.5, 11, 0.04), 'madera');
  const crate = c.obstacles.find((o) => o.kind === 'crate' && !o.y)!;
  assert.equal(at('centro', crate.x, crate.z, crate.h), 'madera');
  const taxi = c.obstacles.find((o) => o.kind === 'taxi')!;
  assert.equal(at('centro', taxi.x, taxi.z, (taxi.y ?? 0) + taxi.h), 'chapa');
  assert.equal(at('monserrate', 0, 46), 'losa');
  assert.equal(at('monserrate', -60, 40), 'pasto');
});

test('se oye de qué lado viene y los muros lo apagan', () => {
  const ear = { x: 0, y: 0, z: 0, yaw: 0 };
  const right = hear(ear, { x: 6, y: 0, z: 0 }, 1, false);
  assert.ok(right.pan > 0.6);
  assert.ok(hear(ear, { x: -6, y: 0, z: 0 }, 1, false).pan < -0.6);
  // Con la cámara de espaldas al norte, la derecha es la izquierda.
  assert.ok(hear({ ...ear, yaw: Math.PI }, { x: 6, y: 0, z: 0 }, 1, false).pan < -0.6);
  assert.ok(hear(ear, { x: 0, y: 0, z: -6 }, 1, false).tone > hear(ear, { x: 0, y: 0, z: 6 }, 1, false).tone);
  const wall = hear(ear, { x: 6, y: 0, z: 0 }, 1, true);
  assert.ok(wall.gain < right.gain && wall.tone < 1200);
  assert.ok(hear(ear, { x: 20, y: 0, z: 0 }, 1, false).gain < right.gain);
  assert.equal(hear(ear, { x: 90, y: 0, z: 0 }, 1, false).gain, 0);
  assert.ok(hear(ear, { x: 90, y: 0, z: 0 }, 4, false).gain > 0);
});

test('las tomas no se pisan dentro del archivo', () => {
  const all = Object.values(CLIPS).flat();
  for (let i = 1; i < all.length; i++) assert.ok(all[i][0] >= all[i - 1][0] + all[i - 1][1] + 0.05);
});
