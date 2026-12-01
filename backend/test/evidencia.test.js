// Evidência do lançamento (RF005 parcial): link opcional, só https; banco falso.
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
const { plainToInstance } = require('class-transformer');
const { validate } = require('class-validator');
const { AcaoDto } = require('../dist/acoes/dto/acao.dto');
const { AcoesService } = require('../dist/acoes/acoes.service');

const LANCAMENTO = { indicadorId: 1, valor: 10, dataReferencia: '2026-01-15' };
const erros = async (evidenciaUrl) =>
  (await validate(plainToInstance(AcaoDto, { ...LANCAMENTO, evidenciaUrl }))).map((e) => e.property);

test('evidência: opcional; só aceita https', async () => {
  assert.deepEqual(await erros(undefined), []);
  assert.deepEqual(await erros('https://drive.google.com/file/d/abc/view'), []);
  for (const ruim of ['http://exemplo.com/nota.pdf', 'javascript:alert(1)', 'drive.google.com/x', 'https://']) {
    assert.deepEqual(await erros(ruim), ['evidenciaUrl'], ruim);
  }
  assert.deepEqual(await erros('https://exemplo.com/' + 'a'.repeat(500)), ['evidenciaUrl']);
});

test('evidência: gravada ao criar e apagada ao editar sem o link', async () => {
  const comandos = [];
  const banco = {
    consultar: async () => [{ email: 'outro@empresa.com' }],
    executar: async (sql, p) => (comandos.push(p), 1),
  };
  const indicadores = { buscarDigitavel: async () => ({}), validarPercentual() {} };
  const periodos = { trimestreDaData: async () => ({ id: 'p1' }) };
  const acoes = new AcoesService(banco, indicadores, periodos);
  const usuario = { usuarioId: 'u1', empresaId: 'e1' };
  await acoes.criar(usuario, { ...LANCAMENTO, evidenciaUrl: 'https://x.com/nf.pdf' });
  assert.equal(comandos[0].at(-1), 'https://x.com/nf.pdf');
  await acoes.atualizar(usuario, 'a1', LANCAMENTO);
  assert.equal(comandos[1].at(-3), null); // evidencia_url = NULL; depois vêm id e empresa
});
