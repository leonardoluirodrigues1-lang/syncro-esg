// Ficha ESG do fornecedor: as respostas que a empresa já tem para o questionário ESG de um cliente.
// Funções puras, sem tela e sem API (testado em frontend/test).
// Só "import type": o teste roda direto no Node, que não resolve imports sem extensão.
// Regra: só dados que existem no Syncro. Sem dado, a resposta é NAO_INFORMADO (nunca inventar).
import type { Acao, DadosPainel, DadosRelatorio } from '../tipos';

export const NAO_INFORMADO = 'Não informado no Syncro';

export interface Pergunta {
  pergunta: string;
  resposta: string;
}

export interface GrupoFicha {
  titulo: string;
  perguntas: Pergunta[];
}

export interface EntradaFicha {
  empresa: DadosRelatorio['empresa'];
  acoes: Acao[]; // lançamentos do trimestre (GET /acoes)
  emissoes: DadosPainel['emissoes']; // energia e CO₂ do trimestre (GET /painel)
}

const PORTES: Record<string, string> = { micro: 'Microempresa', pequena: 'Pequena empresa', media: 'Média empresa' };
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// 4067.2 -> "4.067,2" (pt-BR, até `casas` casas decimais)
const numero = (valor: number, casas = 1) => valor.toLocaleString('pt-BR', { maximumFractionDigits: casas });

// Lançamentos de um indicador no trimestre.
const doIndicador = (acoes: Acao[], codigo: string) => acoes.filter((a) => a.codigo === codigo);
const soma = (lista: Acao[]) => lista.reduce((total, a) => total + Number(a.valor), 0);
// Indicadores mensais (energia, água, %): média dos lançamentos, a mesma conta do sistema. null = sem lançamento.
const media = (lista: Acao[]) => (lista.length === 0 ? null : soma(lista) / lista.length);

// Valor de um indicador no trimestre: soma (pontuais, ex.: ações) ou média dos lançamentos (mensais, ex.: %).
// null = sem lançamento. Também usado no "Para ir além" do Diagnóstico.
export function valorDoIndicador(acoes: Acao[], codigo: string, agregacao: 'soma' | 'media') {
  const lista = doIndicador(acoes, codigo);
  if (lista.length === 0) return null;
  return agregacao === 'soma' ? soma(lista) : media(lista);
}

// Descrições dos lançamentos, sem repetir: "(Doação de pães para a ONG do bairro)".
function descricoes(lista: Acao[]) {
  const textos = [...new Set(lista.map((a) => a.descricao).filter((d): d is string => !!d))];
  return textos.length > 0 ? ` (${textos.join('; ')})` : '';
}

function plural(n: number, singular: string, varios: string) {
  return `${numero(n)} ${n === 1 ? singular : varios}`;
}

