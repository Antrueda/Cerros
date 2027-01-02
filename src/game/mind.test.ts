import assert from 'node:assert/strict';
import test from 'node:test';
import { coverSpot, escape, hideouts, rivals, roleOf, soundRate, stepNoise } from './mind';
import { NavGrid } from './nav';
import type { BoxObstacle } from './types';

const box = (id: string, x: number, z: number, w: number, d: number, h: number, kind: BoxObstacle['kind'] = 'crate'): BoxObstacle => ({ id, x, z, w, d, h, kind });
const stand = (obs: BoxObstacle[]) => { const nav = new NavGrid(obs); return (x: number, z: number) => nav.free(x, z); };

test('el pasto tapa los pasos y el metal los delata', () => {
  assert.ok(stepNoise('correr', 'chapa') > stepNoise('correr', 'concreto'));
  assert.ok(stepNoise('correr', 'pasto') < stepNoise('correr', 'concreto'));
  assert.ok(stepNoise('agachado', 'chapa') < stepNoise('andar', 'pasto') * 1.2);
});

test('el chasqueador te pierde si te quedas quieto y te halla si corres', () => {
  assert.ok(soundRate(0, 5) < 0);
  assert.ok(soundRate(stepNoise('agachado', 'concreto'), 4) < 0);
  assert.ok(soundRate(stepNoise('correr', 'concreto'), 9) > 0);
  assert.ok(soundRate(0, 1) > 0);
});

test('tres saqueadores se reparten el trabajo y el que queda solo se cubre', () => {
  assert.deepEqual([7, 3, 5].map((id) => roleOf([7, 3, 5], id)).sort(), ['cubre', 'presiona', 'rodea']);
  assert.equal(roleOf([3], 3), 'cubre');
  assert.ok(rivals('saqueador', 'errante') && !rivals('errante', 'bruto') && !rivals('saqueador', 'saqueador'));
});

test('se cubre detrás de algo bajo, del lado contrario a quien dispara', () => {
  const obs = [box('caja', 0, 6, 3, 1, 1.05), box('muro', 8, 6, 3, 1, 3, 'wall')];
  const at = coverSpot({ x: 2, y: 0, z: 9 }, { x: 0, y: 0, z: -4 }, obs, stand(obs));
  assert.ok(at && at.z > 6.5 && Math.abs(at.x) <= 1.5);
  // De un muro alto no se puede asomar.
  assert.equal(coverSpot({ x: 8, y: 0, z: 9 }, { x: 8, y: 0, z: -4 }, [obs[1]], stand(obs)), null);
});

test('busca en rincones que no alcanza a ver, sin repetir', () => {
  const obs = [box('a', 4, 0, 2, 2, 1.5), box('b', -4, 2, 2, 2, 1.5)];
  const spots = hideouts({ x: 0, z: 0 }, 0, { x: 0, z: -6 }, obs, stand(obs));
  assert.ok(spots.length >= 2);
  for (const s of spots) assert.ok(stand(obs)(s.x, s.z));
  assert.deepEqual(hideouts({ x: 50, z: 50 }, 0, { x: 50, z: 44 }, obs, stand(obs)), []);
});

test('huye alejándose', () => {
  const to = escape({ x: 0, z: 5 }, { x: 0, z: 0 }, () => true)!;
  assert.ok(to.z > 20);
  assert.equal(escape({ x: 0, z: 5 }, { x: 0, z: 0 }, () => false), null);
});
