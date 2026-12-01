import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { recusarNaDemo } from '../auth/demo';
import type { Papel } from '../auth/papeis.decorator';
import type { UsuarioToken } from '../auth/usuario-logado.decorator';
import { BancoService } from '../banco/banco.service';
import { NovoUsuarioDto } from './dto/usuario.dto';

// Usuários da empresa do token. Todo comando filtra por empresa_id: nada de mexer em usuário de outra empresa.
@Injectable()
export class UsuariosService {
  constructor(private banco: BancoService) {}

  listar(empresaId: string) {
    return this.banco.consultar(
      'SELECT id, nome, email, papel FROM usuario WHERE empresa_id = ? ORDER BY nome',
      [empresaId],
    );
  }

  // A senha provisória volta só nesta resposta (o banco guarda o hash) e é trocada no primeiro acesso.
  async criar({ usuarioId, empresaId }: UsuarioToken, dados: NovoUsuarioDto) {
    await recusarNaDemo(this.banco, usuarioId, 'adicionar usuários');
    const email = dados.email.trim().toLowerCase();
    const [emailUsado] = await this.banco.consultar('SELECT 1 FROM usuario WHERE email = ?', [email]);
    if (emailUsado) throw new ConflictException('Este e-mail já está cadastrado.');

    const senhaProvisoria = randomBytes(9).toString('base64url'); // 12 caracteres, 72 bits aleatórios
    const usuario = { id: randomUUID(), nome: dados.nome.trim(), email, papel: dados.papel };
    await this.banco.executar(
      `INSERT INTO usuario (id, empresa_id, nome, email, senha_hash, papel, trocar_senha)
       VALUES (?, ?, ?, ?, ?, ?, TRUE)`,
      [usuario.id, empresaId, usuario.nome, email, await bcrypt.hash(senhaProvisoria, 10), usuario.papel],
    );
    return { usuario, senhaProvisoria };
  }

  async trocarPapel({ usuarioId, empresaId }: UsuarioToken, id: string, papel: Papel) {
    await recusarNaDemo(this.banco, usuarioId, 'alterar papéis');
    const alvo = await this.buscar(empresaId, id);
    if (alvo.papel === 'gestor' && papel !== 'gestor') await this.exigirOutroGestor(empresaId);
    await this.banco.executar('UPDATE usuario SET papel = ? WHERE id = ? AND empresa_id = ?', [papel, id, empresaId]);
    return { ...alvo, papel };
  }

  async remover({ usuarioId, empresaId }: UsuarioToken, id: string) {
    await recusarNaDemo(this.banco, usuarioId, 'remover usuários');
    if (id === usuarioId) throw new BadRequestException('Você não pode remover a si mesmo.');
    const alvo = await this.buscar(empresaId, id);
    if (alvo.papel === 'gestor') await this.exigirOutroGestor(empresaId);
    // Os lançamentos do usuário continuam: acao_esg.usuario_id vira NULL (ON DELETE SET NULL).
    await this.banco.executar('DELETE FROM usuario WHERE id = ? AND empresa_id = ?', [id, empresaId]);
  }

  private async buscar(empresaId: string, id: string) {
    const [usuario] = await this.banco.consultar<{ id: string; nome: string; email: string; papel: Papel }>(
      'SELECT id, nome, email, papel FROM usuario WHERE id = ? AND empresa_id = ?',
      [id, empresaId],
    );
    if (!usuario) throw new NotFoundException('Usuário não encontrado.');
    return usuario;
  }

  // Chamado antes de tirar um gestor do papel ou da empresa.
  // shortcut: duas alterações simultâneas nos dois últimos gestores passariam; só importa com muitos gestores ativos ao mesmo tempo.
  private async exigirOutroGestor(empresaId: string) {
    const [{ gestores }] = await this.banco.consultar<{ gestores: number }>(
      "SELECT COUNT(*) AS gestores FROM usuario WHERE empresa_id = ? AND papel = 'gestor'",
      [empresaId],
    );
    if (gestores <= 1) throw new BadRequestException('A empresa precisa ter pelo menos um gestor.');
  }
}
