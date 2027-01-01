import assert from 'node:assert/strict';
import test from 'node:test';
import { DISTRICTS } from './districts';
import { leapAt, planLeap } from './trepador';

const obs = DISTRICTS.bolivar.obstacles;
const hunt = (from: [number, number, number], prey: [number, number, number]) => {
  let at = { x: from[0], y: from[1], z: from[2] };
  const goal = { x: prey[0], y: prey[1], z: prey[2] };
  let n = 0;
  for (; n < 8 && Math.hypot(at.x - goal.x, at.z - goal.z, at.y - goal.y) > 1.5; n++) {
    const leap = planLeap(at, goal, obs);
    assert.ok(leap, `sin salto desde ${JSON.stringify(at)}`);
    at = leapAt(leap, 1);
  }
  return [n, Math.hypot(at.x - goal.x, at.z - goal.z), at.y] as const;
};

test('el Trepador sube a un techo, pasa al de al lado y baja', () => {
  // De la calle Manitas al techo de la segunda hilera.
  const [, near, y] = hunt([-38, 7, 25.4], [-38, 10.5, 21]);
  assert.ok(near < 1.5 && Math.abs(y - 10.5) < 0.1);
  assert.ok(hunt([-46, 10.5, 20], [-30, 10.5, 20])[0] >= 2);
  assert.ok(Math.abs(hunt([-38, 10.5, 23], [-38, 7, 27])[2] - 7) < 0.1);
});

test('no salta a través de un muro ni si no se acerca', () => {
  const wall = { id: 'm', x: 0, z: 3, w: 30, d: 0.5, h: 9, kind: 'wall' as const };
  const stop = planLeap({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 6 }, [wall]);
  assert.ok(!stop || stop.to.z < 2.75);
  assert.equal(planLeap({ x: 0, y: 0, z: 0 }, { x: 0.5, y: 0, z: 0 }, []), null);
  const leap = planLeap({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 6 }, [])!;
  assert.ok(leapAt(leap, 0.5).y > 0.8 && leapAt(leap, 1).y === 0);
});
