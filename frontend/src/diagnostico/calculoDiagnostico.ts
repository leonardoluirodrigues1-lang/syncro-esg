// Cálculo do Diagnóstico Rápido: só contas, sem tela e sem API (testado em frontend/test).

import type { Pilar } from '../tipos';

// Fator médio de emissão do SIN, o mesmo do resto do sistema: o mais recente da tabela fator_emissao
// (backend/db/schema.sql, set/2026 = 0,0462 tCO2/MWh = 0,0462 kg CO2/kWh). O back usa o mais recente
// para meses sem fator próprio (IndicadoresService.previaEmissao). Se a tabela ganhar um mês novo, atualize aqui.
// Fonte: MCTI/SIRENE. É uma ESTIMATIVA, não um inventário oficial.
export const FATOR_EMISSAO_KG_POR_KWH = 0.0462;

// Tarifa média de energia (R$/kWh), a mesma no Diagnóstico e na economia do Painel. Estimativa, não a tarifa da sua conta.
export const TARIFA_MEDIA_KWH = 0.8;

export interface DadosDiagnostico {
  energiaKwhMes: number; // >= 0
  funcionarios: number; // inteiro >= 1
  tarifaKwh: number; // R$/kWh
  reducaoEnergiaPercent: number; // 0 a 50, vem do simulador
  // Ambiental
  temColetaSeletiva: boolean;
  usaEnergiaRenovavel: boolean;
  medeConsumoMensal: boolean;
  // Social
  temTreinamentoEquipe: boolean;
  temAcaoComunidade: boolean;
  temBeneficiosBemEstar: boolean;
  // Governança
  temPoliticaEtica: boolean;
  temResponsavelEsg: boolean;
  publicaRelatorioAnual: boolean;
  // Clima: eventos que já atingiram a empresa. NÃO entram nas notas E, S e G (ver riscosDoClima).
  sofreuEnchente: boolean;
  sofreuCalor: boolean;
  sofreuFaltaAguaEnergia: boolean;
}

// Meta no formato do POST /metas: indicador do catálogo + base + alvo.
// A meta do sistema vale até o fim do trimestre; prazoDias é só a sugestão mostrada na tela.
// O título não fala de prazo: a tela completa com "até o fim do trimestre".
export interface MetaSugerida {
  indicadorId: number;
  titulo: string;
  valorBase: number;
  valorAlvo: number;
  unidade: string;
  prazoDias: 90;
}

export interface Recomendacao {
  pilar: Pilar;
  titulo: string;
  porque: string;
  metaSugerida: MetaSugerida | null; // null = ainda não há indicador no sistema para medir isso
}

export interface ResultadoDiagnostico {
  co2KgMes: number;
  co2KgAno: number;
  energiaPorFuncionario: number; // kWh/mês, só informativo
  energiaReduzidaKwh: number; // por mês
  co2EvitadoKgAno: number;
  economiaReaisAno: number;
  scores: { ambiental: number; social: number; governanca: number; geral: number };
  recomendacoes: Recomendacao[];
}

// Mesmos dados da empresa demo, a Padaria Estrela (backend/scripts/seed-demo.mjs): 4.067 kWh/mês,
// 45% do lixo reciclado (RES-02), treinamento (SOC-01), 2 ações no bairro (SOC-04, doação de pães),
// política publicada (GOV-01) e consumo lançado todo mês.
// Sem registro no sistema: energia limpa, benefícios e relatório anual.
export const EXEMPLO_PADARIA: DadosDiagnostico = {
  energiaKwhMes: 4067,
  funcionarios: 8,
  tarifaKwh: TARIFA_MEDIA_KWH,
  reducaoEnergiaPercent: 0,
  temColetaSeletiva: true,
  usaEnergiaRenovavel: false,
  medeConsumoMensal: true,
  temTreinamentoEquipe: true,
  temAcaoComunidade: true,
  temBeneficiosBemEstar: false,
  temPoliticaEtica: true,
  temResponsavelEsg: true, // a demo tem um usuário com papel Responsável ESG
  publicaRelatorioAnual: false,
  sofreuEnchente: true,
  sofreuCalor: true, // forno quente no verão: a recomendação de calor aparece na apresentação
  sofreuFaltaAguaEnergia: false,
};

export const DADOS_VAZIOS: DadosDiagnostico = {
  energiaKwhMes: 0,
  funcionarios: 1,
  tarifaKwh: TARIFA_MEDIA_KWH,
  reducaoEnergiaPercent: 0,
  temColetaSeletiva: false,
  usaEnergiaRenovavel: false,
  medeConsumoMensal: false,
  temTreinamentoEquipe: false,
  temAcaoComunidade: false,
  temBeneficiosBemEstar: false,
  temPoliticaEtica: false,
  temResponsavelEsg: false,
  publicaRelatorioAnual: false,
  sofreuEnchente: false,
  sofreuCalor: false,
  sofreuFaltaAguaEnergia: false,
};

