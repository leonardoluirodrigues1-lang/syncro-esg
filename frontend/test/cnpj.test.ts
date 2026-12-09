// Validação do CNPJ no cadastro (módulo 11). Rodar: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cnpjValido, formatarCnpj } from '../src/formatos.ts';

test('cnpjValido: dígitos verificadores e sequências repetidas', () => {
  assert.equal(cnpjValido('11.222.333/0001-81'), true);
  assert.equal(cnpjValido('11.222.333/0001-80'), false);
  assert.equal(cnpjValido('11.111.111/1111-11'), false);
  assert.equal(cnpjValido('00.000.000/0000-00'), false); // fecha o módulo 11, mas é sequência repetida
  assert.equal(cnpjValido('11.222.333/0001'), false);
});

test('formatarCnpj: máscara 00.000.000/0000-00', () => {
  assert.equal(formatarCnpj('11222333000181'), '11.222.333/0001-81');
});
