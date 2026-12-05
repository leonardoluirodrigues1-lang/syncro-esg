// Contas do editor de alvo da meta (tela Metas). Funções puras, sem tela, para poder testar.
// Só "import type": o teste roda direto no Node, que não resolve imports sem extensão.
import type { Indicador } from '../tipos';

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

// Começo e fim do controle deslizante: da base até 50% de mudança no sentido da melhoria.
export function limitesDoControle(base: number, direcao: Direcao, unidade: string): [number, number] {
  const meioCaminho = alvoComMelhoria(base, 0.5, direcao, unidade);
  return direcao === 'reduzir' ? [meioCaminho, base] : [base, meioCaminho];
}

// Mesma regra do back (MetasService.validarValores): o alvo fica estritamente no sentido da melhoria.
// 'igual' = alvo igual à base; 'piora' = alvo no sentido de piorar; '' = alvo válido.
export function erroDoAlvo(base: number, alvo: number, direcao: Direcao): '' | 'igual' | 'piora' {
  if (alvo === base) return 'igual';
  if (direcao === 'reduzir' ? alvo > base : alvo < base) return 'piora';
  return '';
}
