// Testes do cálculo do Diagnóstico Rápido. Rodar: npm test (Node 24 lê TypeScript direto).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularDiagnostico, DADOS_VAZIOS, EXEMPLO_PADARIA, fraseResumo } from '../src/diagnostico/calculoDiagnostico.ts';

const ENERGIA = 'Gastar menos energia da rede';
// Base dos testes do simulador: 1.800 kWh/mês, 8 pessoas, tarifa padrão de R$ 0,80.
const PADARIA_1800 = { ...DADOS_VAZIOS, energiaKwhMes: 1800, funcionarios: 8 };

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
  assert.ok(r.recomendacoes.some((x) => x.titulo === ENERGIA));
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
  const r = calcularDiagnostico(PADARIA_1800);
  assert.equal(r.energiaReduzidaKwh, 0);
  assert.equal(r.co2EvitadoKgAno, 0);
  assert.equal(r.economiaReaisAno, 0);
  assert.ok(Math.abs(r.co2KgMes - 83.16) < 1e-9); // 1.800 kWh x 0,0462
  assert.ok(Math.abs(r.co2KgAno - 997.92) < 1e-9);
  assert.equal(r.energiaPorFuncionario, 225);
});

test('simulador 20%: energia, CO2 e R$ reduzidos e +25 no Ambiental', () => {
  const antes = calcularDiagnostico(PADARIA_1800);
  const r = calcularDiagnostico({ ...PADARIA_1800, reducaoEnergiaPercent: 20 });
  assert.equal(r.energiaReduzidaKwh, 360);
  assert.ok(Math.abs(r.co2EvitadoKgAno - 199.584) < 1e-9); // 360 x 0,0462 x 12
  assert.ok(Math.abs(r.economiaReaisAno - 3456) < 1e-9); // 360 x 0,80 x 12
  assert.equal(r.scores.ambiental, antes.scores.ambiental + 25);
});

test('energia 0: sem CO2 e sem meta de energia (não há base para reduzir)', () => {
  const r = calcularDiagnostico({ ...DADOS_VAZIOS, reducaoEnergiaPercent: 20 });
  assert.equal(r.co2KgAno, 0);
  assert.equal(r.economiaReaisAno, 0);
  for (const x of r.recomendacoes) assert.notEqual(x.metaSugerida?.indicadorId, 1);
});

test('energia: uma recomendação só, e nenhuma com energia limpa e plano de 10%', () => {
  const r = calcularDiagnostico({ ...DADOS_VAZIOS, energiaKwhMes: 1000 });
  assert.equal(r.recomendacoes.filter((x) => x.metaSugerida?.indicadorId === 1).length, 1);
  const feito = calcularDiagnostico({ ...TUDO_SIM, reducaoEnergiaPercent: 10 });
  assert.ok(!feito.recomendacoes.some((x) => x.titulo === ENERGIA));
});

test('exemplo da padaria (empresa demo): notas e o que falta fazer', () => {
  const r = calcularDiagnostico(EXEMPLO_PADARIA);
  // Ambiental 50 (coleta + medição), Social 34 (só treinamento), Governança 67 (ética + responsável)
  assert.deepEqual(r.scores, { ambiental: 50, social: 34, governanca: 67, geral: 50 });
  assert.deepEqual(
    r.recomendacoes.map((x) => x.titulo),
    [
      'Fazer uma ação no bairro',
      'Cuidar do bem-estar da equipe',
      'Gastar menos energia da rede',
      'Mostrar os resultados uma vez por ano',
    ],
  );
  assert.equal(r.recomendacoes[0].metaSugerida?.indicadorId, 9); // SOC-04: vira meta na demo
  assert.equal(r.recomendacoes[2].metaSugerida?.valorAlvo, 3730); // 4.144 x 0,9, arredondado
});

test('frase-resumo: do zero, empates e pilares empatados no topo', () => {
  const frase = (ambiental: number, social: number, governanca: number) => fraseResumo({ ambiental, social, governanca });
  assert.equal(frase(0, 0, 0), 'Sua empresa está começando do zero — as prioridades abaixo são o primeiro passo.');
  assert.match(frase(100, 100, 100), /todas as práticas/);
  assert.match(frase(33, 33, 33), /mesmo ponto/);
  assert.equal(frase(50, 67, 67), 'Sua empresa vai bem no Social e na Governança, mas precisa de atenção no Ambiental.');
  assert.match(frase(25, 0, 34), /^Sua empresa está começando: o ponto mais forte está na Governança/);
});
