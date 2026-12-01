import { Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { Papeis } from '../auth/papeis.decorator';
import { Publico } from '../auth/publico.decorator';
import { UsuarioLogado, type UsuarioToken } from '../auth/usuario-logado.decorator';
import { validarId } from '../comum/validar-id.pipe';
import { PainelService } from './painel.service';
import { RelatorioService } from './relatorio.service';

@Controller()
export class PainelController {
  constructor(
    private painelService: PainelService,
    private relatorioService: RelatorioService,
  ) {}

  @Get('painel')
  painel(@UsuarioLogado() usuario: UsuarioToken, @Query('periodoId', validarId(true)) periodoId?: string) {
    return this.painelService.montar(usuario.empresaId, periodoId);
  }

  @Get('relatorio')
  relatorio(@UsuarioLogado() usuario: UsuarioToken, @Query('periodoId', validarId(true)) periodoId?: string) {
    return this.relatorioService.montar(usuario.empresaId, periodoId);
  }

  // Link público do relatório (RF012). Gerar e desativar: quem edita ações e metas (a demo também pode).
  @Papeis('gestor', 'responsavel_esg')
  @Post('relatorio/link')
  gerarLink(@UsuarioLogado() usuario: UsuarioToken, @Query('periodoId', validarId(true)) periodoId?: string) {
    return this.relatorioService.gerarLink(usuario.empresaId, periodoId);
  }

  @Papeis('gestor', 'responsavel_esg')
  @Delete('relatorio/link')
  desativarLink(@UsuarioLogado() usuario: UsuarioToken, @Query('periodoId', validarId(true)) periodoId?: string) {
    return this.relatorioService.desativarLink(usuario.empresaId, periodoId);
  }

  // Quem tem o link vê o relatório daquele trimestre, só leitura, sem login.
  @Publico()
  @Get('publico/relatorio/:token')
  relatorioPublico(@Param('token') token: string) {
    return this.relatorioService.publico(token);
  }
}
