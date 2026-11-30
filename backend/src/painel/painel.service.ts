import { Injectable } from '@nestjs/common';
import { AcoesService } from '../acoes/acoes.service';
import { BancoService } from '../banco/banco.service';
import { MetasService } from '../metas/metas.service';
import { PeriodosService } from '../periodos/periodos.service';

interface ScoresDoPeriodo {
  periodo_id: string;
  nome: string;
  ambiental: number;
  social: number;
  governanca: number;
  geral: number;
}

// Único cálculo feito no backend: os pesos do score geral.
function calcularScoreGeral(ambiental: number, social: number, governanca: number): number {
  return Math.round(0.4 * ambiental + 0.3 * social + 0.3 * governanca);
}

@Injectable()
export class PainelService {
  constructor(
    private banco: BancoService,
    private periodos: PeriodosService,
    private metas: MetasService,
    private acoes: AcoesService,
  ) {}

  // Scores de todos os trimestres da empresa, do mais antigo ao mais recente.
  // A view vw_score_pilar tem uma linha por pilar; aqui viram colunas.
  async scoresPorPeriodo(empresaId: string): Promise<ScoresDoPeriodo[]> {
    const linhas = await this.banco.consultar(
      `SELECT p.id AS periodo_id, CONCAT(p.trimestre, 'º tri ', p.ano) AS nome,
              MAX(CASE WHEN s.pilar = 'E' THEN s.score END) AS ambiental,
              MAX(CASE WHEN s.pilar = 'S' THEN s.score END) AS social,
              MAX(CASE WHEN s.pilar = 'G' THEN s.score END) AS governanca
       FROM periodo p
       JOIN vw_score_pilar s ON s.periodo_id = p.id
       WHERE p.empresa_id = ?
       GROUP BY p.id, p.trimestre, p.ano, p.data_inicio
       ORDER BY p.data_inicio`,
      [empresaId],
    );
    return linhas.map((linha) => ({
      ...linha,
      geral: calcularScoreGeral(linha.ambiental, linha.social, linha.governanca),
    }));
  }

  // Total do trimestre e os fatores do SIN usados (pode ser mais de um, um por mês), numa consulta só:
  // uma linha por fator, somada aqui.
  async emissoesDoPeriodo(empresaId: string, periodoId: string) {
    const porFator = await this.banco.consultar<{ ano: number; mes: number | null; valor: number; fonte: string; kwh: number; tco2e: number }>(
      `SELECT f.ano, f.mes, f.valor, f.fonte, SUM(e.kwh) AS kwh, SUM(e.tco2e) AS tco2e
       FROM vw_emissoes e
       JOIN fator_emissao f ON f.id = e.fator_id
       WHERE e.empresa_id = ? AND e.periodo_id = ?
       GROUP BY f.id, f.ano, f.mes, f.valor, f.fonte
       ORDER BY f.ano, f.mes`,
      [empresaId, periodoId],
    );
    const somar = (campo: 'kwh' | 'tco2e') => Number(porFator.reduce((total, f) => total + f[campo], 0).toFixed(4));
    return {
      kwh: somar('kwh'),
      tco2e: somar('tco2e'),
      fatores: porFator.map(({ ano, mes, valor, fonte }) => ({ ano, mes, valor, fonte })),
    };
  }

  // Tudo o que a tela do painel precisa, em uma chamada só.
  // Cada ida ao banco custa ~130 ms (a API roda nos EUA, o TiDB em São Paulo), então são só duas rodadas
  // em sequência: o que não depende do trimestre vai junto com a busca do trimestre.
  async montar(empresaId: string, periodoId?: string) {
    let [periodo, periodos, historico] = await Promise.all([
      this.periodos.buscar(empresaId, periodoId),
      this.periodos.listar(empresaId),
      this.scoresPorPeriodo(empresaId),
    ]);
    // Na virada do trimestre, o atual pode ter sido criado pela busca depois que a lista foi lida.
    if (!periodos.some((p) => p.id === periodo.id)) {
      [periodos, historico] = await Promise.all([this.periodos.listar(empresaId), this.scoresPorPeriodo(empresaId)]);
    }
    const [metas, emissoes, lancamentos] = await Promise.all([
      this.metas.listar(empresaId, periodo.id),
      this.emissoesDoPeriodo(empresaId, periodo.id),
      this.acoes.listar(empresaId, periodo.id),
    ]);

    return {
      periodo,
      periodos,
      scores: historico.find((h) => h.periodo_id === periodo.id),
      metas,
      emissoes,
      ultimosLancamentos: lancamentos.slice(0, 5),
      historico,
    };
  }
}
