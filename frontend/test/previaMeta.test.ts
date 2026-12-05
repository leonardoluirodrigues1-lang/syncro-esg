import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  alcancaOAlvo,
  alvoComMelhoria,
  erroDoAlvo,
  alvoDoControle,
  controleDoAlvo,
  limiteDoControle,
  progressoDaMeta,
  projecaoFimDoTrimestre,
  ritmoEsperado,
  statusDaMeta,
  valorNoTrimestre,
} from '../src/metas/previaMeta.ts';

test('atalhos: porcentagem sobre a base, no sentido da melhoria e no passo da unidade', () => {
  assert.equal(alvoComMelhoria(4144, 0.1, 'reduzir', 'kWh'), 3730); // 3729,6 arredondado a 1 kWh
  assert.equal(alvoComMelhoria(45, 0.2, 'aumentar', '%'), 54);
  assert.equal(alvoComMelhoria(90, 0.2, 'aumentar', '%'), 100); // percentual para em 100
  assert.equal(alvoComMelhoria(12.4, 0.05, 'reduzir', 'm³'), 11.8);
  assert.equal(alvoComMelhoria(2, 0.05, 'aumentar', 'un'), 2); // 2,1 un vira 2: a tela desabilita esse atalho
});

test('controle deslizante: base à esquerda, 50% de melhoria à direita, nos dois sentidos', () => {
  // Água (diminuir): 35 m³ na esquerda, 17,5 m³ na direita.
  assert.equal(limiteDoControle(35, 'reduzir', 'm³'), 17.5);
  assert.equal(alvoDoControle(35, 0, 'reduzir'), 35); // esquerda = base
  assert.equal(alvoDoControle(35, 17.5, 'reduzir'), 17.5); // direita = -50%
  assert.equal(alvoDoControle(35, 3.5, 'reduzir'), 31.5); // mais para a direita = alvo menor
  // Treinamento (aumentar): 4 h na esquerda, 6 h na direita.
  assert.equal(limiteDoControle(4, 'aumentar', 'h'), 2);
  assert.equal(alvoDoControle(4, 2, 'aumentar'), 6);
  assert.equal(limiteDoControle(80, 'aumentar', '%'), 20); // percentual para em 100
  // Alvo digitado -> posição do controle.
  assert.equal(controleDoAlvo(35, 28, 'reduzir', 17.5), 7);
  assert.equal(controleDoAlvo(35, 40, 'reduzir', 17.5), 0); // piorou: fica na base
  assert.equal(controleDoAlvo(35, 5, 'reduzir', 17.5), 17.5); // passou do limite: fica no fim
});

test('validação do alvo: igual à base ou no sentido de piorar', () => {
  assert.equal(erroDoAlvo(100, 100, 'reduzir'), 'igual');
  assert.equal(erroDoAlvo(100, 110, 'reduzir'), 'piora');
  assert.equal(erroDoAlvo(100, 90, 'reduzir'), '');
  assert.equal(erroDoAlvo(30, 25, 'aumentar'), 'piora');
  assert.equal(erroDoAlvo(30, 40, 'aumentar'), '');
});

// Casos da regra da view vw_meta_status (backend/db/schema.sql), os mesmos que o back usa:
// limites exatos de -0,10 e -0,25, o exemplo do "?" da tela Metas e o seed da demo (progressoPara).
test('status: mesma regra da view vw_meta_status', () => {
  assert.equal(statusDaMeta(0.4, 0.5), 'no_prazo'); // desvio -0,10: ainda no prazo
  assert.equal(statusDaMeta(0.25, 0.5), 'atencao'); // desvio -0,25: ainda atenção
  assert.equal(statusDaMeta(0.24, 0.5), 'em_risco');
  assert.equal(statusDaMeta(0.3, 0.5), 'atencao'); // exemplo do "O que significa o status?"
  const ritmo = 0.76; // seed-demo.mjs em 09/12/2026
  assert.equal(statusDaMeta(ritmo + 0.05, ritmo), 'no_prazo');
  assert.equal(statusDaMeta(ritmo - 0.12, ritmo), 'atencao');
  assert.equal(statusDaMeta(ritmo - 0.4, ritmo), 'em_risco');
});

test('progresso e ritmo: limitados entre 0 e 1, como na view', () => {
  assert.equal(progressoDaMeta(100, 80, 90), 0.5); // reduzir: metade do caminho
  assert.equal(progressoDaMeta(100, 80, 110), 0); // piorou: 0, não negativo
  assert.equal(progressoDaMeta(30, 40, 50), 1); // passou do alvo: 1
  assert.equal(progressoDaMeta(30, 30, 50), 0); // alvo igual à base
  assert.equal(ritmoEsperado('2026-10-01', '2026-12-31', '2026-12-09'), 69 / 91);
  assert.equal(ritmoEsperado('2026-10-01', '2026-12-31', '2026-09-20'), 0);
  assert.equal(ritmoEsperado('2026-10-01', '2026-12-31', '2027-01-05'), 1);
});

test('valor no trimestre: soma ou média dos lançamentos do indicador', () => {
  const acoes = [
    { indicador_id: 1, valor: '4000' },
    { indicador_id: 1, valor: 4200 },
    { indicador_id: 6, valor: 3 },
  ];
  assert.deepEqual(valorNoTrimestre(acoes, 1, 'media'), { atual: 4100, lancamentos: 2 });
  assert.deepEqual(valorNoTrimestre(acoes, 6, 'soma'), { atual: 3, lancamentos: 1 });
  assert.deepEqual(valorNoTrimestre(acoes, 9, 'soma'), { atual: null, lancamentos: 0 });
});

test('projeção linear até o fim do trimestre', () => {
  // Metade do trimestre, caiu de 4.000 para 3.900: no fim, 3.800.
  assert.equal(projecaoFimDoTrimestre(4000, 3900, 0.5, 'kWh'), 3800);
  assert.equal(alcancaOAlvo(3800, 3600, 'reduzir'), false); // ambiciosa
  assert.equal(alcancaOAlvo(3800, 3800, 'reduzir'), true);
  assert.equal(projecaoFimDoTrimestre(40, 60, 0.25, '%'), 100); // percentual para em 100
  assert.equal(projecaoFimDoTrimestre(100, 40, 0.25, 'kg'), 0); // não fica negativa
  assert.equal(projecaoFimDoTrimestre(100, 90, 0, 'kg'), null); // trimestre nem começou
});
