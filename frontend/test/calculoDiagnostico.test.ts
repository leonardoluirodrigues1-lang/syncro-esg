// Testes do cálculo do Diagnóstico Rápido. Rodar: npm test (Node 24 lê TypeScript direto).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularDiagnostico, DADOS_VAZIOS, EXEMPLO_PADARIA } from '../src/diagnostico/calculoDiagnostico.ts';

const TUDO_SIM = {
  ...DADOS_VAZIOS,
  energiaKwhMes: 1000,
  temColetaSeletiva: true,
  usaEnergiaRenovavel: true,
  medeConsumoMensal: true,
  temTreinamentoEquipe: true,
  temAcaoComunidade: true,
  temBeneficiosBemEstar: true,
  temPoliticaEtica: true,
  temResponsavelEsg: true,
  publicaRelatorioAnual: true,
};

test('tudo "não": notas zero e no máximo 5 recomendações, a partir do Ambiental', () => {
  const r = calcularDiagnostico({ ...DADOS_VAZIOS, energiaKwhMes: 1000 });
  assert.deepEqual(r.scores, { ambiental: 0, social: 0, governanca: 0, geral: 0 });
  assert.equal(r.recomendacoes.length, 5);
  assert.equal(r.recomendacoes[0].pilar, 'E');
  assert.ok(r.recomendacoes.some((x) => x.titulo === 'Reduzir consumo de energia em 10%'));
});

test('tudo "sim" com plano de 10%: notas 100 e nenhuma recomendação', () => {
  const r = calcularDiagnostico({ ...TUDO_SIM, reducaoEnergiaPercent: 10 });
  assert.deepEqual(r.scores, { ambiental: 100, social: 100, governanca: 100, geral: 100 });
  assert.deepEqual(r.recomendacoes, []);
});

test('tudo "sim" sem plano: Ambiental 75 e só a recomendação de energia', () => {
  const r = calcularDiagnostico(TUDO_SIM);
  assert.equal(r.scores.ambiental, 75);
  assert.equal(r.scores.geral, 92); // (75 + 100 + 100) / 3 = 91,67
  assert.equal(r.recomendacoes.length, 1);
  assert.deepEqual(r.recomendacoes[0].metaSugerida, {
    indicadorId: 1,
    titulo: 'Reduzir consumo de energia em 10%',
    valorBase: 1000,
    valorAlvo: 900,
    unidade: 'kWh/mês',
    prazoDias: 90,
  });
});

test('simulador 0%: nada evitado nem economizado', () => {
  const r = calcularDiagnostico(EXEMPLO_PADARIA);
  assert.equal(r.energiaReduzidaKwh, 0);
  assert.equal(r.co2EvitadoKgAno, 0);
  assert.equal(r.economiaReaisAno, 0);
  assert.ok(Math.abs(r.co2KgMes - 83.16) < 1e-9); // 1.800 kWh x 0,0462
  assert.ok(Math.abs(r.co2KgAno - 997.92) < 1e-9);
  assert.equal(r.energiaPorFuncionario, 225);
});

test('simulador 20%: energia, CO2 e R$ reduzidos e +25 no Ambiental', () => {
  const antes = calcularDiagnostico(EXEMPLO_PADARIA);
  const r = calcularDiagnostico({ ...EXEMPLO_PADARIA, reducaoEnergiaPercent: 20 });
  assert.equal(r.energiaReduzidaKwh, 360);
  assert.ok(Math.abs(r.co2EvitadoKgAno - 199.584) < 1e-9); // 360 x 0,0462 x 12
  assert.ok(Math.abs(r.economiaReaisAno - 3456) < 1e-9); // 360 x 0,80 x 12
  assert.equal(r.scores.ambiental, antes.scores.ambiental + 25);
  assert.ok(!r.recomendacoes.some((x) => x.titulo === 'Reduzir consumo de energia em 10%'));
});

test('energia 0: sem CO2, sem recomendação de redução e sem meta de energia', () => {
  const r = calcularDiagnostico({ ...DADOS_VAZIOS, reducaoEnergiaPercent: 20 });
  assert.equal(r.co2KgAno, 0);
  assert.equal(r.economiaReaisAno, 0);
  assert.ok(!r.recomendacoes.some((x) => x.titulo === 'Reduzir consumo de energia em 10%'));
  for (const x of r.recomendacoes) assert.notEqual(x.metaSugerida?.indicadorId, 1);
});

test('exemplo da padaria: recomendações do pilar mais fraco primeiro', () => {
  const r = calcularDiagnostico(EXEMPLO_PADARIA);
  // Ambiental 25, Social 33 (só bem-estar), Governança 66 (responsável + relatório)
  assert.deepEqual(r.scores, { ambiental: 25, social: 33, governanca: 66, geral: 41 });
  assert.deepEqual(
    r.recomendacoes.map((x) => x.pilar),
    ['E', 'E', 'E', 'S', 'S'],
  );
});
