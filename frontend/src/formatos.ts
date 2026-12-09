import type { Indicador, Meta, Papel, Periodo, Pilar, Status } from './tipos';

export const PAPEIS: Record<Papel, string> = {
  gestor: 'Gestor',
  responsavel_esg: 'Responsável ESG',
  visualizador: 'Visualizador',
};

// cor: barras, bolinhas e bordas. texto: o nome do pilar escrito (contraste >= 4,5:1).
// Os valores ficam em variáveis CSS (estilos.css), que mudam no modo escuro.
export const PILARES: Record<Pilar, { nome: string; cor: string; texto: string }> = {
  E: { nome: 'Ambiental', cor: 'var(--pilar-e)', texto: 'var(--pilar-e-texto)' },
  S: { nome: 'Social', cor: 'var(--pilar-s)', texto: 'var(--pilar-s-texto)' },
  G: { nome: 'Governança', cor: 'var(--pilar-g)', texto: 'var(--pilar-g-texto)' },
};

export const STATUS: Record<Status, string> = {
  no_prazo: 'No prazo',
  atencao: 'Atenção',
  em_risco: 'Em risco',
  atingida: 'Atingida',
  nao_atingida: 'Não atingida',
};

// Máximo de casas decimais por unidade; sem unidade conhecida, 2.
const CASAS_POR_UNIDADE: Record<string, number> = {
  un: 1,
  h: 1,
  '%': 2,
  'm³': 2,
  kWh: 2,
  kg: 2,
  'tCO₂e': 3,
  'tCO₂/MWh': 4, // fator de emissão do SIN
};

// Formatador único de números do app (pt-BR, sem zeros à direita):
// (0.6667, 'un') -> "0,7"; (4, 'h') -> "4"; (4120.5, 'kWh') -> "4.120,5"; (0.6542, 'tCO₂e') -> "0,654"
export function formatarValor(valor: number, unidade = '') {
  return valor.toLocaleString('pt-BR', { maximumFractionDigits: CASAS_POR_UNIDADE[unidade] ?? 2 });
}

// (226.4) -> "R$ 226" (estimativas, sem centavos); (0.8, 2) -> "R$ 0,80"
export function formatarReais(valor: number, casas = 0) {
  return valor.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

// Nome do indicador na tela: o banco guarda o nome técnico; aqui alguns ganham um nome mais simples.
const NOMES_SIMPLES: Record<string, string> = { 'Rotatividade (turnover)': 'Rotatividade da equipe' };
export function nomeDoIndicador(nome: string) {
  return NOMES_SIMPLES[nome] ?? nome;
}

// "2026-11" -> "Novembro de 2026" (dia 1 ao meio-dia: o fuso não muda o mês)
export function formatarMes(anoMes: string) {
  const texto = new Date(`${anoMes}-01T12:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// 0.657 -> "66%"
export function formatarPercentual(fracao: number) {
  return `${Math.round(fracao * 100)}%`;
}

// "2026-10-05" -> "05/10/2026" (sem usar Date, para não mudar o dia por causa do fuso)
export function formatarData(dataIso: string) {
  const [ano, mes, dia] = dataIso.split('-');
  return `${dia}/${mes}/${ano}`;
}

// Aplica a máscara 00.000.000/0000-00 conforme o usuário digita.
export function formatarCnpj(texto: string) {
  const d = texto.replace(/\D/g, '').slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

// CNPJ válido pelos dígitos verificadores (módulo 11). Mesma regra do backend (src/comum/cnpj.ts).
export function cnpjValido(texto: string) {
  const d = texto.replace(/\D/g, '');
  // 14 dígitos e não todos iguais: 11.111.111/1111-11 fecha a conta do módulo 11, mas não existe.
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  // Cada dígito verificador: soma dos dígitos anteriores × pesos; resto < 2 vira 0, senão 11 - resto.
  const digito = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (((n - 1 - i) % 8) + 2);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };
  return digito(12) === Number(d[12]) && digito(13) === Number(d[13]);
}

// Data de hoje no formato do <input type="date"> (AAAA-MM-DD), no fuso de São Paulo (o mesmo do backend).
export function hojeIso() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
}

// A energia (ENE-01) é lançada mês a mês e o trimestre usa a média dos meses.
// Sem esse aviso, o valor parece o total do trimestre (que só aparece no card de emissões).
export function mediaMensal(codigo: string) {
  return codigo === 'ENE-01' ? ' (média mensal)' : '';
}

// Meta do trimestre em andamento (nos encerrados o status já é final): só ela tem o marcador "hoje".
export function emAndamento(meta: Meta) {
  return meta.status !== 'atingida' && meta.status !== 'nao_atingida';
}

export function periodoAtualId(periodos: Periodo[]) {
  const hoje = hojeIso();
  return periodos.find((p) => p.data_inicio <= hoje && hoje <= p.data_fim)?.id ?? periodos[0]?.id ?? '';
}

// Indicadores digitáveis agrupados por pilar, para os <optgroup> dos formulários.
export function agruparPorPilar(indicadores: Indicador[]) {
  return (Object.keys(PILARES) as Pilar[]).map((pilar) => ({
    pilar,
    itens: indicadores.filter((i) => i.pilar === pilar && !i.calculado),
  }));
}
