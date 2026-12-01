import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { Papeis } from '../auth/papeis.decorator';
import { UsuarioLogado, type UsuarioToken } from '../auth/usuario-logado.decorator';
import { validarId } from '../comum/validar-id.pipe';
import { NovoUsuarioDto, PapelDto } from './dto/usuario.dto';
import { UsuariosService } from './usuarios.service';

// Ver a lista: gestor e responsável ESG. Adicionar, trocar papel e remover: só gestor.
@Papeis('gestor', 'responsavel_esg')
@Controller('usuarios')
export class UsuariosController {
  constructor(private usuariosService: UsuariosService) {}

  @Get()
  listar(@UsuarioLogado() usuario: UsuarioToken) {
    return this.usuariosService.listar(usuario.empresaId);
  }

  @Papeis('gestor')
  @Post()
  criar(@UsuarioLogado() usuario: UsuarioToken, @Body() dados: NovoUsuarioDto) {
    return this.usuariosService.criar(usuario, dados);
  }

  @Papeis('gestor')
  @Put(':id/papel')
  trocarPapel(@UsuarioLogado() usuario: UsuarioToken, @Param('id', validarId()) id: string, @Body() dados: PapelDto) {
    return this.usuariosService.trocarPapel(usuario, id, dados.papel);
  }

  @Papeis('gestor')
  @Delete(':id')
  @HttpCode(204)
  remover(@UsuarioLogado() usuario: UsuarioToken, @Param('id', validarId()) id: string) {
    return this.usuariosService.remover(usuario, id);
  }
}
