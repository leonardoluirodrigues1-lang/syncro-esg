// Cadastro: CNPJ conferido pelos dígitos verificadores (módulo 11), no DTO.
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
const { plainToInstance } = require('class-transformer');
const { validate } = require('class-validator');
const { cnpjValido } = require('../dist/comum/cnpj');
const { CadastroDto } = require('../dist/auth/dto/cadastro.dto');

test('cnpjValido: dígitos verificadores e sequências repetidas', () => {
  assert.equal(cnpjValido('11.222.333/0001-81'), true);
  assert.equal(cnpjValido('11222333000181'), true);
  assert.equal(cnpjValido('11.222.333/0001-80'), false);
  assert.equal(cnpjValido('11.111.111/1111-11'), false);
  assert.equal(cnpjValido('00.000.000/0000-00'), false); // fecha o módulo 11, mas é sequência repetida
  assert.equal(cnpjValido('11.222.333/0001'), false);
});

test('cadastro com CNPJ inválido é recusado com mensagem clara', async () => {
  const base = { nomeEmpresa: 'Padaria', nome: 'Ana', email: 'ana@a.com', senha: '123456', aceitePrivacidade: true };
  const erros = async (cnpj) => (await validate(plainToInstance(CadastroDto, { ...base, cnpj }))).filter((e) => e.property === 'cnpj');
  assert.equal((await erros('11.222.333/0001-81')).length, 0);
  const [erro] = await erros('11.222.333/0001-80');
  assert.equal(erro.constraints.cnpj, 'CNPJ inválido. Confira os números.');
  assert.equal((await erros('11.111.111/1111-11')).length, 1);
});
