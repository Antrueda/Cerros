import test from 'node:test';
import assert from 'node:assert/strict';
import { moveDuration, movePose, type ParkourMove } from './parkour';
import { findVaultTarget } from './rules';
import type { BoxObstacle } from './types';

const fence: BoxObstacle = { id: 'v', x: 0, z: -2, w: 3.6, d: 0.9, h: 1.05, kind: 'barrier', vaultable: true };

test('el salto empieza y termina en el suelo, sin tirones', () => {
  const moves: ParkourMove[] = [
    { from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 0, z: -3 }, edge: { x: 0, y: 1.05, z: -1.5 }, over: true },
    { from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 1.25, z: -2 }, edge: { x: 0, y: 1.25, z: -1 }, over: false },
    { from: { x: 0, y: 0, z: 0 }, to: { x: 0, y: 2.6, z: -2 }, edge: { x: 0, y: 2.6, z: -1 }, over: false },
  ];
  for (const m of moves) {
    assert.deepEqual(movePose(m, 0), m.from);
    const end = movePose(m, 1);
    assert.ok(Math.hypot(end.x - m.to.x, end.y - m.to.y, end.z - m.to.z) < 1e-9);
    const steps = 100;
    let prev = movePose(m, 0);
    for (let i = 1; i <= steps; i++) {
      const p = movePose(m, i / steps);
      const speed = Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z) / (moveDuration(m) / steps);
      assert.ok(speed < 16, `${speed.toFixed(1)} m/s en ${i}%`);
      prev = p;
    }
  }
});

test('desde cualquier distancia la valla queda atrás al caer', () => {
  for (const z of [-0.9, -0.3, 0.2]) {
    const vt = findVaultTarget(0, z, 0, 0, -1, [fence])!;
    assert.ok(vt.targetZ < -2.45 - 0.45, `desde ${z} cae en ${vt.targetZ}`);
    assert.equal(vt.edgeZ, -1.55);
  }
});
