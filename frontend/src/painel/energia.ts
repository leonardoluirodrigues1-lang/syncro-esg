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


// Mês anterior ao de hoje: "2026-12-09" -> "2026-11"; "2027-01-15" -> "2026-12".
export function mesAnterior(hojeIso: string) {
  const [ano, mes] = hojeIso.split('-').map(Number);
  return mes === 1 ? `${ano - 1}-12` : `${ano}-${String(mes - 1).padStart(2, '0')}`;
}

// Há conta de luz (ENE-01) lançada no mês "AAAA-MM"?
export function lancouEnergiaNoMes(acoes: Acao[], mes: string) {
  return acoes.some((a) => a.codigo === 'ENE-01' && a.data_referencia.startsWith(mes));
}
