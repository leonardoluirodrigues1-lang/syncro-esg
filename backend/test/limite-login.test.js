// Limite de tentativas no POST /auth/login: só as falhas contam (10 por minuto por IP + e-mail).
// Sobe o AuthController real com um AuthService falso (sem banco).
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
const { Module, UnauthorizedException } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const { AuthController } = require('../dist/auth/auth.controller');
const { AuthService } = require('../dist/auth/auth.service');
const { LimiteLogin } = require('../dist/auth/limite-login');

test('login: acertos não contam; a 11ª tentativa depois de 10 falhas dá 429 com a mensagem', async () => {
  class Teste {}
  Module({
    controllers: [AuthController],
    providers: [
      LimiteLogin,
      {
        provide: AuthService,
        useValue: {
          entrar: async ({ senha }) => {
            if (senha !== 'certa') throw new UnauthorizedException('E-mail ou senha incorretos.');
            return { token: 't' };
          },
        },
      },
    ],
  })(Teste);
  const app = await NestFactory.create(Teste, { logger: false });
  await app.listen(0);
  const url = await app.getUrl();
  try {
    const login = (ip, email, senha) =>
      fetch(`${url}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
        body: JSON.stringify({ email, senha }),
      }).then(async (r) => [r.status, await r.json()]);

    // A turma da feira: muitos logins certos no mesmo IP e e-mail passam.
    for (let i = 0; i < 15; i++) assert.equal((await login('1.1.1.1', 'demo@syncro.com', 'certa'))[0], 200);

    for (let i = 0; i < 10; i++) assert.equal((await login('1.1.1.1', 'ana@a.com', 'errada'))[0], 401);
    const [status, corpo] = await login('1.1.1.1', 'ana@a.com', 'errada');
    assert.equal(status, 429);
    assert.equal(corpo.message, 'Muitas tentativas. Aguarde um minuto e tente de novo.');
    assert.equal((await login('1.1.1.1', 'ANA@a.com ', 'certa'))[0], 429); // bloqueado também com a senha certa
    assert.equal((await login('1.1.1.1', 'demo@syncro.com', 'certa'))[0], 200); // outro e-mail, mesmo IP
    assert.equal((await login('2.2.2.2', 'ana@a.com', 'certa'))[0], 200); // mesmo e-mail, outro IP
  } finally {
    await app.close();
  }
});

test('limite: depois de um minuto as falhas antigas deixam de contar', () => {
  const limite = new LimiteLogin();
  for (let i = 0; i < 10; i++) limite.registrarFalha('ip|a', 1000);
  assert.throws(() => limite.verificar('ip|a', 1000 + 59_999), (e) => e.getStatus() === 429);
  limite.verificar('ip|a', 1000 + 60_000); // passou a janela: libera
});
