// Contas da energia elétrica (ENE-01) no Painel: só contas, sem tela e sem API (testado em frontend/test).

import type { Acao } from '../tipos';

// Média de kWh por mês nos lançamentos de energia de um trimestre (null = nenhuma conta lançada).
// Compara média mensal, e não o total, porque o trimestre em andamento ainda não tem os 3 meses.
export function kwhPorMes(acoes: Acao[]): number | null {
  const energia = acoes.filter((a) => a.codigo === 'ENE-01');
  const meses = new Set(energia.map((a) => a.data_referencia.slice(0, 7))); // "2026-11"
  if (meses.size === 0) return null;
  return energia.reduce((total, a) => total + Number(a.valor), 0) / meses.size;
}

// Diferença por mês entre dois trimestres, em kWh e em reais (positiva = gastou mais agora).
export function diferencaDeEnergia(atual: number, anterior: number, tarifa: number) {
  const kwh = Math.round(atual - anterior);
  return { kwh, reais: kwh * tarifa };
}

