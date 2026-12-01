import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { recusarNaDemo, validarValoresNaDemo } from '../auth/demo';
import type { UsuarioToken } from '../auth/usuario-logado.decorator';
import { BancoService } from '../banco/banco.service';
import { IndicadoresService } from '../indicadores/indicadores.service';
import { comReferencia } from '../indicadores/referencias';
import { hojeEmSaoPaulo, PeriodosService } from '../periodos/periodos.service';
import { AcaoDto } from './dto/acao.dto';

// Não deixa lançar ação com data depois de hoje (fuso de São Paulo).
// As datas são 'AAAA-MM-DD', então comparar o texto já compara as datas.
function recusarDataFutura(data: string) {
  if (data > hojeEmSaoPaulo()) throw new BadRequestException('A data não pode ser no futuro.');
}

@Injectable()
export class AcoesService {
  constructor(
    private banco: BancoService,
    private indicadores: IndicadoresService,
    private periodos: PeriodosService,
  ) {}

  async listar(empresaId: string, periodoId: string) {
    const acoes = await this.banco.consultar<{ codigo: string }>(
      `SELECT a.id, a.indicador_id, i.codigo, i.nome AS indicador, i.pilar, i.unidade,
              a.valor, a.data_referencia, a.descricao, a.evidencia_url, e.tco2e
       FROM acao_esg a
       JOIN indicador i ON i.id = a.indicador_id
       LEFT JOIN vw_emissoes e ON e.acao_id = a.id
       WHERE a.empresa_id = ? AND a.periodo_id = ?
       ORDER BY a.data_referencia DESC, a.criado_em DESC`,
      [empresaId, periodoId],
    );
    return comReferencia(acoes);
  }

  async criar(usuario: UsuarioToken, dados: AcaoDto) {
    recusarDataFutura(dados.dataReferencia);
    const indicador = await this.indicadores.buscarDigitavel(dados.indicadorId);
    this.indicadores.validarPercentual(indicador, dados.valor);
    await validarValoresNaDemo(this.banco, usuario, dados.indicadorId, [dados.valor]);
    const periodo = await this.periodos.trimestreDaData(usuario.empresaId, dados.dataReferencia);

    const id = randomUUID();
    await this.banco.executar(
      `INSERT INTO acao_esg (id, empresa_id, periodo_id, usuario_id, indicador_id, valor, data_referencia, descricao, evidencia_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        usuario.empresaId,
        periodo.id,
        usuario.usuarioId,
        dados.indicadorId,
        dados.valor,
        dados.dataReferencia,
        dados.descricao || null,
        dados.evidenciaUrl || null,
      ],
    );
    return { id, periodo_id: periodo.id };
  }

  async atualizar(usuario: UsuarioToken, id: string, dados: AcaoDto) {
    const { empresaId } = usuario;
    recusarDataFutura(dados.dataReferencia);
    const indicador = await this.indicadores.buscarDigitavel(dados.indicadorId);
    this.indicadores.validarPercentual(indicador, dados.valor);
    await validarValoresNaDemo(this.banco, usuario, dados.indicadorId, [dados.valor]);
    // Se a data mudou de trimestre, o lançamento muda de período junto.
    const periodo = await this.periodos.trimestreDaData(empresaId, dados.dataReferencia);

    const alteradas = await this.banco.executar(
      `UPDATE acao_esg
       SET periodo_id = ?, indicador_id = ?, valor = ?, data_referencia = ?, descricao = ?, evidencia_url = ?
       WHERE id = ? AND empresa_id = ?`,
      [
        periodo.id,
        dados.indicadorId,
        dados.valor,
        dados.dataReferencia,
        dados.descricao || null,
        dados.evidenciaUrl || null, // apagar o campo na edição remove a evidência
        id,
        empresaId,
      ],
    );
    if (!alteradas) throw new NotFoundException('Lançamento não encontrado.');
    return { id, periodo_id: periodo.id };
  }

  async excluir({ usuarioId, empresaId }: UsuarioToken, id: string) {
    await recusarNaDemo(this.banco, usuarioId, 'excluir lançamentos');
    const excluidas = await this.banco.executar('DELETE FROM acao_esg WHERE id = ? AND empresa_id = ?', [id, empresaId]);
    if (!excluidas) throw new NotFoundException('Lançamento não encontrado.');
    return { id };
  }
}
