// Papéis (RF013 + RNF004-E): um teste por papel com uma rota permitida e uma proibida, mais o isolamento
// entre empresas. Roda o AuthGuard de verdade sobre os controllers reais, com banco falso (sem conexão).
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
const { Reflector } = require('@nestjs/core');
const { AuthGuard } = require('../dist/auth/auth.guard');
const { AuthController } = require('../dist/auth/auth.controller');
const { AcoesController } = require('../dist/acoes/acoes.controller');
const { EmpresaController } = require('../dist/empresa/empresa.controller');
const { MetasController } = require('../dist/metas/metas.controller');
const { PainelController } = require('../dist/painel/painel.controller');
const { UsuariosController } = require('../dist/usuarios/usuarios.controller');
const { UsuariosService } = require('../dist/usuarios/usuarios.service');

// Usuário u1 da empresa e1. O banco só acha o usuário se o par (id, empresa) bater, como no SQL real.
function guard(papel, { trocarSenha = false, empresaDoToken = 'e1' } = {}) {
  const jwt = { verify: () => ({ usuarioId: 'u1', empresaId: empresaDoToken }) };
  const banco = {
    async consultar(_sql, [id, empresaId]) {
      return id === 'u1' && empresaId === 'e1' ? [{ papel, trocar_senha: trocarSenha }] : [];
    },
  };
  return new AuthGuard(jwt, new Reflector(), banco);
}

// Roda o guard na rota Controller.metodo; devolve true ou o status HTTP do erro.
async function acessar(guardDoUsuario, Controller, metodo) {
  const requisicao = { headers: { authorization: 'Bearer token' } };
  const contexto = {
    getHandler: () => Controller.prototype[metodo],
    getClass: () => Controller,
    switchToHttp: () => ({ getRequest: () => requisicao }),
  };
  try {
    return await guardDoUsuario.canActivate(contexto);
  } catch (erro) {
    return erro.getStatus();
  }
}

const status = (codigo) => (erro) => erro.getStatus() === codigo;

test('visualizador: vê o painel, mas não cria lançamento (403)', async () => {
  assert.equal(await acessar(guard('visualizador'), PainelController, 'painel'), true);
  assert.equal(await acessar(guard('visualizador'), AcoesController, 'criar'), 403);
  assert.equal(await acessar(guard('visualizador'), MetasController, 'excluir'), 403);
  assert.equal(await acessar(guard('visualizador'), EmpresaController, 'editar'), 403);
  assert.equal(await acessar(guard('visualizador'), UsuariosController, 'listar'), 403);
});

test('responsavel_esg: cria meta, mas não altera a empresa nem gerencia usuários (403)', async () => {
  assert.equal(await acessar(guard('responsavel_esg'), MetasController, 'criar'), true);
  assert.equal(await acessar(guard('responsavel_esg'), UsuariosController, 'listar'), true);
  assert.equal(await acessar(guard('responsavel_esg'), EmpresaController, 'editar'), 403);
  assert.equal(await acessar(guard('responsavel_esg'), UsuariosController, 'criar'), 403);
});

test('gestor: adiciona usuário, mas não remove a si mesmo (400)', async () => {
  assert.equal(await acessar(guard('gestor'), UsuariosController, 'criar'), true);
  assert.equal(await acessar(guard('gestor'), EmpresaController, 'editar'), true);
  const banco = { consultar: async () => [{ email: 'gestor@empresa.com' }], executar: async () => assert.fail('gravou') };
  await assert.rejects(new UsuariosService(banco).remover({ usuarioId: 'u1', empresaId: 'e1' }, 'u1'), status(400));
});

test('senha provisória: só perfil e troca de senha liberados até trocar', async () => {
  const provisoria = guard('gestor', { trocarSenha: true });
  assert.equal(await acessar(provisoria, AuthController, 'perfil'), true);
  assert.equal(await acessar(provisoria, AuthController, 'trocarSenha'), true);
  assert.equal(await acessar(provisoria, PainelController, 'painel'), 403);
});

test('isolamento: token com empresa que não é a do usuário é recusado (401)', async () => {
  assert.equal(await acessar(guard('gestor', { empresaDoToken: 'e2' }), PainelController, 'painel'), 401);
});

// Banco falso com usuários de duas empresas; os comandos filtram por id E empresa_id, como no SQL real.
function bancoUsuarios(emailDoLogado = 'g1@a.com') {
  const usuarios = [
    { id: 'u1', empresa_id: 'e1', papel: 'gestor' },
    { id: 'u2', empresa_id: 'e1', papel: 'visualizador' },
    { id: 'u9', empresa_id: 'e2', papel: 'gestor' },
  ];
  const gravacoes = [];
  return {
    gravacoes,
    async consultar(sql, p) {
      if (sql.includes('SELECT email FROM usuario')) return [{ email: emailDoLogado }];
      if (sql.includes('SELECT 1 FROM usuario')) return []; // e-mail livre
      if (sql.includes('COUNT(*)')) {
        return [{ gestores: usuarios.filter((u) => u.empresa_id === p[0] && u.papel === 'gestor').length }];
      }
      return usuarios.filter((u) => u.id === p[0] && u.empresa_id === p[1]);
    },
    async executar(sql, p) {
      gravacoes.push([sql, p]);
      return 1;
    },
  };
}
const GESTOR = { usuarioId: 'u1', empresaId: 'e1' };

test('isolamento: gestor da empresa 1 não troca papel nem remove usuário da empresa 2 (404)', async () => {
  const banco = bancoUsuarios();
  const servico = new UsuariosService(banco);
  await assert.rejects(servico.trocarPapel(GESTOR, 'u9', 'visualizador'), status(404));
  await assert.rejects(servico.remover(GESTOR, 'u9'), status(404));
  assert.equal(banco.gravacoes.length, 0);
  await servico.trocarPapel(GESTOR, 'u2', 'responsavel_esg'); // da própria empresa: passa
  assert.deepEqual(banco.gravacoes[0][1], ['responsavel_esg', 'u2', 'e1']);
});

test('o último gestor não perde o papel', async () => {
  const banco = bancoUsuarios();
  await assert.rejects(new UsuariosService(banco).trocarPapel(GESTOR, 'u1', 'visualizador'), /pelo menos um gestor/);
  assert.equal(banco.gravacoes.length, 0);
});

test('novo usuário: senha provisória aleatória, gravada só como hash, com troca obrigatória', async () => {
  const banco = bancoUsuarios();
  const { usuario, senhaProvisoria } = await new UsuariosService(banco).criar(GESTOR, {
    nome: ' Ana ',
    email: 'Ana@A.com',
    papel: 'visualizador',
  });
  assert.equal(usuario.email, 'ana@a.com');
  assert.match(senhaProvisoria, /^[\w-]{12}$/);
  const [sql, parametros] = banco.gravacoes[0];
  assert.match(sql, /trocar_senha/);
  assert.ok(!parametros.includes(senhaProvisoria));
});

test('demo: não adiciona usuário (403)', async () => {
  const banco = bancoUsuarios('demo@syncro.com');
  await assert.rejects(
    new UsuariosService(banco).criar(GESTOR, { nome: 'X', email: 'x@x.com', papel: 'gestor' }),
    status(403),
  );
  assert.equal(banco.gravacoes.length, 0);
});
