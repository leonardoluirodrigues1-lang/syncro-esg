import { Injectable } from '@nestjs/common';
import { BancoService } from '../banco/banco.service';
import { comReferencia } from '../indicadores/referencias';
import { MetasService } from '../metas/metas.service';
import { hojeEmSaoPaulo, PeriodosService } from '../periodos/periodos.service';
import { PainelService } from './painel.service';

// Meses do trimestre que já começaram até hoje (3 num trimestre encerrado).
export function mesesDecorridos(periodo: { data_inicio: string; data_fim: string }, hoje = hojeEmSaoPaulo()) {
  const fim = hoje < periodo.data_fim ? hoje : periodo.data_fim;
  const [anoInicio, mesInicio] = periodo.data_inicio.split('-').map(Number);
  const [anoFim, mesFim] = fim.split('-').map(Number);
  return Math.max(1, (anoFim - anoInicio) * 12 + mesFim - mesInicio + 1);
}

@Injectable()
export class RelatorioService {
  constructor(
    private banco: BancoService,
    private periodos: PeriodosService,
    private metas: MetasService,
    private painel: PainelService,
  ) {}

  async montar(empresaId: string, periodoId?: string) {
    const periodo = await this.periodos.buscar(empresaId, periodoId);
    const periodoAnterior = await this.periodos.anterior(empresaId, periodo);

    const [empresas, historico, metas, indicadores] = await Promise.all([
      this.banco.consultar('SELECT nome, cnpj, setor, porte FROM empresa WHERE id = ?', [empresaId]),
      this.painel.scoresPorPeriodo(empresaId),
      this.metas.listar(empresaId, periodo.id),
      this.tabelaDeIndicadores(periodo, periodoAnterior),
      // Abrir o relatório é o passo 4 dos "Primeiros passos" do painel; grava só na primeira vez.
      this.banco.executar(
        'UPDATE empresa SET relatorio_visto_em = CURRENT_TIMESTAMP(6) WHERE id = ? AND relatorio_visto_em IS NULL',
        [empresaId],
      ),
    ]);

    return {
      empresa: empresas[0],
      periodo,
      periodoAnterior,
      scores: historico.find((h) => h.periodo_id === periodo.id),
      metas,
      indicadores,
    };
  }

  // Valor de cada indicador no período atual e no anterior.
  // Indicadores somados no trimestre viram média mensal, senão um trimestre em andamento
  // (ex.: out+nov) sairia sempre "melhor" que um completo na comparação:
  //   - emissões: total ÷ meses com lançamento de energia (as emissões vêm da vw_emissoes);
  //   - demais somas (horas, ações, políticas): total ÷ meses decorridos do trimestre.
  // A energia (ENE-01) já é média dos meses. O painel e as metas continuam com o total.
  private async tabelaDeIndicadores(
    periodo: { id: string; data_inicio: string; data_fim: string },
    anterior: { id: string; data_inicio: string; data_fim: string } | null,
  ) {
    const emissoesPorMes = `(SELECT SUM(e.tco2e) / COUNT(DISTINCT YEAR(e.data_referencia) * 100 + MONTH(e.data_referencia))
                             FROM vw_emissoes e WHERE e.periodo_id = ?)`;
    const linhas = await this.banco.consultar<{ codigo: string; agregacao: string }>(
      `SELECT i.codigo, i.nome, i.pilar, i.unidade, i.direcao, i.agregacao,
              CASE WHEN i.calculado THEN ${emissoesPorMes}
                   WHEN i.agregacao = 'soma' THEN atual.valor / ?
                   ELSE atual.valor END AS atual,
              CASE WHEN i.calculado THEN ${emissoesPorMes}
                   WHEN i.agregacao = 'soma' THEN anterior.valor / ?
                   ELSE anterior.valor END AS anterior
       FROM indicador i
       LEFT JOIN vw_indicador_periodo atual
              ON atual.indicador_id = i.id AND atual.periodo_id = ?
       LEFT JOIN vw_indicador_periodo anterior
              ON anterior.indicador_id = i.id AND anterior.periodo_id = ?
       ORDER BY i.pilar, i.codigo`,
      // Cada ? recebe um valor, na ordem em que aparece no SQL.
      [
        periodo.id,
        mesesDecorridos(periodo),
        anterior?.id ?? null,
        anterior ? mesesDecorridos(anterior) : 1,
        periodo.id,
        anterior?.id ?? null,
      ],
    );
    return comReferencia(
      linhas.map((l) => ({ ...l, media_mensal: l.agregacao === 'soma' || l.codigo === 'ENE-01' })),
    );
  }
}
