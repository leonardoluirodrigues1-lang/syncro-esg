import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { Papeis } from '../auth/papeis.decorator';
import { UsuarioLogado, type UsuarioToken } from '../auth/usuario-logado.decorator';
import { validarId } from '../comum/validar-id.pipe';
import { PeriodosService } from '../periodos/periodos.service';
import { MetaDto, MetaValoresDto } from './dto/meta.dto';
import { MetasService } from './metas.service';

@Controller('metas')
export class MetasController {
  constructor(
    private metasService: MetasService,
    private periodosService: PeriodosService,
  ) {}

  @Get()
  async listar(
    @UsuarioLogado() usuario: UsuarioToken,
    @Query('periodoId', validarId(true)) periodoId?: string,
  ) {
    const periodo = await this.periodosService.buscar(usuario.empresaId, periodoId);
    return this.metasService.listar(usuario.empresaId, periodo.id);
  }

  @Papeis('gestor', 'responsavel_esg')
  @Post()
  criar(@UsuarioLogado() usuario: UsuarioToken, @Body() dados: MetaDto) {
    return this.metasService.criar(usuario, dados);
  }

  @Papeis('gestor', 'responsavel_esg')
  @Put(':id')
  editar(
    @UsuarioLogado() usuario: UsuarioToken,
    @Param('id', validarId()) id: string,
    @Body() dados: MetaValoresDto,
  ) {
    return this.metasService.editar(usuario, id, dados);
  }

  @Papeis('gestor', 'responsavel_esg')
  @Delete(':id')
  excluir(@UsuarioLogado() usuario: UsuarioToken, @Param('id', validarId()) id: string) {
    return this.metasService.excluir(usuario, id);
  }
}
