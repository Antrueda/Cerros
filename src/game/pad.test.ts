import assert from 'node:assert/strict';
import test from 'node:test';
import { PadButtons, padText, stick } from './pad';

test('la palanca ignora el temblor y llega a fondo', () => {
  assert.equal(stick(0.1, 0.1).len, 0);
  assert.equal(stick(0, -1).y, -1);
  assert.equal(stick(0.8, 0.8).len, 1);
  const half = stick(0.5, 0);
  assert.ok(half.x > 0.3 && half.x < 0.5);
});

test('un botón sostenido solo avisa una vez', () => {
  const b = new PadButtons();
  const on = [{ pressed: true, value: 1 }];
  const off = [{ pressed: false, value: 0 }];
  b.read(on);
  assert.ok(b.hit(0) && b.held(0));
  b.read(on);
  assert.ok(!b.hit(0) && b.held(0));
  b.read(off);
  assert.ok(b.up(0) && !b.held(0));
});

test('los avisos nombran el botón del mando', () => {
  assert.equal(padText('[E] Abrir portón · [U] Reparar portón'), '[Y] Abrir portón · [LB + ▼] Reparar portón');
  assert.equal(padText('[E] / [F] Ejecución cinemática'), '[Y] Ejecución cinemática');
  assert.equal(padText('[Clic / E] Colocar estructura · [B] Salir').replace('\u200b', ''), '[RT] Colocar estructura · [B] Salir');
  assert.equal(padText('[Espacio] Trepar', true), '[✕] Trepar');
});
