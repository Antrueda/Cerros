import assert from 'node:assert/strict';
import test from 'node:test';
import { touchPrompt } from './touch';

test('el aviso del juego se vuelve botón, sin nombrar teclas', () => {
  assert.equal(touchPrompt(null), null);
  assert.deepEqual(touchPrompt('[E] Saquear suministros'), { action: 'interact', text: 'Saquear suministros', also: undefined });
  assert.equal(touchPrompt('[Espacio] Trepar obstáculo')!.action, 'jump');
  assert.deepEqual(touchPrompt('[E] / [F] Ejecución cinemática'), { action: 'interact', text: 'Ejecución cinemática', also: undefined });
  assert.equal(touchPrompt('[F] Eliminación silenciosa')!.action, 'execute');
  const gate = touchPrompt('[E] Cerrar portón · [U] Reparar portón (1 madera, 1 chatarra)')!;
  assert.deepEqual([gate.action, gate.text, gate.also?.action], ['interact', 'Cerrar portón', 'repair']);
  assert.equal(touchPrompt('[U] Reparar portón (1 madera, 1 chatarra)')!.action, 'repair');
  assert.equal(touchPrompt('Paso cerrado mientras dure la horda')!.action, null);
});