// Ids da tabela indicador (backend/db/schema.sql).
export const ENE_01 = 1; // Consumo de energia elétrica (kWh, reduzir)
const RES_02 = 4; // Resíduos destinados à reciclagem (%, aumentar)
const SOC_01 = 6; // Horas de treinamento por funcionário (h, aumentar)
const SOC_04 = 9; // Ações comunitárias realizadas (un, aumentar)
export const GOV_01 = 10; // Políticas internas publicadas (un, aumentar)

function meta(indicadorId: number, titulo: string, valorBase: number, valorAlvo: number, unidade: string): MetaSugerida {
  return { indicadorId, titulo, valorBase, valorAlvo, unidade, prazoDias: 90 };
}

// Meta de energia: precisa de consumo > 0, porque o alvo tem de ficar abaixo da base.
function metaEnergia(titulo: string, energia: number, fracaoAlvo: number) {
  return energia > 0 ? meta(ENE_01, titulo, energia, Math.round(energia * fracaoAlvo), 'kWh/mês') : null;
}

// Soma os pontos das práticas marcadas como "sim".
function pontos(praticas: boolean[], pesos: number[]) {
  return praticas.reduce((total, sim, i) => total + (sim ? pesos[i] : 0), 0);
}

export function calcularDiagnostico(dados: DadosDiagnostico): ResultadoDiagnostico {
  // Campo vazio na tela chega como NaN: vira o mínimo permitido.
  const energia = Math.max(0, dados.energiaKwhMes || 0);
  const pessoas = Math.max(1, Math.round(dados.funcionarios || 1));
  const tarifa = Math.max(0, dados.tarifaKwh || 0);
  const reducao = Math.min(50, Math.max(0, dados.reducaoEnergiaPercent || 0));

  const co2KgMes = energia * FATOR_EMISSAO_KG_POR_KWH;
  const energiaReduzidaKwh = energia * (reducao / 100);

  // Ter plano de redução de pelo menos 10% conta como a quarta prática ambiental.
  const ambiental = pontos(
    [dados.temColetaSeletiva, dados.usaEnergiaRenovavel, dados.medeConsumoMensal, reducao >= 10],
    [25, 25, 25, 25],
  );
  const social = pontos([dados.temTreinamentoEquipe, dados.temAcaoComunidade, dados.temBeneficiosBemEstar], [34, 33, 33]);
  const governanca = pontos([dados.temPoliticaEtica, dados.temResponsavelEsg, dados.publicaRelatorioAnual], [34, 33, 33]);
  const scores = { ambiental, social, governanca, geral: Math.round((ambiental + social + governanca) / 3) };

  // Uma recomendação para cada prática "não".
  const todas: (Recomendacao & { falta: boolean })[] = [
    {
      falta: !dados.temColetaSeletiva,
      pilar: 'E',
      titulo: 'Separar o lixo reciclável',
      porque: 'Papelão, plástico e lata separados podem ser vendidos ou doados, em vez de ir para o lixão.',
      metaSugerida: meta(RES_02, 'Mandar 30% do lixo para reciclagem', 0, 30, '%'),
    },
    // Energia limpa e redução de consumo viram UMA recomendação: as duas medem o mesmo indicador (ENE-01),
    // e o sistema aceita uma meta por indicador no trimestre.
    {
      falta: !dados.usaEnergiaRenovavel || (energia > 0 && reducao < 10),
      pilar: 'E',
      titulo: 'Gastar menos energia da rede',
      porque: 'Desligar forno e freezer vazios, trocar lâmpadas por LED e, se der, pôr placa solar baixam a conta de luz.',
      metaSugerida: metaEnergia('Reduzir consumo de energia em 10%', energia, 0.9),
    },
    {
      falta: !dados.medeConsumoMensal,
      pilar: 'E',
      titulo: 'Anotar a conta de luz todo mês',
      porque: 'Quem acompanha o gasto mês a mês percebe logo quando algum aparelho está gastando demais.',
      metaSugerida: null, // é um hábito, não um número: vira ação registrada
    },
    {
      falta: !dados.temTreinamentoEquipe,
      pilar: 'S',
      titulo: 'Treinar a equipe',
      porque: 'Equipe treinada erra menos, desperdiça menos e fica mais tempo na empresa.',
      metaSugerida: meta(SOC_01, 'Dar 4 horas de treinamento por funcionário', 0, 4, 'h'),
    },
    {
      falta: !dados.temAcaoComunidade,
      pilar: 'S',
      titulo: 'Fazer uma ação no bairro',
      porque: 'Doar o pão que sobrou ou apoiar uma festa da escola aproxima a empresa dos clientes.',
      metaSugerida: meta(SOC_04, 'Fazer 1 ação no bairro', 0, 1, 'un'),
    },
    {
      falta: !dados.temBeneficiosBemEstar,
      pilar: 'S',
      titulo: 'Cuidar do bem-estar da equipe',
      porque: 'Vale-refeição, folga no aniversário ou plano de saúde ajudam a segurar quem trabalha bem.',
      metaSugerida: null,
    },
    {
      falta: !dados.temPoliticaEtica,
      pilar: 'G',
      titulo: 'Escrever as regras da casa',
      porque: 'Uma folha simples dizendo o que pode e o que não pode evita confusão com funcionário e fornecedor.',
      metaSugerida: meta(GOV_01, 'Publicar 1 regra interna (política de ética)', 0, 1, 'un'),
    },
    {
      falta: !dados.temResponsavelEsg,
      pilar: 'G',
      titulo: 'Escolher alguém para cuidar do ESG',
      porque: 'Quando uma pessoa é responsável pelo assunto, as boas ideias saem do papel.',
      metaSugerida: null,
    },
    {
      falta: !dados.publicaRelatorioAnual,
      pilar: 'G',
      titulo: 'Mostrar os resultados uma vez por ano',
      porque: 'Contar o que a empresa fez ganha a confiança de clientes, banco e fornecedores.',
      metaSugerida: null,
    },
  ];

  // Pilar com a menor nota primeiro; empate mantém a ordem E, S, G (sort é estável).
  const notaDoPilar: Record<Pilar, number> = { E: ambiental, S: social, G: governanca };
  const recomendacoes = todas
    .filter((r) => r.falta)
    .sort((a, b) => notaDoPilar[a.pilar] - notaDoPilar[b.pilar])
    .slice(0, 5)
    .map(({ falta, ...r }) => r);

  return {
    co2KgMes,
    co2KgAno: co2KgMes * 12,
    energiaPorFuncionario: energia / pessoas,
    energiaReduzidaKwh,
    co2EvitadoKgAno: energiaReduzidaKwh * FATOR_EMISSAO_KG_POR_KWH * 12,
    economiaReaisAno: energiaReduzidaKwh * tarifa * 12,
    scores,
    recomendacoes,
  };
}