export function montarFicha({ empresa, acoes, emissoes }: EntradaFicha): GrupoFicha[] {
  const energia = media(doIndicador(acoes, 'ENE-01'));
  const agua = media(doIndicador(acoes, 'AGU-01'));
  const residuos = media(doIndicador(acoes, 'RES-01'));
  const reciclado = media(doIndicador(acoes, 'RES-02'));
  const treinamento = doIndicador(acoes, 'SOC-01');
  const liderancaFeminina = media(doIndicador(acoes, 'SOC-02'));
  const comunidade = doIndicador(acoes, 'SOC-04');
  const politicas = doIndicador(acoes, 'GOV-01');
  const fornecedores = media(doIndicador(acoes, 'GOV-02'));
  const contasDeLuz = doIndicador(acoes, 'ENE-01').length;
  // Código de conduta/ética: só "Sim" se algum lançamento o nomeia na descrição (nada é deduzido).
  // GOV-02 fica de fora: ele fala do código dos fornecedores, não do da empresa.
  const codigoDeConduta = acoes.find(
    (a) => a.codigo !== 'GOV-02' && /c[oó]digo de (conduta|[eé]tica)/i.test(a.descricao ?? ''),
  );

  // Fator do SIN de cada mês usado no cálculo: "0,0462 tCO₂/MWh (set/2026)".
  const fatores = emissoes.fatores
    .map((f) => `${numero(f.valor, 4)} tCO₂/MWh (${f.mes ? `${MESES[f.mes - 1]}/` : 'anual '}${f.ano})`)
    .join('; ');

  // Resíduos: duas partes; a que faltar diz que não foi informada.
  const respostaResiduos =
    residuos === null && reciclado === null
      ? NAO_INFORMADO
      : [
          residuos === null ? 'quantidade gerada: não informada no Syncro' : `${numero(residuos)} kg por mês (média do trimestre)`,
          reciclado === null ? '% reciclado: não informado no Syncro' : `${numero(reciclado)}% destinados à reciclagem`,
        ].join('; ');

  return [
    {
      titulo: 'Empresa',
      perguntas: [
        { pergunta: 'Razão social / nome', resposta: empresa.nome },
        // 12345678000190 -> 12.345.678/0001-90
        { pergunta: 'CNPJ', resposta: empresa.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') },
        { pergunta: 'Setor', resposta: empresa.setor || NAO_INFORMADO },
        { pergunta: 'Porte', resposta: (empresa.porte && PORTES[empresa.porte]) || NAO_INFORMADO },
      ],
    },
    {
      titulo: 'Ambiental',
      perguntas: [
        {
          pergunta: 'A empresa mede o consumo de energia?',
          resposta:
            energia === null
              ? NAO_INFORMADO
              : `Sim: ${plural(contasDeLuz, 'conta de luz lançada', 'contas de luz lançadas')} no trimestre, média de ${numero(energia, 0)} kWh por mês.`,
        },
        {
          pergunta: 'Calcula emissões de gases de efeito estufa?',
          resposta:
            emissoes.kwh > 0
              ? `Estimativa do Syncro só da energia elétrica (escopo 2): ${numero(emissoes.tco2e, 3)} toneladas de CO₂ no trimestre, com o fator médio do SIN publicado pelo MCTI${fatores ? `: ${fatores}` : ''}. Outras fontes de emissão: não informadas no Syncro.`
              : NAO_INFORMADO,
        },
        {
          pergunta: 'Consumo de água',
          resposta: agua === null ? NAO_INFORMADO : `${numero(agua)} m³ por mês (média do trimestre).`,
        },
        { pergunta: 'Resíduos e % reciclado', resposta: respostaResiduos },
      ],
    },
    {
      titulo: 'Social',
      perguntas: [
        {
          pergunta: 'Horas de treinamento por funcionário',
          resposta: treinamento.length === 0 ? NAO_INFORMADO : `${plural(soma(treinamento), 'hora', 'horas')} no trimestre.`,
        },
        {
          pergunta: 'Mulheres em cargos de liderança (%)',
          resposta: liderancaFeminina === null ? NAO_INFORMADO : `${numero(liderancaFeminina)}%`,
        },
        {
          pergunta: 'Ações na comunidade registradas',
          resposta:
            comunidade.length === 0
              ? NAO_INFORMADO
              : `${plural(soma(comunidade), 'ação', 'ações')} no trimestre${descricoes(comunidade)}.`,
        },
      ],
    },
    {
      titulo: 'Governança',
      perguntas: [
        {
          pergunta: 'Políticas internas publicadas no trimestre',
          resposta: politicas.length === 0 ? NAO_INFORMADO : `${numero(soma(politicas))}${descricoes(politicas)}`,
        },
        {
          pergunta: 'Possui código de conduta ou de ética?',
          // "2025-10-12" -> "12/10/2025" sem usar Date (o fuso não muda o dia)
          resposta: codigoDeConduta
            ? `Sim: "${codigoDeConduta.descricao}" (registrado em ${codigoDeConduta.data_referencia.split('-').reverse().join('/')}).`
            : NAO_INFORMADO,
        },
        {
          pergunta: '% de fornecedores com código de conduta',
          resposta: fornecedores === null ? NAO_INFORMADO : `${numero(fornecedores)}%`,
        },
      ],
    },
  ];
}

// Texto simples para colar no formulário do cliente: um "pergunta: resposta" por linha, grupos separados.
export function fichaEmTexto(titulo: string, grupos: GrupoFicha[]) {
  const blocos = grupos.map(
    (g) => [g.titulo.toUpperCase(), ...g.perguntas.map((p) => `${p.pergunta}: ${p.resposta}`)].join('\n'),
  );
  return [titulo, ...blocos].join('\n\n');
}
