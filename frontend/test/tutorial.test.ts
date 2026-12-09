// Quando o tutorial de primeiro acesso abre sozinho (src/tutorial.ts). Rodar: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deveAbrirTutorial } from '../src/tutorial.ts';

test('abre logo depois do cadastro (pedido na sessão, conta nova)', () => {
  assert.equal(deveAbrirTutorial({ pedido: true, demo: false, visto: false }), true);
});

test('abre a cada entrada na demo, mesmo que já tenha visto', () => {
  assert.equal(deveAbrirTutorial({ pedido: true, demo: true, visto: true }), true);
});

test('não abre no login normal de conta que já viu', () => {
  assert.equal(deveAbrirTutorial({ pedido: false, demo: false, visto: true }), false);
  assert.equal(deveAbrirTutorial({ pedido: true, demo: false, visto: true }), false);
});

test('sem pedido (ex.: recarregar a página), não abre nem na demo', () => {
  assert.equal(deveAbrirTutorial({ pedido: false, demo: true, visto: false }), false);
});
