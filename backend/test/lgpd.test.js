// Cadastro (RNF002-E): sem aceitar a Política de privacidade não há conta; o aceite fica gravado com a data.
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
const { plainToInstance } = require('class-transformer');
const { validate } = require('class-validator');
const { CadastroDto } = require('../dist/auth/dto/cadastro.dto');
const { AuthService } = require('../dist/auth/auth.service');

const CADASTRO = { nomeEmpresa: 'Padaria', cnpj: '11222333000181', nome: 'Ana', email: 'ana@a.com', senha: '123456' };
const erros = async (dados) => (await validate(plainToInstance(CadastroDto, dados))).map((e) => e.property);

test('cadastro sem o aceite (ou com aceite falso) é recusado', async () => {
  assert.deepEqual(await erros(CADASTRO), ['aceitePrivacidade']);
  assert.deepEqual(await erros({ ...CADASTRO, aceitePrivacidade: false }), ['aceitePrivacidade']);
  assert.deepEqual(await erros({ ...CADASTRO, aceitePrivacidade: true }), []);
});

test('cadastro grava a data do aceite e cria o usuário como gestor', async () => {
  const comandos = [];
  const banco = {
    consultar: async (sql) => (sql.includes('SELECT 1') ? [] : [{ empresa_id: 'e1' }]),
    transacao: async (lista) => comandos.push(...lista),
  };
  const jwt = { sign: () => 'token' };
  const periodos = { trimestreDaData: async () => ({}) };
  await new AuthService(banco, jwt, periodos).cadastrar({ ...CADASTRO, aceitePrivacidade: true });
  const [sql] = comandos.find(([sql]) => sql.includes('INSERT INTO usuario'));
  assert.match(sql, /privacidade_aceita_em/);
  assert.match(sql, /'gestor'/);
});
