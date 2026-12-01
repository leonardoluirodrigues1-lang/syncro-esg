import { Body, Controller, Get, HttpCode, Post, Put, Req, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CadastroDto } from './dto/cadastro.dto';
import { LoginDto } from './dto/login.dto';
import { chaveDoLogin, LimiteLogin } from './limite-login';
import { PerfilDto, SenhaDto } from './dto/perfil.dto';
import { LiberadaComSenhaProvisoria } from './papeis.decorator';
import { Publico } from './publico.decorator';
import { UsuarioLogado, type UsuarioToken } from './usuario-logado.decorator';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private limite: LimiteLogin,
  ) {}

  @Publico()
  @Post('cadastro')
  cadastrar(@Body() dados: CadastroDto) {
    return this.authService.cadastrar(dados);
  }

  // Só e-mail ou senha errados contam no limite (10 por minuto por IP + e-mail).
  @Publico()
  @Post('login')
  @HttpCode(200)
  async entrar(@Body() dados: LoginDto, @Req() requisicao: { headers: Record<string, unknown>; ip?: string }) {
    const chave = chaveDoLogin(requisicao, dados.email);
    this.limite.verificar(chave);
    try {
      return await this.authService.entrar(dados);
    } catch (erro) {
      if (erro instanceof UnauthorizedException) this.limite.registrarFalha(chave);
      throw erro;
    }
  }

  @LiberadaComSenhaProvisoria()
  @Get('perfil')
  perfil(@UsuarioLogado() usuario: UsuarioToken) {
    return this.authService.buscarPerfil(usuario.usuarioId);
  }

  // Nome e e-mail do próprio usuário (sempre o do token).
  @Put('perfil')
  editarPerfil(@UsuarioLogado() usuario: UsuarioToken, @Body() dados: PerfilDto) {
    return this.authService.editarPerfil(usuario.usuarioId, dados);
  }

  @LiberadaComSenhaProvisoria()
  @Put('senha')
  trocarSenha(@UsuarioLogado() usuario: UsuarioToken, @Body() dados: SenhaDto) {
    return this.authService.trocarSenha(usuario.usuarioId, dados);
  }
}
