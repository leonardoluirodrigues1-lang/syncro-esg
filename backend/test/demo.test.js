// Testes da conta demo e da média mensal do relatório. Rodam sobre o build (dist) com um banco falso:
// nenhum teste abre conexão, então o DATABASE_URL do .env (produção) nunca é usado.
// Uso: npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
const { EmpresaService } = require('../dist/empresa/empresa.service');
const { AcoesService } = require('../dist/acoes/acoes.service');
const { MetasService } = require('../dist/metas/metas.service');
const { mesesDecorridos } = require('../dist/painel/relatorio.service');

const DEMO = { usuarioId: 'u-demo', empresaId: 'e-demo' };
const OUTRO = { usuarioId: 'u-outro', empresaId: 'e-outro' };

// Responde às consultas que os serviços fazem e guarda os comandos que gravariam no banco.
function bancoFalso({ maior = 100 } = {}) {
  const gravacoes = [];
  return {
    gravacoes,
    async consultar(sql, parametros) {
      if (sql.includes('SELECT email FROM usuario')) {
        return [{ email: parametros[0] === DEMO.usuarioId ? 'demo@syncro.com' : 'outro@empresa.com' }];
      }
      if (sql.includes('MAX(valor)')) return [{ maior }];
      if (sql.includes('FROM meta_esg')) return [{ indicador_id: 1 }];
      return [{}];
    },
    async executar(sql) {
      gravacoes.push(sql);
      return 1;
    },
  };
}

const indicadores = {
  buscarDigitavel: async () => ({ unidade: 'kWh', direcao: 'reduzir' }),
  validarPercentual() {},
};
const periodos = { trimestreDaData: async () => ({ id: 'p1' }), buscar: async () => ({ id: 'p1' }) };
const lancamento = (valor) => ({ indicadorId: 1, valor, dataReferencia: '2026-01-15' });
const meta = (valorBase, valorAlvo) => ({ indicadorId: 1, valorBase, valorAlvo });

async function falhaCom(promessa, status, trecho) {
  await assert.rejects(promessa, (erro) => {
    assert.equal(erro.getStatus(), status);
    assert.match(erro.message, trecho);
    return true;
  });
}

test('demo: alterar os dados da empresa dá 403 e não grava', async () => {
  const banco = bancoFalso();
  await falhaCom(new EmpresaService(banco).editar(DEMO, { nome: 'X' }), 403, /não permite alterar os dados da empresa/);
  assert.equal(banco.gravacoes.length, 0);
});

test('demo: excluir lançamento e meta dá 403 e não grava', async () => {
  const banco = bancoFalso();
  await falhaCom(new AcoesService(banco, indicadores, periodos).excluir(DEMO, 'a1'), 403, /não permite excluir lançamentos/);
  await falhaCom(new MetasService(banco, indicadores, periodos).excluir(DEMO, 'm1'), 403, /não permite excluir metas/);
  assert.equal(banco.gravacoes.length, 0);
});

test('outra conta: edita a empresa e exclui normalmente', async () => {
  const banco = bancoFalso();
  await new EmpresaService(banco).editar(OUTRO, { nome: 'X' });
  await new AcoesService(banco, indicadores, periodos).excluir(OUTRO, 'a1');
  await new MetasService(banco, indicadores, periodos).excluir(OUTRO, 'm1');
  assert.equal(banco.gravacoes.length, 3);
});

test('demo: lançamento negativo ou acima de 10x o maior valor é recusado', async () => {
  const banco = bancoFalso({ maior: 100 });
  const acoes = new AcoesService(banco, indicadores, periodos);
  await falhaCom(acoes.criar(DEMO, lancamento(-1)), 400, /não podem ser negativos/);
  await falhaCom(acoes.criar(DEMO, lancamento(1001)), 400, /até 1\.000 \(10 vezes/);
  await falhaCom(acoes.atualizar(DEMO, 'a1', lancamento(1001)), 400, /10 vezes/);
  assert.equal(banco.gravacoes.length, 0);
  await acoes.criar(DEMO, lancamento(1000)); // no limite, passa
  await acoes.atualizar(DEMO, 'a1', lancamento(50));
  assert.equal(banco.gravacoes.length, 2);
});

test('demo: meta com base ou alvo negativo ou acima de 10x é recusada', async () => {
  const banco = bancoFalso({ maior: 100 });
  const metas = new MetasService(banco, indicadores, periodos);
  await falhaCom(metas.criar(DEMO, meta(-5, -10)), 400, /não podem ser negativos/);
  await falhaCom(metas.criar(DEMO, meta(5000, 900)), 400, /10 vezes/);
  await falhaCom(metas.editar(DEMO, 'm1', meta(5000, 900)), 400, /10 vezes/);
  assert.equal(banco.gravacoes.length, 0);
  await metas.editar(DEMO, 'm1', meta(900, 800));
  assert.equal(banco.gravacoes.length, 1);
});

test('demo sem lançamento anterior do indicador: só a regra do negativo vale', async () => {
  const banco = bancoFalso({ maior: null });
  await new AcoesService(banco, indicadores, periodos).criar(DEMO, lancamento(99999));
  assert.equal(banco.gravacoes.length, 1);
});

test('outra conta: sem limite de 10x', async () => {
  const banco = bancoFalso({ maior: 100 });
  await new AcoesService(banco, indicadores, periodos).criar(OUTRO, lancamento(99999));
  assert.equal(banco.gravacoes.length, 1);
});

test('relatório: meses decorridos do trimestre', () => {
  const q4 = { data_inicio: '2026-10-01', data_fim: '2026-12-31' };
  assert.equal(mesesDecorridos(q4, '2026-11-30'), 2);
  assert.equal(mesesDecorridos(q4, '2026-12-09'), 3);
  assert.equal(mesesDecorridos(q4, '2026-10-01'), 1);
  assert.equal(mesesDecorridos({ data_inicio: '2026-07-01', data_fim: '2026-09-30' }, '2026-11-30'), 3);
});

test('painel: na virada do trimestre, relê lista e histórico se o trimestre foi criado agora', async () => {
  const { PainelService } = require('../dist/painel/painel.service');
  const novo = { id: 'p-novo' };
  let leituras = 0;
  const periodosFalsos = {
    buscar: async () => novo,
    listar: async () => (++leituras === 1 ? [{ id: 'p-velho' }] : [novo, { id: 'p-velho' }]),
  };
  const vazio = { listar: async () => [] };
  const painel = new PainelService(bancoFalso(), periodosFalsos, vazio, vazio);
  painel.scoresPorPeriodo = async () => (leituras < 2 ? [] : [{ periodo_id: 'p-novo', geral: 0 }]);
  painel.emissoesDoPeriodo = async () => ({});
  const dados = await painel.montar('e1');
  assert.equal(dados.periodos.length, 2);
  assert.equal(dados.scores.periodo_id, 'p-novo');
});
