// Link público do relatório (RF012): token aleatório por empresa e trimestre; desativar invalida; banco falso.
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
const { RelatorioService } = require('../dist/painel/relatorio.service');
const { PainelController } = require('../dist/painel/painel.controller');
const { ROTA_PUBLICA } = require('../dist/auth/publico.decorator');
const { PAPEIS } = require('../dist/auth/papeis.decorator');

// relatorio_link em memória, com a chave única (empresa, periodo) do banco real.
function bancoLinks() {
  const links = [];
  const comandos = [];
  return {
    links,
    comandos,
    async consultar(sql, p) {
      if (sql.includes('FROM relatorio_link WHERE token')) {
        return links.filter((l) => l.token === p[0]).map((l) => ({ empresa_id: l.empresa, periodo_id: l.periodo }));
      }
      if (sql.includes('FROM relatorio_link')) return links.filter((l) => l.empresa === p[0] && l.periodo === p[1]);
      return [];
    },
    async executar(sql, p) {
      comandos.push(sql);
      if (sql.startsWith('INSERT INTO relatorio_link') && !links.some((l) => l.empresa === p[1] && l.periodo === p[2])) {
        links.push({ token: p[0], empresa: p[1], periodo: p[2] });
      }
      if (sql.startsWith('DELETE FROM relatorio_link')) links.splice(0, links.length, ...links.filter((l) => !(l.empresa === p[0] && l.periodo === p[1])));
      return 1;
    },
  };
}
const periodos = { buscar: async (_empresa, periodoId) => ({ id: periodoId ?? 'p-atual' }) };

test('gerar: token aleatório de 43 caracteres; gerar de novo devolve o mesmo; desativar invalida', async () => {
  const banco = bancoLinks();
  const servico = new RelatorioService(banco, periodos, {}, {});
  let montado = null;
  servico.montar = async (...args) => ((montado = args), { ok: true });

  const { token } = await servico.gerarLink('e1', 'p1');
  assert.match(token, /^[\w-]{43}$/);
  assert.equal((await servico.gerarLink('e1', 'p1')).token, token);
  assert.notEqual((await servico.gerarLink('e1', 'p2')).token, token); // outro trimestre, outro link

  await servico.publico(token);
  assert.deepEqual(montado, ['e1', 'p1', true]); // público: não marca "relatório visto"

  await servico.desativarLink('e1', 'p1');
  await assert.rejects(servico.publico(token), (e) => e.getStatus() === 404);
  await assert.rejects(servico.publico('../../etc'), (e) => e.getStatus() === 404);
  const novo = (await servico.gerarLink('e1', 'p1')).token;
  assert.notEqual(novo, token); // gerar depois de desativar cria um token novo
});

test('rotas: relatório público sem login; gerar e desativar só para quem edita', () => {
  const p = PainelController.prototype;
  assert.equal(Reflect.getMetadata(ROTA_PUBLICA, p.relatorioPublico), true);
  assert.deepEqual(Reflect.getMetadata(PAPEIS, p.gerarLink), ['gestor', 'responsavel_esg']);
  assert.deepEqual(Reflect.getMetadata(PAPEIS, p.desativarLink), ['gestor', 'responsavel_esg']);
  assert.equal(Reflect.getMetadata(ROTA_PUBLICA, p.relatorio), undefined);
});
