// Testes dos riscos do clima do Diagnóstico Rápido. Rodar: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularDiagnostico, DADOS_VAZIOS, EXEMPLO_PADARIA, riscosDoClima } from '../src/diagnostico/calculoDiagnostico.ts';

test('riscosDoClima: tudo Não = nenhum risco', () => {
  assert.deepEqual(riscosDoClima(DADOS_VAZIOS), []);
});

test('riscosDoClima: uma prevenção para cada Sim, na ordem das perguntas', () => {
  const titulos = riscosDoClima({ ...DADOS_VAZIOS, sofreuEnchente: true, sofreuFaltaAguaEnergia: true }).map((r) => r.titulo);
  assert.deepEqual(titulos, ['Enchente e tempestade', 'Falta de água ou de energia']);
  assert.equal(riscosDoClima(EXEMPLO_PADARIA).length, 2); // a padaria responde Sim, Sim, Não
});

test('o clima não muda as notas E, S e G', () => {
  const tudoSim = { ...DADOS_VAZIOS, sofreuEnchente: true, sofreuCalor: true, sofreuFaltaAguaEnergia: true };
  assert.deepEqual(calcularDiagnostico(tudoSim).scores, calcularDiagnostico(DADOS_VAZIOS).scores);
});
