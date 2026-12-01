import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule, type ThrottlerModuleOptions } from '@nestjs/throttler';
import { PeriodosModule } from '../periodos/periodos.module';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';

// Limite de tentativas de login: 10 por minuto por IP. Só vale onde há @UseGuards(ThrottlerGuard) (o POST /auth/login).
export const LIMITE_LOGIN: ThrottlerModuleOptions = {
  throttlers: [{ ttl: 60_000, limit: 10 }],
  errorMessage: 'Muitas tentativas. Aguarde um minuto e tente de novo.',
  // Na Vercel o IP do cliente vem no x-forwarded-for (a própria Vercel preenche, o cliente não consegue forjar).
  getTracker: (req) => String(req.headers['x-forwarded-for'] ?? req.ip).split(',')[0].trim(),
};

@Module({
  imports: [
    JwtModule.register({ secret: process.env.JWT_SECRET, signOptions: { expiresIn: '7d' } }),
    // shortcut: contagem na memória de cada instância da função; com muitas instâncias o limite real fica maior. Se virar problema, guardar no banco ou num Redis.
    ThrottlerModule.forRoot(LIMITE_LOGIN),
    PeriodosModule,
  ],
  controllers: [AuthController],
  // APP_GUARD aplica o AuthGuard em todas as rotas da aplicação.
  providers: [AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AuthModule {}