const NOME_COM_ARTIGO: Record<Pilar, string> = { E: 'no Ambiental', S: 'no Social', G: 'na Governança' };

// Frase do topo do resultado: onde a empresa vai bem e onde precisa de atenção.
// Pilares empatados entram juntos ("no Social e na Governança").
export function fraseResumo(scores: { ambiental: number; social: number; governanca: number }) {
  const notas: { pilar: Pilar; nota: number }[] = [
    { pilar: 'E', nota: scores.ambiental },
    { pilar: 'S', nota: scores.social },
    { pilar: 'G', nota: scores.governanca },
  ];
  const maior = Math.max(...notas.map((n) => n.nota));
  const menor = Math.min(...notas.map((n) => n.nota));
  const nomes = (nota: number) =>
    notas
      .filter((n) => n.nota === nota)
      .map((n) => NOME_COM_ARTIGO[n.pilar])
      .join(' e ');

  if (maior === 0) return 'Sua empresa está começando do zero — as prioridades abaixo são o primeiro passo.';
  if (maior === menor) {
    if (maior === 100) return 'Sua empresa já faz todas as práticas do diagnóstico. Agora é acompanhar no painel.';
    if (maior >= 67) return 'Sua empresa vai bem nos três pilares. As prioridades abaixo completam o que falta.';
    return 'Os três pilares estão no mesmo ponto: siga as prioridades abaixo, na ordem.';
  }
  if (maior < 50) {
    return `Sua empresa está começando: o ponto mais forte está ${nomes(maior)}, e o que mais pede atenção está ${nomes(menor)}.`;
  }
  return `Sua empresa vai bem ${nomes(maior)}, mas precisa de atenção ${nomes(menor)}.`;
}

export interface RiscoDoClima {
  titulo: string; // o que já aconteceu
  prevencao: string; // ação curta e prática
}

