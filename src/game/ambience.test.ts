import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { PLACES, pickAmbience } from './ambience';

test('cada sonido lejano de la lista existe en el sintetizador', () => {
  const code = readFileSync(new URL('./audio.ts', import.meta.url), 'utf8');
  for (const p of Object.values(PLACES)) for (const s of [...p.day, ...p.night]) assert.ok(code.includes(`case '${s}':`), s);
});

test('cada zona tiene su ambiente', () => {
  const at = (d: 'centro' | 'chapinero' | 'monserrate', x: number, z: number, y = 0) => pickAmbience(d, x, z, y, false, false, false);
  assert.equal(at('centro', 0, 0), 'calle');
  assert.equal(at('centro', 0, 60), 'plaza');
  assert.equal(at('centro', -54, 20), 'mercado');
  assert.equal(at('chapinero', 0, -44), 'plaza');
  assert.equal(at('monserrate', -52, 10, 3), 'bosque');
  assert.equal(at('monserrate', 0, -40, 12), 'cumbre');
  assert.equal(at('monserrate', 0, -80, 12), 'mercado');
  assert.equal(pickAmbience('centro', 0, 0, 0, true, true, false), 'tunel');
  assert.equal(pickAmbience('centro', 0, 0, 0, true, false, false), 'interior');
});
