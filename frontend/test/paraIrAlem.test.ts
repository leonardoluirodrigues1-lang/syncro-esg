// Testes do "Para ir além" do Diagnóstico Rápido. Rodar: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DADOS_VAZIOS, EXEMPLO_PADARIA, paraIrAlem } from '../src/diagnostico/calculoDiagnostico.ts';

// Valores do 4º tri da demo (Padaria Estrela): 45% reciclado, 8 h de treinamento, 2 ações, 2 políticas.
const DEMO = { 'RES-02': 45, 'SOC-01': 8, 'SOC-04': 2, 'GOV-01': 2 };
const semMeta = () => false;

test('demo: os 3 primeiros, com um passo acima do atual', () => {
  const cards = paraIrAlem(EXEMPLO_PADARIA, DEMO, semMeta);
  assert.deepEqual(
    cards.map((c) => [c.metaSugerida.valorBase, c.metaSugerida.valorAlvo, c.metaSugerida.unidade]),
    [
      [45, 55, '%'],
      [8, 10, 'h'],
      [2, 3, 'un'],
    ],
  );
  assert.equal(cards[2].texto, 'Você já fez 2 ações no bairro no trimestre.');
});

test('sem dado no trimestre (conta nova): nenhum card', () => {
  assert.deepEqual(paraIrAlem(EXEMPLO_PADARIA, {}, semMeta), []);
});

test('resposta Não: o card não aparece, mesmo com dado', () => {
  assert.deepEqual(paraIrAlem(DADOS_VAZIOS, DEMO, semMeta), []);
});

test('indicador com meta vai para o fim; 100% reciclado não tem passo acima', () => {
  const comMetaDeReciclagem = (id: number) => id === 4; // RES-02
  const titulos = paraIrAlem(EXEMPLO_PADARIA, DEMO, comMetaDeReciclagem).map((c) => c.titulo);
  assert.deepEqual(titulos, ['Treinar mais a equipe', 'Mais uma ação no bairro', 'Mais uma política interna']);
  const cheio = paraIrAlem(EXEMPLO_PADARIA, { ...DEMO, 'RES-02': 100 }, semMeta).map((c) => c.titulo);
  assert.ok(!cheio.includes('Reciclar mais'));
});
