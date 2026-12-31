import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { clip, METRICS, shapeFace, shapeFigure, shell, weld } from './bodyGeometry';
import { DEFAULT_CHARACTER, HEIGHT_RANGE, normalizeCharacter } from './rules';

const tube = () => {
  const g = new THREE.CylinderGeometry(0.1, 0.1, 1, 16, 10, true);
  const n = g.attributes.position.count;
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
  return weld(g).soup;
};

test('la prenda termina justo en el corte y queda por fuera de la piel', () => {
  const zone = clip(tube(), (p) => p.y - 0.13);
  assert.ok(Math.abs(Math.min(...zone.pos.map((p) => p.y)) - 0.13) < 1e-6);
  const g = shell(zone, { offset: () => 0.02 });
  const pos = g.attributes.position;
  for (let i = 0; i < zone.pos.length; i++) assert.ok(Math.hypot(pos.getX(i), pos.getZ(i)) > 0.115);
  const w = g.attributes.skinWeight;
  for (let i = 0; i < w.count; i++) assert.ok(Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) < 1e-5);
});

test('la forma de cara no toca el cuerpo y la ovalada deja el rostro igual', () => {
  const chest = new THREE.Vector3(0.05, 1.2, 0.08);
  shapeFace(chest, METRICS.m, 'cuadrada');
  assert.deepEqual(chest.toArray(), [0.05, 1.2, 0.08]);
  const jaw = new THREE.Vector3(0.05, 1.61, 0.06);
  shapeFace(jaw, METRICS.m, 'ovalada');
  assert.deepEqual(jaw.toArray(), [0.05, 1.61, 0.06]);
  shapeFace(jaw, METRICS.m, 'cuadrada');
  assert.ok(jaw.x > 0.05);
});

test('un personaje guardado antes de la ropa se completa', () => {
  const old = normalizeCharacter({ name: 'Ana', sex: 'male', hairStyle: 'trenzas_afro' });
  assert.equal(old.body, 'm');
  assert.equal(old.hairStyle, 'trenzas_afro');
  assert.deepEqual(old.outfit, DEFAULT_CHARACTER.outfit);
  assert.equal(normalizeCharacter({ heightCm: 900 }).heightCm, HEIGHT_RANGE.max);
});

test('cada cuerpo tiene su figura: cintura marcada en uno y recta en el otro', () => {
  const at = (body: 'm' | 'f', y: number) => {
    const p = new THREE.Vector3(0.14, y, 0);
    shapeFigure(p, new THREE.Vector3(1, 0, 0), [[0, 1]], ['spine_02'], METRICS[body]);
    return p.x;
  };
  assert.ok(at('f', METRICS.f.waist + 0.08) < at('m', METRICS.m.waist + 0.08) - 0.01);
  for (const b of ['m', 'f'] as const) assert.ok(at(b, METRICS[b].neck[1] - 0.2) < 0.14);
});

test('el pecho de mujer es un solo volumen: sube y baja una vez, sin pliegue', () => {
  for (const x of [0.03, 0.06, 0.09]) {
    let turns = 0;
    let up = true;
    let last = -1;
    for (let y = 1.17; y < 1.39; y += 0.005) {
      const p = new THREE.Vector3(x, y, 0.08);
      shapeFigure(p, new THREE.Vector3(0, 0, 1), [[0, 1]], ['spine_03'], METRICS.f);
      if (p.z > last + 1e-6 !== up) { turns++; up = !up; }
      last = p.z;
    }
    assert.equal(turns, 1, `x ${x}`);
  }
});