// Riscos do clima: uma ação de prevenção para cada Sim do bloco Clima.
// Fica FORA das notas E, S e G: calcularDiagnostico não lê estes três campos.
export function riscosDoClima(dados: DadosDiagnostico): RiscoDoClima[] {
  const riscos: (RiscoDoClima & { sim: boolean })[] = [
    {
      sim: dados.sofreuEnchente,
      titulo: 'Enchente e tempestade',
      prevencao: 'Guardar estoque e equipamentos em lugar alto e ter seguro que cubra enchente.',
    },
    {
      sim: dados.sofreuCalor,
      titulo: 'Calor forte',
      prevencao: 'Melhorar a ventilação, produzir nas horas mais frescas e deixar água à vontade para a equipe.',
    },
    {
      sim: dados.sofreuFaltaAguaEnergia,
      titulo: 'Falta de água ou de energia',
      prevencao: 'Ter caixa d’água reserva e nobreak para o essencial (caixa, computador, geladeira).',
    },
  ];
  return riscos.filter((r) => r.sim).map(({ sim, ...r }) => r);
}

export interface CardIrAlem {
  pilar: Pilar;
  titulo: string;
  texto: string; // "Você já faz X."
  metaSugerida: MetaSugerida; // alvo = um passo realista acima do valor atual
}

// Práticas que viram "Para ir além": quando a resposta é Sim e o indicador tem dado no trimestre.
// agregacao: como o trimestre junta os lançamentos (a mesma do catálogo de indicadores).
// proximo: um passo realista acima do atual; o alvo sempre maior que a base, como pede o EditorAlvo
// (os quatro indicadores são de "aumentar").
const IR_ALEM = [
  {
    campo: 'temColetaSeletiva', codigo: 'RES-02', indicadorId: RES_02, agregacao: 'media', pilar: 'E', unidade: '%',
    titulo: 'Reciclar mais',
    texto: (v: number) => `Você já manda ${numero(v)}% do lixo para reciclagem.`,
    proximo: (v: number) => Math.min(100, Math.round(v) + 10), // % não passa de 100
    alvoTexto: (a: number) => `${numero(a)}% do lixo reciclado`,
  },
  {
    campo: 'temTreinamentoEquipe', codigo: 'SOC-01', indicadorId: SOC_01, agregacao: 'soma', pilar: 'S', unidade: 'h',
    titulo: 'Treinar mais a equipe',
    texto: (v: number) => `Você já deu ${numero(v)} h de treinamento por funcionário no trimestre.`,
    proximo: (v: number) => Math.round(v) + 2,
    alvoTexto: (a: number) => `${numero(a)} h de treinamento por funcionário`,
  },
  {
    campo: 'temAcaoComunidade', codigo: 'SOC-04', indicadorId: SOC_04, agregacao: 'soma', pilar: 'S', unidade: 'un',
    titulo: 'Mais uma ação no bairro',
    texto: (v: number) => `Você já fez ${numero(v)} ${v === 1 ? 'ação' : 'ações'} no bairro no trimestre.`,
    proximo: (v: number) => Math.round(v) + 1,
    alvoTexto: (a: number) => `${numero(a)} ações no bairro`,
  },
  {
    campo: 'temPoliticaEtica', codigo: 'GOV-01', indicadorId: GOV_01, agregacao: 'soma', pilar: 'G', unidade: 'un',
    titulo: 'Mais uma política interna',
    texto: (v: number) => `Você já publicou ${numero(v)} ${v === 1 ? 'política interna' : 'políticas internas'} no trimestre.`,
    proximo: (v: number) => Math.round(v) + 1,
    alvoTexto: (a: number) => `${numero(a)} políticas internas publicadas`,
  },
] as const;

// 45.5 -> "45,5"
const numero = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

// Os indicadores que "Para ir além" lê, com a regra de cada um (para a tela calcular os valores).
export const INDICADORES_IR_ALEM = IR_ALEM.map(({ codigo, agregacao }) => ({ codigo, agregacao }));

// Até 3 cards "Para ir além". valores: valor de cada indicador no trimestre, por código (null = sem dado).
// temMeta: o indicador já tem meta no trimestre. Os que ainda podem virar meta vêm primeiro.
export function paraIrAlem(
  dados: DadosDiagnostico,
  valores: Record<string, number | null>,
  temMeta: (indicadorId: number) => boolean,
): CardIrAlem[] {
  const cards: CardIrAlem[] = [];
  for (const p of IR_ALEM) {
    const atual = valores[p.codigo];
    if (!dados[p.campo] || atual == null) continue; // só o que a empresa disse que faz E tem dado
    const alvo = p.proximo(atual);
    if (alvo <= atual) continue; // já no máximo (ex.: 100% reciclado): não há passo acima
    cards.push({
      pilar: p.pilar,
      titulo: p.titulo,
      texto: p.texto(atual),
      metaSugerida: meta(p.indicadorId, `chegar a ${p.alvoTexto(alvo)}`, atual, alvo, p.unidade),
    });
  }
  const acompanhado = (c: CardIrAlem) => (temMeta(c.metaSugerida.indicadorId) ? 1 : 0);
  return cards.sort((a, b) => acompanhado(a) - acompanhado(b)).slice(0, 3);
}
