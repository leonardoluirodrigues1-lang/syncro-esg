import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { BancoService } from '../banco/banco.service';
import { PAPEIS, SENHA_PROVISORIA, type Papel } from './papeis.decorator';
import { ROTA_PUBLICA } from './publico.decorator';
import type { UsuarioToken } from './usuario-logado.decorator';

// Guard global: toda rota exige token, exceto as marcadas com @Publico().
// O papel é lido do banco a cada requisição (não do token): trocar o papel ou remover o usuário vale na hora.
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private jwt: JwtService,
    private reflector: Reflector,
    private banco: BancoService,
  ) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const ler = <T>(chave: string) =>
      this.reflector.getAllAndOverride<T>(chave, [contexto.getHandler(), contexto.getClass()]);
    if (ler<boolean>(ROTA_PUBLICA)) return true;

    const requisicao = contexto.switchToHttp().getRequest();
    const [tipo, token] = (requisicao.headers.authorization ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) {
      throw new UnauthorizedException('Faça login para continuar.');
    }

    let dados: UsuarioToken;
    try {
      dados = this.jwt.verify(token);
    } catch {
      throw new UnauthorizedException('Sessão expirada. Faça login novamente.');
    }

    // empresa_id junto com o id: o token só vale para a empresa em que o usuário está.
    const [usuario] = await this.banco.consultar<{ papel: Papel; trocar_senha: boolean }>(
      'SELECT papel, trocar_senha FROM usuario WHERE id = ? AND empresa_id = ?',
      [dados.usuarioId, dados.empresaId],
    );
    if (!usuario) throw new UnauthorizedException('Usuário não encontrado. Faça login novamente.');
    if (usuario.trocar_senha && !ler<boolean>(SENHA_PROVISORIA)) {
      throw new ForbiddenException('Troque a senha provisória para continuar.');
    }
    const papeis = ler<Papel[]>(PAPEIS);
    if (papeis && !papeis.includes(usuario.papel)) {
      throw new ForbiddenException('O seu papel na empresa não permite esta ação.');
    }

    requisicao.usuario = { usuarioId: dados.usuarioId, empresaId: dados.empresaId, papel: usuario.papel };
    return true;
  }
}
