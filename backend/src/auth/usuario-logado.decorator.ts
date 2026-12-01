import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Papel } from './papeis.decorator';

// Dados guardados dentro do token JWT, mais o papel que o AuthGuard lê do banco.
export interface UsuarioToken {
  usuarioId: string;
  empresaId: string;
  papel?: Papel;
}

// Entrega ao controller o usuário que o AuthGuard colocou na requisição.
export const UsuarioLogado = createParamDecorator(
  (_dado: unknown, contexto: ExecutionContext): UsuarioToken =>
    contexto.switchToHttp().getRequest().usuario,
);
