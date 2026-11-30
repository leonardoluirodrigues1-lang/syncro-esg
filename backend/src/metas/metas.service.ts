import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { recusarNaDemo, validarValoresNaDemo } from '../auth/demo';
import type { UsuarioToken } from '../auth/usuario-logado.decorator';
import { BancoService } from '../banco/banco.service';
import { IndicadoresService } from '../indicadores/indicadores.service';
import { hojeEmSaoPaulo, PeriodosService } from '../periodos/periodos.service';
import { MetaDto, MetaValoresDto } from './dto/meta.dto';

// Trimestre em andamento: o status da view (no_prazo, atencao, em_risco), que compara progresso e tempo.
// Trimestre encerrado: atingida (progresso de 100%; a view limita o progresso a 1) ou nao_atingida.
export function statusFinal(meta: { progresso: number; status: string }, dataFim: string, hoje: string) {
  if (hoje <= dataFim) return meta.status;
  return meta.progresso >= 1 ? 'atingida' : 'nao_atingida';
}

@Injectable()
export class MetasService {
  constructor(
    private banco: BancoService,
    private indicadores: IndicadoresService,
    private periodos: PeriodosService,
  ) {}

  // Progresso, ritmo esperado e status vêm prontos da view vw_meta_status.
  // Trimestre encerrado (hoje depois do fim) não tem mais ritmo: o status vira final (ver statusFinal).
  async listar(empresaId: string, periodoId: string) {
    const metas = await this.banco.consultar<{ progresso: number; status: string; data_fim: string }>(
      `SELECT m.meta_id AS id, m.indicador_id, m.codigo, m.indicador, m.pilar, m.unidade, m.direcao,
              m.valor_base, m.valor_alvo, m.valor_atual, m.lancamentos, m.ritmo_esperado, m.progresso, m.status,
              p.data_fim
       FROM vw_meta_status m
       JOIN periodo p ON p.id = m.periodo_id
       WHERE m.empresa_id = ? AND m.periodo_id = ?
       ORDER BY m.pilar, m.codigo`,
      [empresaId, periodoId],
    );
    const hoje = hojeEmSaoPaulo();
    return metas.map(({ data_fim, ...meta }) => ({ ...meta, status: statusFinal(meta, data_fim, hoje) }));
  }

  async criar(usuario: UsuarioToken, dados: MetaDto) {
    const { empresaId } = usuario;
    await this.validarValores(usuario, dados.indicadorId, dados);

    const periodo = await this.periodos.buscar(empresaId, dados.periodoId);
    try {
      const id = randomUUID();
      await this.banco.executar(
        `INSERT INTO meta_esg (id, empresa_id, periodo_id, indicador_id, valor_base, valor_alvo)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, empresaId, periodo.id, dados.indicadorId, dados.valorBase, dados.valorAlvo],
      );
      return { id };
    } catch (erro: any) {
      // 1062 (ER_DUP_ENTRY) = violou a regra uq_meta (uma meta por indicador por período).
      if (erro.errno === 1062) {
        throw new ConflictException('Já existe uma meta para este indicador neste trimestre.');
      }
      throw erro;
    }
  }

  // Edita só a base e o alvo. O indicador e o trimestre da meta não mudam.
  async editar(usuario: UsuarioToken, id: string, dados: MetaValoresDto) {
    const { empresaId } = usuario;
    // Filtrar pela empresa do token: meta de outra empresa responde 404, como se não existisse.
    const [meta] = await this.banco.consultar<{ indicador_id: number }>(
      'SELECT indicador_id FROM meta_esg WHERE id = ? AND empresa_id = ?',
      [id, empresaId],
    );
    if (!meta) throw new NotFoundException('Meta não encontrada.');

    await this.validarValores(usuario, meta.indicador_id, dados);
    await this.banco.executar('UPDATE meta_esg SET valor_base = ?, valor_alvo = ? WHERE id = ? AND empresa_id = ?', [
      dados.valorBase,
      dados.valorAlvo,
      id,
      empresaId,
    ]);
    return { id };
  }

  // Regras usadas na criação e na edição: percentual até 100 e alvo na direção em que o indicador melhora
  // (como a comparação é estrita, o alvo também nunca pode ser igual à base).
  private async validarValores(usuario: UsuarioToken, indicadorId: number, dados: MetaValoresDto) {
    const indicador = await this.indicadores.buscarDigitavel(indicadorId);
    this.indicadores.validarPercentual(indicador, dados.valorBase, dados.valorAlvo);
    await validarValoresNaDemo(this.banco, usuario, indicadorId, [dados.valorBase, dados.valorAlvo]);

    if (indicador.direcao === 'reduzir' && dados.valorAlvo >= dados.valorBase) {
      throw new BadRequestException('Este indicador deve diminuir: o valor alvo precisa ser menor que o valor base.');
    }
    if (indicador.direcao === 'aumentar' && dados.valorAlvo <= dados.valorBase) {
      throw new BadRequestException('Este indicador deve aumentar: o valor alvo precisa ser maior que o valor base.');
    }
  }

  async excluir({ usuarioId, empresaId }: UsuarioToken, id: string) {
    await recusarNaDemo(this.banco, usuarioId, 'excluir metas');
    const excluidas = await this.banco.executar('DELETE FROM meta_esg WHERE id = ? AND empresa_id = ?', [id, empresaId]);
    if (!excluidas) throw new NotFoundException('Meta não encontrada.');
    return { id };
  }
}
