// Limite de tentativas no POST /auth/login: 11ª tentativa no mesmo minuto e mesmo IP recebe 429.
// Sobe só o AuthController com o módulo do throttler real e um AuthService falso (sem banco).
const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
const { Module } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const { ThrottlerModule } = require('@nestjs/throttler');
const { AuthController } = require('../dist/auth/auth.controller');
const { AuthService } = require('../dist/auth/auth.service');
const { LIMITE_LOGIN } = require('../dist/auth/auth.module');
const { AppController } = require('../dist/app.controller');
const { BancoService } = require('../dist/banco/banco.service');

test('login: 10 tentativas por minuto por IP; a 11ª dá 429 com a mensagem; /health não tem limite', async () => {
  class Teste {}
  Module({
    imports: [ThrottlerModule.forRoot(LIMITE_LOGIN)],
    controllers: [AuthController, AppController],
    providers: [
      { provide: AuthService, useValue: { entrar: async () => ({ token: 't' }) } },
      { provide: BancoService, useValue: { consultar: async () => [] } },
    ],
  })(Teste);
  const app = await NestFactory.create(Teste, { logger: false });
  await app.listen(0);
  const url = await app.getUrl();
  try {
    const login = (ip) =>
      fetch(`${url}/auth/login`, { method: 'POST', headers: { 'x-forwarded-for': ip } }).then(async (r) => [r.status, await r.json()]);
    for (let i = 0; i < 10; i++) assert.equal((await login('1.1.1.1'))[0], 200);
    const [status, corpo] = await login('1.1.1.1');
    assert.equal(status, 429);
    assert.equal(corpo.message, 'Muitas tentativas. Aguarde um minuto e tente de novo.');
    assert.equal((await login('2.2.2.2'))[0], 200); // outro IP não é afetado
    for (let i = 0; i < 12; i++) assert.equal((await fetch(`${url}/health`)).status, 200);
  } finally {
    await app.close();
  }
});
