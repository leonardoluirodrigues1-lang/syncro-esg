// GET /health: roda só SELECT 1 e devolve o tempo. Banco falso, sem conexão real.
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
const { AppController } = require('../dist/app.controller');
const { ROTA_PUBLICA } = require('../dist/auth/publico.decorator');

test('health roda só SELECT 1 e responde { ok, ms }', async () => {
  const consultas = [];
  const controller = new AppController({ consultar: async (sql) => (consultas.push(sql), [{ 1: 1 }]) });
  const resposta = await controller.health();
  assert.deepEqual(consultas, ['SELECT 1']);
  assert.deepEqual(Object.keys(resposta), ['ok', 'ms']);
  assert.equal(resposta.ok, true);
  assert.ok(Number.isInteger(resposta.ms) && resposta.ms >= 0);
});

test('health é público (sem login)', () => {
  assert.equal(Reflect.getMetadata(ROTA_PUBLICA, AppController.prototype.health), true);
});
