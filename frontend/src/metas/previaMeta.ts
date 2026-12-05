// Contas do editor de alvo da meta (tela Metas). Funções puras, sem tela, para poder testar.
// Só "import type": o teste roda direto no Node, que não resolve imports sem extensão.
import type { Indicador, Status } from '../tipos';

type Direcao = Indicador['direcao'];

// Passo do controle deslizante e do arredondamento dos atalhos, pela unidade do indicador
// (unidades do catálogo: backend/db/schema.sql, INSERT INTO indicador).
const PASSO_POR_UNIDADE: Record<string, number> = { un: 1, h: 0.5, '%': 0.5, kWh: 1, kg: 1, 'm³': 0.1 };

export function passoDaUnidade(unidade: string) {
  return PASSO_POR_UNIDADE[unidade] ?? 0.1;
}

// Arredonda ao passo da unidade; o toFixed tira sobras do ponto flutuante (0,1 + 0,2 = 0,30000000000000004).
function arredondar(valor: number, passo: number) {
  return Number((Math.round(valor / passo) * passo).toFixed(2));
}

// Alvo a uma fração da base, no sentido em que o indicador melhora: reduzir = abaixo, aumentar = acima.
// Percentual não passa de 100.
export function alvoComMelhoria(base: number, fracao: number, direcao: Direcao, unidade: string) {
  const alvo = arredondar(base * (direcao === 'reduzir' ? 1 - fracao : 1 + fracao), passoDaUnidade(unidade));
  return unidade === '%' ? Math.min(alvo, 100) : alvo;
}

// O controle deslizante mede a MUDANÇA a partir da base, não o alvo: 0 (esquerda) = a própria base,
// o máximo (direita) = 50% de melhoria. Assim, para a direita é sempre mais ambição, nos dois sentidos.
export function limiteDoControle(base: number, direcao: Direcao, unidade: string) {
  return Math.abs(alvoComMelhoria(base, 0.5, direcao, unidade) - base);
}

// Mudança -> alvo (reduzir: tira da base; aumentar: soma à base).
export function alvoDoControle(base: number, mudanca: number, direcao: Direcao) {
  return Number((direcao === 'reduzir' ? base - mudanca : base + mudanca).toFixed(2));
}

// Alvo -> posição do controle, presa entre 0 e o limite (alvo no sentido de piorar fica na base).
export function controleDoAlvo(base: number, alvo: number, direcao: Direcao, limite: number) {
  const mudanca = direcao === 'reduzir' ? base - alvo : alvo - base;
  return Math.min(limite, Math.max(0, mudanca));
}

// Mesma regra do back (MetasService.validarValores): o alvo fica estritamente no sentido da melhoria.
// 'igual' = alvo igual à base; 'piora' = alvo no sentido de piorar; '' = alvo válido.
export function erroDoAlvo(base: number, alvo: number, direcao: Direcao): '' | 'igual' | 'piora' {
  if (alvo === base) return 'igual';
  if (direcao === 'reduzir' ? alvo > base : alvo < base) return 'piora';
  return '';
}

// ----- Prévia do status: CÓPIA da regra da view vw_meta_status (backend/db/schema.sql). -----
// Se a regra mudar lá, mude aqui também (test/previaMeta.test.ts confere os mesmos casos).

// progresso = (atual - base) / (alvo - base), limitado entre 0 e 1 (alvo igual à base: 0, como o NULLIF da view).
export function progressoDaMeta(base: number, alvo: number, atual: number) {
  if (alvo === base) return 0;
  return Math.min(1, Math.max(0, (atual - base) / (alvo - base)));
}

// ritmo esperado = fração do trimestre já decorrida (DATEDIFF(hoje, início) / DATEDIFF(fim, início)), entre 0 e 1.
// Datas no formato AAAA-MM-DD; "hoje" vem de hojeIso() (fuso de São Paulo, o mesmo da view).
export function ritmoEsperado(inicio: string, fim: string, hoje: string) {
  const dias = (de: string, ate: string) => (Date.parse(ate) - Date.parse(de)) / 86_400_000;
  const total = dias(inicio, fim);
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, dias(inicio, hoje) / total));
}

// desvio = progresso - ritmo: >= -0,10 no prazo | >= -0,25 atenção | abaixo, em risco.
export function statusDaMeta(progresso: number, ritmo: number): Status {
  const desvio = progresso - ritmo;
  if (desvio >= -0.1) return 'no_prazo';
  if (desvio >= -0.25) return 'atencao';
  return 'em_risco';
}

// Valor do indicador no trimestre, como a view vw_indicador_periodo: soma ou média dos lançamentos.
// Usado na Nova meta (na edição, a meta já traz valor_atual e lancamentos).
export function valorNoTrimestre(
  acoes: { indicador_id: number; valor: number | string }[],
  indicadorId: number,
  agregacao: Indicador['agregacao'],
) {
  const valores = acoes.filter((a) => a.indicador_id === indicadorId).map((a) => Number(a.valor));
  if (valores.length === 0) return { atual: null, lancamentos: 0 };
  const soma = valores.reduce((total, v) => total + v, 0);
  return { atual: agregacao === 'soma' ? soma : soma / valores.length, lancamentos: valores.length };
}

// Projeção linear: se o caminho da base até o valor atual levou "ritmo" do trimestre, no fim dele
// a empresa estará em base + (atual - base) / ritmo. Sem tempo decorrido, não dá para projetar (null).
export function projecaoFimDoTrimestre(base: number, atual: number, ritmo: number, unidade: string) {
  if (ritmo <= 0) return null;
  const projecao = Math.max(0, base + (atual - base) / ritmo);
  return unidade === '%' ? Math.min(100, projecao) : projecao;
}

// A projeção alcança o alvo? (reduzir: chegar a um valor igual ou menor; aumentar: igual ou maior)
export function alcancaOAlvo(projecao: number, alvo: number, direcao: Direcao) {
  return direcao === 'reduzir' ? projecao <= alvo : projecao >= alvo;
}
