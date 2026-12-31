import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GRIPS } from './avatar';
import { fist, gripHandle, type HandGrip, type HandPose, type RestFingers } from './hands';

/** Dedos en reposo del cuerpo base: nudillo, giro y largo de cada falange. */
function restHand(side: 'l' | 'r'): RestFingers {
  const s = side === 'r' ? 1 : -1;
  const rest: RestFingers = new Map();
  const add = (f: string, root: number[], q: number[], lengths: number[]) => {
    rest.set(`${f}_01_${side}`, { p: new THREE.Vector3(root[0] * s, root[1], root[2]), q: new THREE.Quaternion(...(q as [number, number, number, number])) });
    lengths.forEach((y, i) => rest.set(`${f}_0${i + 2}${i === 2 ? '_leaf' : ''}_${side}`, { p: new THREE.Vector3(0, y, 0), q: new THREE.Quaternion() }));
  };
  const flat = [-0.057, -0.705 * s, 0.057 * s, 0.705];
  add('index', [-0.001, 0.082, 0.035], flat, [0.041, 0.019, 0.022]);
  add('middle', [-0.002, 0.081, 0.01], flat, [0.042, 0.024, 0.023]);
  add('ring', [-0.003, 0.078, -0.011], flat, [0.042, 0.023, 0.017]);
  add('pinky', [-0.013, 0.073, -0.03], flat, [0.037, 0.018, 0.014]);
  add('thumb', [-0.015, 0.012, 0.031], [-0.312 * s, 0.939, 0.127, -0.064 * s], [0.04, 0.031, 0.031]);
  return rest;
}

/** Posición de cada articulación en los ejes del arma. */
function joints(side: 'l' | 'r', rest: RestFingers, pose: HandPose, at: readonly number[], f: string) {
  const p = new THREE.Vector3(...(at as [number, number, number])).add(pose.offset);
  const q = pose.turn.clone();
  return [1, 2, 3, 4].map((k) => {
    const n = `${f}_0${k}${k === 4 ? '_leaf' : ''}_${side}`;
    p.add(rest.get(n)!.p.clone().applyQuaternion(q));
    if (k < 4) q.multiply(pose.fingers.get(n)!);
    return p.clone();
  });
}

const axisGap = (p: THREE.Vector3, g: HandGrip) => {
  const axis = new THREE.Vector3(...g.handle.axis).normalize();
  const rel = p.clone().sub(new THREE.Vector3(...g.handle.at));
  return rel.addScaledVector(axis, -rel.dot(axis));
};

for (const [name, grip] of Object.entries(GRIPS)) {
  for (const side of ['r', 'l'] as const) {
    // La cuerda del arco solo se engancha con los dedos.
    if (name === 'bow' && side === 'r') continue;
    test(`${name}: la mano ${side} envuelve el mango`, () => {
      const g = side === 'r' ? grip.right : grip.left;
      const rest = restHand(side);
      const pose = gripHandle(side, rest, g);
      const palm = new THREE.Vector3(...g.palm).normalize();
      for (const f of ['middle', 'ring']) {
        const pts = joints(side, rest, pose, g.handle.at, f);
        if (process.env.VER) console.log(name, side, f, pts.map((p) => p.toArray().map((v) => (v * 1000) | 0).join(',')).join('  '), [1, 2, 3].map((k) => (rest.get(`${f}_0${k}_${side}`)!.q.angleTo(pose.fingers.get(`${f}_0${k}_${side}`)!) * 57) | 0));
        const tip = axisGap(pts[3], g);
        // La punta pasa al otro lado del mango y queda pegada a él.
        assert.ok(tip.dot(palm) < 0, `${f} no da la vuelta`);
        assert.ok(tip.length() < Math.max(...g.handle.half) + 0.03, `${f} queda a ${tip.length().toFixed(3)}`);
      }
      if (g.indexAt) assert.ok(joints(side, rest, pose, g.handle.at, 'index')[3].distanceTo(new THREE.Vector3(...g.indexAt)) < 0.02);
    });
  }
}

test('el puño se cierra sobre una barra', () => {
  for (const side of ['l', 'r'] as const) {
    const rest = restHand(side);
    const pose = fist(side, rest, 0.016);
    const tip = joints(side, rest, pose, [0, 0, 0], 'middle')[3];
    assert.ok(Math.hypot(tip.x, tip.y) < 0.035);
  }
});
