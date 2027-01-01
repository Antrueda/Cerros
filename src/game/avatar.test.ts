import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { flight, JUMP_SPEED, pickGait, solveTwoBone } from './avatar';

test('el paso sigue la velocidad y camina hacia atrás en reversa', () => {
  assert.equal(pickGait(0, 0, 0, false, false).clip, 'Idle_Loop');
  assert.equal(pickGait(0, 0, 0, true, false).clip, 'Crouch_Idle_Loop');
  assert.equal(pickGait(0, 5.7, 0, false, false).clip, 'Jog_Fwd_Loop');
  const back = pickGait(0, -2, 0, false, false);
  assert.ok(back.timeScale < 0);
  assert.ok(Math.abs(back.hipYaw) < 1e-6);
  assert.ok(pickGait(2, 0, 0, false, false).hipYaw > 1);
});

test('la mano llega al arma y no estira el brazo si está lejos', () => {
  const make = () => {
    const parent = new THREE.Group();
    parent.rotation.set(0.3, 1.1, -0.4);
    const [u, l, h] = [new THREE.Object3D(), new THREE.Object3D(), new THREE.Object3D()];
    parent.add(u); u.add(l); l.add(h);
    l.position.y = 0.27; h.position.y = 0.28;
    parent.updateMatrixWorld(true);
    return { u, l, h };
  };
  const near = make();
  const target = new THREE.Vector3(0.2, 0.1, 0.3);
  solveTwoBone(near.u, near.l, near.h, target, new THREE.Vector3(0, -1, 0));
  assert.ok(near.h.getWorldPosition(new THREE.Vector3()).distanceTo(target) < 1e-4);
  const far = make();
  solveTwoBone(far.u, far.l, far.h, new THREE.Vector3(0, 0, 5), new THREE.Vector3(0, -1, 0));
  const tip = far.h.getWorldPosition(new THREE.Vector3());
  assert.ok(tip.length() < 0.551 && tip.z > 0.54);
});

test('el vuelo va de 0 al despegar a 1 al volver al piso, y no se pasa en una caída larga', () => {
  assert.equal(flight(JUMP_SPEED), 0);
  assert.equal(flight(0), 0.5);
  assert.equal(flight(-JUMP_SPEED), 1);
  assert.equal(flight(-20), 1);
});
