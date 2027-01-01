import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FINISHERS, finisherPose, finisherSecs, pickDodge, pickShamble, swingContact, swingPose, SWINGS } from './combat';
import { WEAPON_META } from './rules';
import type { MeleeWeaponId } from './types';

const WEAPONS = Object.keys(SWINGS) as MeleeWeaponId[];

test('el arma pega en el punto de contacto de cada golpe', () => {
  for (const w of WEAPONS) for (const s of SWINGS[w]) {
    const secs = WEAPON_META[w].cooldown * (s.slow ?? 1);
    const at = swingContact(secs);
    assert.ok(at >= 0.11 && at < secs * 0.5);
    assert.ok(s.from < s.hit && s.hit < s.to);
    assert.ok(Math.abs(swingPose(at, secs, s) - s.hit) < 1e-9);
    assert.ok(Math.abs(swingPose(secs, secs, s) - s.to) < 1e-9);
  }
});

test('cada arma tiene su propia serie de golpes', () => {
  const series = WEAPONS.map((w) => SWINGS[w].map((s) => `${s.clip}@${s.from}`).join());
  assert.equal(new Set(series).size, WEAPONS.length);
});

test('el remate mata después de pegar y antes de terminar', () => {
  for (const w of WEAPONS) for (const f of Object.values(FINISHERS[w])) {
    assert.ok(f.hit <= f.kill && f.kill < finisherSecs(f));
    for (let t = 0; t <= finisherSecs(f); t += 0.05) { const { at } = finisherPose(f, t); assert.ok(at >= 0 && at <= 1); }
  }
});

test('se esquiva de lado o hacia atrás sin darle la espalda, y se rueda hacia adelante', () => {
  assert.equal(pickDodge(1, 0, 0, true), 'lado');
  assert.equal(pickDodge(0, -1, 0, true), 'atras');
  assert.equal(pickDodge(0, 0, 0, true), 'atras');
  assert.equal(pickDodge(0, 1, 0, true), 'rodada');
  assert.equal(pickDodge(1, 0, 0, false), 'rodada');
});

test('los errantes no caminan todos igual', () => {
  const kinds = new Set(Array.from({ length: 20 }, (_, i) => pickShamble('errante', (i * 0.618) % 1).kind));
  assert.deepEqual([...kinds].sort(), ['arrastra', 'cojo', 'suelto']);
  assert.equal(pickShamble('bruto', 0.1).kind, 'pesado');
});
