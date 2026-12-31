import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DISTRICTS } from './districts';
import { floorUnder } from './rules';

test('las canecas con fuego no quedan dentro de nada ni tapan el botín o una salida', () => {
  for (const d of Object.values(DISTRICTS)) {
    for (const [x, z] of d.look.fires) {
      const y = floorUnder(x, z, 99, d.obstacles);
      for (const o of d.obstacles) {
        const top = (o.y ?? 0) + o.h;
        if (top <= y + 0.05 || (o.y ?? 0) > y + 2) continue;
        const gap = Math.max(Math.abs(x - o.x) - o.w / 2, Math.abs(z - o.z) - o.d / 2);
        assert.ok(gap > 0.35, `${d.id}: fuego en ${x},${z} toca ${o.id}`);
      }
      for (const p of [...d.loot, ...d.passages]) assert.ok(Math.hypot(p.x - x, p.z - z) > 1, `${d.id}: fuego en ${x},${z} encima de algo`);
    }
  }
});
