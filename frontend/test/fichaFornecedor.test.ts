// Testes da Ficha ESG do fornecedor. Rodar: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fichaEmTexto, montarFicha, NAO_INFORMADO } from '../src/relatorio/fichaFornecedor.ts';
import type { Acao } from '../src/tipos.ts';

const lancamento = (codigo: string, valor: number, data: string, descricao: string | null = null) =>
  ({ codigo, valor, data_referencia: data, descricao }) as Acao;

const EMPRESA = { nome: 'Padaria Estrela', cnpj: '12345678000190', setor: 'Alimentação', porte: 'micro' };
const SEM_EMISSOES = { kwh: 0, tco2e: 0, fatores: [] };

// Resposta de uma pergunta, procurada pelo texto da pergunta.
function resposta(grupos: ReturnType<typeof montarFicha>, pergunta: string) {
  return grupos.flatMap((g) => g.perguntas).find((p) => p.pergunta === pergunta)?.resposta;
}

test('sem lançamentos: todas as perguntas de indicador dizem "Não informado no Syncro"', () => {
  const grupos = montarFicha({ empresa: { ...EMPRESA, setor: null, porte: null }, acoes: [], emissoes: SEM_EMISSOES });
  const indicadores = grupos.filter((g) => g.titulo !== 'Empresa').flatMap((g) => g.perguntas);
  assert.ok(indicadores.every((p) => p.resposta === NAO_INFORMADO));
  assert.equal(resposta(grupos, 'Setor'), NAO_INFORMADO);
  assert.equal(resposta(grupos, 'CNPJ'), '12.345.678/0001-90');
});

test('com lançamentos: média dos mensais, soma dos pontuais e descrições', () => {
  const acoes = [
    lancamento('ENE-01', 4000, '2026-10-01'),
    lancamento('ENE-01', 4200, '2026-11-01'),
    lancamento('SOC-01', 8, '2026-10-12'),
    lancamento('SOC-04', 2, '2026-10-12', 'Doação de pães'),
    lancamento('RES-02', 45, '2026-10-01'),
  ];
  const emissoes = { kwh: 8200, tco2e: 0.3788, fatores: [{ ano: 2026, mes: 9, valor: 0.0462, fonte: 'MCTI' }] };
  const grupos = montarFicha({ empresa: EMPRESA, acoes, emissoes });
  assert.equal(
    resposta(grupos, 'A empresa mede o consumo de energia?'),
    'Sim: 2 contas de luz lançadas no trimestre, média de 4.100 kWh por mês.',
  );
  assert.match(resposta(grupos, 'Calcula emissões de gases de efeito estufa?') ?? '', /0,379 toneladas.*0,0462 tCO₂\/MWh \(set\/2026\)/);
  assert.equal(resposta(grupos, 'Horas de treinamento por funcionário'), '8 horas no trimestre.');
  assert.equal(resposta(grupos, 'Ações na comunidade registradas'), '2 ações no trimestre (Doação de pães).');
  // Só o % reciclado foi lançado: a outra parte diz que falta.
  assert.equal(
    resposta(grupos, 'Resíduos e % reciclado'),
    'quantidade gerada: não informada no Syncro; 45% destinados à reciclagem',
  );
  assert.equal(resposta(grupos, 'Consumo de água'), NAO_INFORMADO);
  assert.equal(resposta(grupos, 'Porte'), 'Microempresa');
});

test('fichaEmTexto: título, grupos em maiúsculas e "pergunta: resposta" por linha', () => {
  const texto = fichaEmTexto('Ficha', [{ titulo: 'Social', perguntas: [{ pergunta: 'A?', resposta: 'Sim' }] }]);
  assert.equal(texto, 'Ficha\n\nSOCIAL\nA?: Sim');
});

test('código de conduta: só "Sim" quando um lançamento o nomeia; políticas viram número e descrições', () => {
  const politica = lancamento('GOV-01', 2, '2026-10-12', 'Política publicada no mural');
  const semCodigo = montarFicha({ empresa: EMPRESA, acoes: [politica], emissoes: SEM_EMISSOES });
  assert.equal(resposta(semCodigo, 'Possui código de conduta ou de ética?'), NAO_INFORMADO);
  assert.equal(resposta(semCodigo, 'Políticas internas publicadas no trimestre'), '2 (Política publicada no mural)');

  const codigo = lancamento('GOV-01', 1, '2026-11-03', 'Código de Ética entregue à equipe');
  const comCodigo = montarFicha({ empresa: EMPRESA, acoes: [politica, codigo], emissoes: SEM_EMISSOES });
  assert.equal(
    resposta(comCodigo, 'Possui código de conduta ou de ética?'),
    'Sim: "Código de Ética entregue à equipe" (registrado em 03/11/2026).',
  );
});
