import { Body, Controller, Put } from '@nestjs/common';
import { Papeis } from '../auth/papeis.decorator';
import { UsuarioLogado, type UsuarioToken } from '../auth/usuario-logado.decorator';
import { EmpresaDto } from './dto/empresa.dto';
import { EmpresaService } from './empresa.service';

@Controller('empresa')
export class EmpresaController {
  constructor(private empresaService: EmpresaService) {}

  @Papeis('gestor')
  @Put()
  editar(@UsuarioLogado() usuario: UsuarioToken, @Body() dados: EmpresaDto) {
    return this.empresaService.editar(usuario, dados);
  }
}
