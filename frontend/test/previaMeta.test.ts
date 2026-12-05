import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alvoComMelhoria, erroDoAlvo, limitesDoControle } from '../src/metas/previaMeta.ts';

test('atalhos: porcentagem sobre a base, no sentido da melhoria e no passo da unidade', () => {
  assert.equal(alvoComMelhoria(4144, 0.1, 'reduzir', 'kWh'), 3730); // 3729,6 arredondado a 1 kWh
  assert.equal(alvoComMelhoria(45, 0.2, 'aumentar', '%'), 54);
  assert.equal(alvoComMelhoria(90, 0.2, 'aumentar', '%'), 100); // percentual para em 100
  assert.equal(alvoComMelhoria(12.4, 0.05, 'reduzir', 'm³'), 11.8);
  assert.equal(alvoComMelhoria(2, 0.05, 'aumentar', 'un'), 2); // 2,1 un vira 2: a tela desabilita esse atalho
});

test('controle deslizante: da base até 50% de mudança', () => {
  assert.deepEqual(limitesDoControle(4144, 'reduzir', 'kWh'), [2072, 4144]);
  assert.deepEqual(limitesDoControle(4, 'aumentar', 'h'), [4, 6]);
  assert.deepEqual(limitesDoControle(80, 'aumentar', '%'), [80, 100]);
});

test('validação do alvo: igual à base ou no sentido de piorar', () => {
  assert.equal(erroDoAlvo(100, 100, 'reduzir'), 'igual');
  assert.equal(erroDoAlvo(100, 110, 'reduzir'), 'piora');
  assert.equal(erroDoAlvo(100, 90, 'reduzir'), '');
  assert.equal(erroDoAlvo(30, 25, 'aumentar'), 'piora');
  assert.equal(erroDoAlvo(30, 40, 'aumentar'), '');
});
