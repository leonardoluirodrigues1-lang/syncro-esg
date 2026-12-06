// Testes das contas de energia do Painel. Rodar: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diferencaDeEnergia, kwhPorMes } from '../src/painel/energia.ts';
import type { Acao } from '../src/tipos.ts';

// Só os campos que as contas usam.
const lancamento = (codigo: string, valor: number, data: string) => ({ codigo, valor, data_referencia: data }) as Acao;

test('kwhPorMes: média por mês só da energia; dois lançamentos no mesmo mês somam', () => {
  const acoes = [
    lancamento('ENE-01', 4000, '2026-10-01'),
    lancamento('ENE-01', 300, '2026-10-20'), // segundo medidor no mesmo mês
    lancamento('ENE-01', 3700, '2026-11-01'),
    lancamento('AGU-01', 35, '2026-11-01'), // outro indicador fica de fora
  ];
  assert.equal(kwhPorMes(acoes), 4000); // (4000 + 300 + 3700) / 2 meses
});

test('kwhPorMes: sem conta de luz lançada devolve null', () => {
  assert.equal(kwhPorMes([]), null);
  assert.equal(kwhPorMes([lancamento('AGU-01', 35, '2026-11-01')]), null);
});

test('diferencaDeEnergia: kWh arredondado e reais pela tarifa', () => {
  assert.deepEqual(diferencaDeEnergia(4067.2, 4350, 0.8), { kwh: -283, reais: -283 * 0.8 }); // gastou menos
  assert.deepEqual(diferencaDeEnergia(4500, 4350, 0.8), { kwh: 150, reais: 120 }); // gastou mais
});
