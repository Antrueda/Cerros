import test from 'node:test';
import assert from 'node:assert/strict';
import { applyReload, canReload, clampPitch, computeSpread, hasLineOfSight, rayBody, rayBox, rayWorld, spreadDir, viewDir } from './aim';
import { computeRangedDamage, createInitialInventory } from './rules';
import type { BoxObstacle } from './types';

const wall: BoxObstacle = { id: 'w', x: 0, z: -5, w: 4, d: 1, h: 3, kind: 'wall' };
const body = { x: 0, y: 0, z: -10, yaw: 0, scale: 1 };
const eye = { x: 0, y: 1.5, z: 0 };
const toward = (y: number) => {
  const len = Math.hypot(y - eye.y, 10);
  return { x: 0, y: (y - eye.y) / len, z: -10 / len };
};

test('la vista sube y baja', () => {
  assert.ok(viewDir(0, -0.5).y > 0);
  assert.ok(viewDir(0, 0.5).y < 0);
  assert.ok(clampPitch(-9) < 0 && clampPitch(9) > 0);
});

test('la altura de la mira decide la zona golpeada', () => {
  assert.equal(rayBody(eye, toward(1.68), body)?.zone, 'head');
  assert.equal(rayBody(eye, toward(1.15), body)?.zone, 'torso');
  assert.equal(rayBody(eye, toward(0.4), body)?.zone, 'legs');
  assert.equal(rayBody(eye, toward(2.6), body), null);
  assert.equal(rayBody(eye, viewDir(0.1, 0), body), null);
  // Un jefe a escala 1,85 tiene la cabeza donde a escala 1 no hay nada.
  assert.equal(rayBody(eye, toward(3.07), { ...body, scale: 1.85 })?.zone, 'head');
});

test('las paredes y el suelo detienen la bala', () => {
  assert.equal(rayWorld(eye, viewDir(0, 0), 40, [wall]), 4.5);
  assert.ok(rayWorld(eye, viewDir(0, 0), 40, [wall]) < rayBody(eye, toward(1.15), body)!.t);
  assert.ok(rayWorld(eye, viewDir(0, 0.5), 40, []) < 4);
  assert.equal(rayBox({ x: 0, y: 1, z: -5 }, viewDir(0, 0), wall), null);
  assert.equal(hasLineOfSight(eye, { x: 0, y: 1.2, z: -10 }, [wall]), false);
  assert.equal(hasLineOfSight(eye, { x: 0, y: 1.2, z: -3 }, [wall]), true);
  // Cobertura baja: tapa las piernas, no la cabeza.
  const low = { ...wall, h: 1.05, z: -9 };
  assert.ok(rayWorld(eye, toward(0.4), 40, [low]) < rayBody(eye, toward(0.4), body)!.t);
  assert.equal(rayWorld(eye, toward(1.68), 40, [low]), 40);
});

test('la dispersión no se sale del cono y apuntar la reduce', () => {
  for (const pitch of [-0.9, 0, 0.9]) {
    const d = viewDir(0.7, pitch);
    for (let i = 0; i < 200; i++) {
      const s = spreadDir(d, 0.05);
      assert.ok(Math.acos(Math.min(1, s.x * d.x + s.y * d.y + s.z * d.z)) <= 0.0501);
    }
  }
  assert.ok(computeSpread('pistol', true, false, 0) < computeSpread('pistol', false, false, 0));
  assert.ok(computeSpread('pistol', true, true, 1) > computeSpread('pistol', true, false, 0));
});

test('recargar pasa solo la munición que falta', () => {
  const inv = createInitialInventory();
  assert.equal(canReload(inv, 'pistol'), false);
  const used = { ...inv, pistolAmmo: 4, mag: { ...inv.mag, pistol: 3 } };
  assert.equal(canReload(used, 'pistol'), true);
  const full = applyReload(used, 'pistol');
  assert.equal(full.mag.pistol, 7);
  assert.equal(full.pistolAmmo, 0);
  assert.equal(canReload(full, 'pistol'), false);
});

test('la cabeza duele más que el torso y las piernas menos', () => {
  const inv = createInitialInventory();
  const dmg = (z: 'head' | 'torso' | 'legs') => computeRangedDamage('pistol', z, inv);
  assert.ok(dmg('head').damage > dmg('torso').damage);
  assert.ok(dmg('legs').damage < dmg('torso').damage);
  assert.ok(dmg('legs').postureDamage > dmg('torso').postureDamage);
});
