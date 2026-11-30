import { Injectable } from '@nestjs/common';
import { recusarNaDemo } from '../auth/demo';
import type { UsuarioToken } from '../auth/usuario-logado.decorator';
import { BancoService } from '../banco/banco.service';
import { EmpresaDto } from './dto/empresa.dto';

@Injectable()
export class EmpresaService {
  constructor(private banco: BancoService) {}

  // A empresa vem sempre do token: ninguém edita a empresa de outra pessoa.
  async editar({ usuarioId, empresaId }: UsuarioToken, dados: EmpresaDto) {
    await recusarNaDemo(this.banco, usuarioId, 'alterar os dados da empresa');
    await this.banco.executar('UPDATE empresa SET nome = ?, setor = ?, porte = ? WHERE id = ?', [
      dados.nome.trim(),
      dados.setor?.trim() || null, // vazio = sem setor
      dados.porte || null,
      empresaId,
    ]);
    const [empresa] = await this.banco.consultar('SELECT id, nome, cnpj, setor, porte FROM empresa WHERE id = ?', [
      empresaId,
    ]);
    return empresa;
  }
}
