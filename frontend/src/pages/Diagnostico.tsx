import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { api } from '../api';
import Barra from '../components/Barra';
import NumeroSuave from '../components/NumeroSuave';
import CabecalhoPagina from '../components/CabecalhoPagina';
import Folhas from '../components/Folhas';
import Vazio from '../components/Vazio';
import {
  calcularDiagnostico,
  DADOS_VAZIOS,
  EXEMPLO_PADARIA,
  fraseResumo,
  INDICADORES_IR_ALEM,
  paraIrAlem,
  riscosDoClima,
  type DadosDiagnostico,
  type MetaSugerida,
  type Recomendacao,
  TARIFA_MEDIA_KWH,
} from '../diagnostico/calculoDiagnostico';
import { formatarReais, formatarValor, PILARES } from '../formatos';
import type { ContextoLayout } from '../components/Layout';
import { valorDoIndicador } from '../relatorio/fichaFornecedor';
import type { Acao, Meta } from '../tipos';

type Pratica = { campo: keyof DadosDiagnostico; pergunta: string; ajuda: string };

// Perguntas sim/não de cada pilar, na ordem dos pesos do cálculo, e o bloco Clima (fora das notas).
const PERGUNTAS: { pilar: 'E' | 'S' | 'G' | 'clima'; praticas: Pratica[] }[] = [
  {
    pilar: 'E',
    praticas: [
      { campo: 'temColetaSeletiva', pergunta: 'Separa o lixo reciclável?', ajuda: 'Papelão, plástico e lata em lixeiras separadas.' },
      { campo: 'usaEnergiaRenovavel', pergunta: 'Usa energia limpa?', ajuda: 'Placa solar própria ou energia comprada de fonte renovável.' },
      { campo: 'medeConsumoMensal', pergunta: 'Anota o consumo de energia todo mês?', ajuda: 'Olha os kWh da conta de luz e compara com o mês anterior.' },
    ],
  },
  {
    pilar: 'S',
    praticas: [
      { campo: 'temTreinamentoEquipe', pergunta: 'Treina a equipe?', ajuda: 'Curso, palestra ou treino de higiene e segurança no ano.' },
      { campo: 'temAcaoComunidade', pergunta: 'Faz alguma ação no bairro?', ajuda: 'Doação, apoio a escola, evento ou projeto local.' },
      { campo: 'temBeneficiosBemEstar', pergunta: 'Oferece benefícios de bem-estar?', ajuda: 'Vale-refeição, plano de saúde, folga no aniversário...' },
    ],
  },
  {
    pilar: 'G',
    praticas: [
      { campo: 'temPoliticaEtica', pergunta: 'Tem regras de ética por escrito?', ajuda: 'O que pode e o que não pode, para equipe e fornecedores.' },
      { campo: 'temResponsavelEsg', pergunta: 'Alguém cuida do ESG?', ajuda: 'Uma pessoa responsável por acompanhar as metas.' },
      { campo: 'publicaRelatorioAnual', pergunta: 'Mostra os resultados uma vez por ano?', ajuda: 'Relatório para clientes, banco ou fornecedores.' },
    ],
  },
  {
    pilar: 'clima',
    praticas: [
      { campo: 'sofreuEnchente', pergunta: 'Enchente, alagamento ou tempestade já atrapalhou a empresa?', ajuda: 'Água entrando na loja, estoque perdido, rua fechada.' },
      { campo: 'sofreuCalor', pergunta: 'Calor forte já afetou a produção, os produtos ou a equipe?', ajuda: 'Produto estragando, equipe passando mal, máquina parando.' },
      { campo: 'sofreuFaltaAguaEnergia', pergunta: 'Falta de água ou de energia já parou a empresa?', ajuda: 'Horas ou dias sem poder produzir ou atender.' },
    ],
  },
];

const TODAS_AS_PERGUNTAS = PERGUNTAS.flatMap((bloco) => bloco.praticas.map((p) => p.campo));

const inteiro = (n: number) => String(Math.round(n));

// "Transformar em meta" de uma recomendação, com o resultado logo abaixo (sucesso ou erro da API).
function BotaoMeta(props: {
  titulo: string;
  meta: MetaSugerida;
  criadaPor: string | undefined; // título da recomendação que já criou meta neste indicador
  enviando: boolean;
  erro: string;
  aoCriar: (titulo: string, meta: MetaSugerida) => void;
}) {
  const { titulo, meta, criadaPor, enviando, erro, aoCriar } = props;
  const criadaAqui = criadaPor === titulo;
  return (
    <div className="botao-meta">
      <button
        type="button"
        className="botao"
        disabled={!!criadaPor || enviando}
        onClick={() => aoCriar(titulo, meta)}
      >
        {criadaAqui ? 'Meta criada ✓' : criadaPor ? 'Já há meta deste indicador' : enviando ? 'Criando…' : 'Transformar em meta'}
      </button>
      {criadaAqui && (
        <p className="mensagem-sucesso" role="status">
          Meta criada no trimestre atual. <Link to="/painel">Ver no painel</Link>
        </p>
      )}
      {erro && (
        <p className="mensagem-erro" role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}


// Etapas do fluxo guiado. 0 = tela de abertura (fora da barra de progresso).
const ETAPAS = ['Sua empresa', 'Práticas', 'Resultado'];

// Começa com a energia vazia (NaN) para o campo não aparecer com um "0" que atrapalha a digitação.
const INICIO: DadosDiagnostico = { ...DADOS_VAZIOS, energiaKwhMes: NaN };

// Recomendações que ainda podem virar meta vêm antes das que já estão em acompanhamento (sort estável).
function ordenarDisponiveisPrimeiro(lista: Recomendacao[], emAcompanhamento: (indicadorId: number) => boolean) {
  const acompanhada = (rec: Recomendacao) => (rec.metaSugerida && emAcompanhamento(rec.metaSugerida.indicadorId) ? 1 : 0);
  return [...lista].sort((a, b) => acompanhada(a) - acompanhada(b));
}

// "Mandar 30% do lixo..." -> "mandar 30% do lixo...", para caber no meio da frase "Meta: ...".
const minuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);

export default function Diagnostico() {
  const [etapa, setEtapa] = useState(0);
  const [direcao, setDirecao] = useState<'avanca' | 'volta'>('avanca'); // define o lado do deslize entre passos
  const [dados, setDados] = useState<DadosDiagnostico>(INICIO);
  // Perguntas do passo 2 já respondidas: começam todas sem resposta (nem Sim nem Não marcado).
  const [respondidas, setRespondidas] = useState<Set<keyof DadosDiagnostico>>(new Set());
  const r = calcularDiagnostico(dados); // recalcula a cada alteração: não há botão "calcular"
  const { podeEditar } = useOutletContext<ContextoLayout>();
  // Metas criadas nesta visita: indicador -> título da recomendação que criou.
  // O backend aceita uma meta por indicador no trimestre, então o indicador é a chave.
  const [criadas, setCriadas] = useState<Record<number, string>>({});
  const [enviando, setEnviando] = useState('');
  const [erro, setErro] = useState({ titulo: '', mensagem: '' });
  // Indicadores que já têm meta no trimestre atual (GET /metas, o mesmo da tela Metas).
  const [comMeta, setComMeta] = useState<Set<number>>(new Set());
  // Lançamentos do trimestre atual (GET /acoes), para o "Para ir além". Sem dados, a seção não aparece.
  const [acoes, setAcoes] = useState<Acao[]>([]);

  // Ao abrir o resultado, busca as metas e os lançamentos do trimestre. Se falhar, segue sem essa informação:
  // o backend continua recusando meta repetida, com mensagem clara.
  useEffect(() => {
    if (etapa !== 3) return;
    api<Meta[]>('/metas')
      .then((metas) => setComMeta(new Set(metas.map((m) => m.indicador_id))))
      .catch(() => {});
    api<Acao[]>('/acoes')
      .then(setAcoes)
      .catch(() => {});
  }, [etapa]);

  // Meta que já existia antes desta visita (as criadas agora mostram "Meta criada ✓" no próprio botão).
  const emAcompanhamento = (indicadorId: number) => comMeta.has(indicadorId) && !criadas[indicadorId];
  const tituloEtapa = useRef<HTMLHeadingElement>(null);
  const campoEnergia = useRef<HTMLInputElement>(null);
  const [erroEnergia, setErroEnergia] = useState(false); // tentou avançar sem informar a energia

  // A cada troca de etapa: volta ao topo e leva o foco ao título (o leitor de tela anuncia a etapa nova).
  useEffect(() => {
    window.scrollTo(0, 0);
    tituloEtapa.current?.focus();
  }, [etapa]);

  // Usa o POST /metas que a tela Metas já usa: sem periodoId, a meta vale para o trimestre atual
  // (empresa e usuário vêm do token). O backend não tem título nem prazo: o prazo é o fim do trimestre.
  async function criarMeta(titulo: string, meta: MetaSugerida) {
    setEnviando(titulo);
    setErro({ titulo: '', mensagem: '' });
    try {
      await api('/metas', {
        metodo: 'POST',
        corpo: { indicadorId: meta.indicadorId, valorBase: meta.valorBase, valorAlvo: meta.valorAlvo },
      });
      setCriadas((c) => ({ ...c, [meta.indicadorId]: titulo }));
    } catch (e) {
      setErro({ titulo, mensagem: (e as Error).message });
    } finally {
      setEnviando('');
    }
  }

  function alterar<C extends keyof DadosDiagnostico>(campo: C, valor: DadosDiagnostico[C]) {
    setDados((d) => ({ ...d, [campo]: valor }));
  }

  // Campo vazio vira NaN e aparece vazio; o cálculo trata NaN como o mínimo.
  const numero = (campo: 'energiaKwhMes' | 'funcionarios' | 'tarifaKwh') => ({
    value: Number.isNaN(dados[campo]) ? '' : dados[campo],
    onChange: (e: ChangeEvent<HTMLInputElement>) => alterar(campo, e.target.valueAsNumber),
  });

  function irPara(nova: number) {
    setDirecao(nova > etapa ? 'avanca' : 'volta');
    setEtapa(nova);
  }

  function responder(campo: keyof DadosDiagnostico, valor: boolean) {
    alterar(campo, valor);
    setRespondidas((r) => new Set(r).add(campo));
  }

  function usarExemplo() {
    setDados(EXEMPLO_PADARIA);
    setRespondidas(new Set(TODAS_AS_PERGUNTAS));
    irPara(3);
  }

  function refazer() {
    setDados(INICIO);
    setRespondidas(new Set());
    irPara(1);
  }

  // "Para ir além": valor atual de cada indicador, com a mesma conta da Ficha do fornecedor.
  const valoresDoTrimestre = Object.fromEntries(
    INDICADORES_IR_ALEM.map((i) => [i.codigo, valorDoIndicador(acoes, i.codigo, i.agregacao)]),
  );
  const irAlem = paraIrAlem(dados, valoresDoTrimestre, emAcompanhamento);

  const pilares = [
    { ...PILARES.E, score: r.scores.ambiental },
    { ...PILARES.S, score: r.scores.social },
    { ...PILARES.G, score: r.scores.governanca },
  ];

  // Título e subtítulo iguais em todas as telas do Diagnóstico, inclusive na abertura.
  const cabecalho = (
    <CabecalhoPagina titulo="Diagnóstico Rápido" descricao="Três passos: sua empresa, suas práticas e o que fazer primeiro." />
  );

  const rodape = (
    <p className="texto-suave rodape-diagnostico">
      Estimativa com a média de emissão da rede elétrica do país (fator do SIN de set/2026, MCTI). Diagnóstico
      preliminar, não substitui um inventário oficial de emissões.
    </p>
  );

  // Tela de abertura: uma frase, uma linha e dois caminhos.
  if (etapa === 0) {
    return (
      <div className="pagina-diagnostico">
        {cabecalho}
        <section className="cartao abertura-diagnostico">
          <Folhas lugar="diagnostico" />
          <h2 ref={tituloEtapa} tabIndex={-1}>
            Descubra em 1 minuto onde sua empresa está no ESG
          </h2>
          <p className="texto-suave">Responda algumas perguntas simples e veja o que fazer primeiro.</p>
          <div className="botoes">
            <button type="button" className="botao botao-grande" onClick={() => irPara(1)}>
              Começar
            </button>
            <button type="button" className="botao botao-secundario botao-grande" onClick={usarExemplo}>
              Usar exemplo de uma padaria
            </button>
          </div>
        </section>
        {rodape}
      </div>
    );
  }

  // Uma coluna só (.pagina-diagnostico): cabeçalho, barra de passos, conteúdo e aviso com a mesma largura.
  return (
    <div className="pagina-diagnostico">
      {cabecalho}

      {/* Barra de progresso: a etapa atual leva aria-current para o leitor de tela. */}
      <ol className="passos-diagnostico" aria-label="Etapas do diagnóstico">
        {ETAPAS.map((nome, i) => (
          <li
            key={nome}
            className={i + 1 === etapa ? 'passo-atual' : i + 1 < etapa ? 'passo-feito' : undefined}
            aria-current={i + 1 === etapa ? 'step' : undefined}
          >
            <span className="passo-numero" aria-hidden="true">
              {i + 1 < etapa ? '✓' : i + 1}
            </span>
            {nome}
          </li>
        ))}
      </ol>

      <div key={etapa} className={`troca-passo passo-${direcao}`}>
      {etapa === 1 && (
        <form
          className="cartao formulario etapa-diagnostico campos-grandes"
          onSubmit={(e) => {
            e.preventDefault();
            // A energia é a base do CO₂ e da meta de energia: sem ela (vazia ou zero), não avança.
            if (!(dados.energiaKwhMes > 0)) {
              setErroEnergia(true);
              campoEnergia.current?.focus();
              return;
            }
            irPara(2);
          }}
        >
          <h2 ref={tituloEtapa} tabIndex={-1}>
            Sua empresa
          </h2>
          <label>
            Quanta energia a empresa gasta por mês? (kWh)
            <input
              ref={campoEnergia}
              type="number"
              min={0}
              step={10}
              inputMode="decimal"
              placeholder="ex.: 1800"
              aria-invalid={erroEnergia}
              aria-describedby={erroEnergia ? 'erro-energia' : undefined}
              {...numero('energiaKwhMes')}
            />
            <span className="dica-campo">Está na sua conta de luz, no campo "consumo".</span>
            {erroEnergia && !(dados.energiaKwhMes > 0) && (
              <span id="erro-energia" className="erro-campo" role="alert">
                Informe o consumo de energia do mês (maior que zero) para continuar.
              </span>
            )}
          </label>
          <label>
            Quantas pessoas trabalham na empresa?
            <input type="number" min={1} step={1} inputMode="numeric" {...numero('funcionarios')} />
            <span className="dica-campo">Contando o dono.</span>
          </label>
          <label>
            Quanto custa cada kWh? (R$)
            <input type="number" min={0} step={0.01} inputMode="decimal" {...numero('tarifaKwh')} />
            <span className="dica-campo">Já deixamos {formatarReais(TARIFA_MEDIA_KWH, 2)}, a média. Se souber o seu, troque.</span>
          </label>
          <div className="botoes navegacao-etapas">
            <button type="button" className="botao botao-secundario" onClick={() => irPara(0)}>
              Voltar
            </button>
            <button type="submit" className="botao">
              Avançar
            </button>
          </div>
        </form>
      )}

      {etapa === 2 && (
        <form
          className="cartao formulario etapa-diagnostico"
          onSubmit={(e) => {
            e.preventDefault();
            irPara(3);
          }}
        >
          <h2 ref={tituloEtapa} tabIndex={-1}>
            Práticas
          </h2>
          <p className="texto-suave">Responda Sim para o que a empresa já faz hoje e Não para o resto. No bloco Clima, Sim é o que já aconteceu.</p>
          {PERGUNTAS.map(({ pilar, praticas }) => (
            <fieldset key={pilar} className="bloco-perguntas">
              {pilar === 'clima' ? (
                <legend>Clima</legend>
              ) : (
                <legend style={{ color: PILARES[pilar].texto }}>{PILARES[pilar].nome}</legend>
              )}
              {praticas.map((p) => (
                <div key={p.campo} className="pergunta-sim-nao">
                  <div>
                    <span id={`pergunta-${p.campo}`} className="pergunta">
                      {p.pergunta}
                    </span>
                    <span className="dica-campo bloco">{p.ajuda}</span>
                  </div>
                  {/* Dois botões grandes; aria-pressed diz ao leitor de tela qual está escolhido. */}
                  <div className="sim-nao" role="group" aria-labelledby={`pergunta-${p.campo}`}>
                    <button
                      type="button"
                      aria-pressed={respondidas.has(p.campo) && dados[p.campo] === true}
                      onClick={() => responder(p.campo, true)}
                    >
                      Sim
                    </button>
                    <button
                      type="button"
                      aria-pressed={respondidas.has(p.campo) && dados[p.campo] === false}
                      onClick={() => responder(p.campo, false)}
                    >
                      Não
                    </button>
                  </div>
                </div>
              ))}
            </fieldset>
          ))}
          <div className="botoes navegacao-etapas">
            <button type="button" className="botao botao-secundario" onClick={() => irPara(1)}>
              Voltar
            </button>
            {/* Só libera com as 12 respondidas; o contador diz quanto falta (e o leitor de tela anuncia). */}
            <span className="contador-respostas" aria-live="polite">
              {respondidas.size} de {TODAS_AS_PERGUNTAS.length} respondidas
            </span>
            <button type="submit" className="botao" disabled={respondidas.size < TODAS_AS_PERGUNTAS.length}>
              Ver resultado
            </button>
          </div>
        </form>
      )}

      {etapa === 3 && (
        <div className="resultado-diagnostico">
          <div className="linha-frase-resumo">
            <h2 ref={tituloEtapa} tabIndex={-1} className="frase-resumo">
              {fraseResumo(r.scores)}
            </h2>
            <Folhas lugar="diagnostico" />
          </div>

          <section className="grade-scores" aria-label="Notas">
            <div className="cartao cartao-score-geral">
              <Folhas lugar="score" tom="claro" />
              <span className="rotulo">Score ESG geral</span>
              <strong className="score-grande">
                <NumeroSuave valor={r.scores.geral} formatar={inteiro} />
              </strong>
            </div>
            {pilares.map((p) => (
              <div className="cartao" key={p.nome}>
                <span className="rotulo" style={{ color: p.texto }}>
                  {p.nome}
                </span>
                <strong className="score-medio">
                  <NumeroSuave valor={p.score} formatar={inteiro} />
                </strong>
                <Barra fracao={p.score / 100} cor={p.cor} />
              </div>
            ))}
          </section>
          {/* Duas notas diferentes: esta é a prévia pelas respostas; a do Painel vem das metas e lançamentos. */}
          <p className="nota nota-previa">
            Prévia pelas suas respostas. A nota oficial do Painel vem do progresso das metas e dos lançamentos.{' '}
            <Link to="/painel">Ver nota no Painel</Link>
          </p>

          <section className="grade-duas-colunas grade-simulador">
            <div className="cartao simulador">
              <h2>E se…?</h2>
              <label>
                Reduzir a energia em {dados.reducaoEnergiaPercent}%
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={5}
                  value={dados.reducaoEnergiaPercent}
                  aria-valuetext={`${dados.reducaoEnergiaPercent}% de redução`}
                  onChange={(e) => alterar('reducaoEnergiaPercent', Number(e.target.value))}
                />
              </label>
              <div className="numeros-lado-a-lado">
                <span>
                  <span className="rotulo">CO₂ evitado/ano</span>
                  <strong className="score-medio">
                    <NumeroSuave valor={r.co2EvitadoKgAno} formatar={(n) => formatarValor(n, 'kg')} />
                  </strong>{' '}
                  kg
                </span>
                <span>
                  <span className="rotulo">Economia/ano</span>
                  <strong className="score-medio">
                    <NumeroSuave valor={r.economiaReaisAno} formatar={formatarReais} />
                  </strong>
                </span>
                <span>
                  <span className="rotulo" style={{ color: PILARES.E.texto }}>
                    Ambiental
                  </span>
                  <strong className="score-medio">
                    <NumeroSuave valor={r.scores.ambiental} formatar={inteiro} />
                  </strong>
                </span>
              </div>
              <p className="texto-suave">Planejar reduzir pelo menos 10% já soma 25 pontos no Ambiental.</p>
            </div>

            <div className="cartao">
              <h2>
                CO<sub>2</sub> da conta de luz
              </h2>
              <p className="numeros-lado-a-lado">
                <span>
                  <strong className="score-medio">
                    <NumeroSuave valor={r.co2KgMes} formatar={(n) => formatarValor(n, 'kg')} />
                  </strong>{' '}
                  kg/mês
                </span>
                <span>
                  <strong className="score-medio">
                    <NumeroSuave valor={r.co2KgAno / 1000} formatar={(n) => formatarValor(n, 'tCO₂e')} />
                  </strong>{' '}
                  toneladas/ano
                </span>
              </p>
              <p className="texto-suave">
                {formatarValor(r.energiaPorFuncionario, 'kWh')} kWh por pessoa por mês.
              </p>
            </div>
          </section>

          <section aria-labelledby="titulo-prioridades" className="secao-resultado">
            <h2 id="titulo-prioridades" className="titulo-secao">O que fazer primeiro</h2>
            <p className="texto-suave subtitulo-secao">O que falta fazer, começando pelo pilar com a nota mais baixa.</p>
            {r.recomendacoes.length === 0 && <Vazio>Nenhuma recomendação: todas as práticas estão em dia.</Vazio>}
            <ol className="lista-prioridades">
              {ordenarDisponiveisPrimeiro(r.recomendacoes, emAcompanhamento).map((rec, i) => (
                <li key={rec.titulo} className="cartao cartao-prioridade"
                  style={{ borderLeftColor: PILARES[rec.pilar].cor, animationDelay: `${i * 60}ms` }}
                >
                  <div className="prioridade-texto">
                    <div className="prioridade-topo">
                      <span className="prioridade-numero">Prioridade {i + 1}</span>
                      <span className="etiqueta-pilar" style={{ color: PILARES[rec.pilar].texto, borderColor: PILARES[rec.pilar].cor }}>
                        {PILARES[rec.pilar].nome}
                      </span>
                    </div>
                    <h3>{rec.titulo}</h3>
                    <p className="texto-suave">{rec.porque}</p>
                    {rec.metaSugerida ? (
                      <p className="meta-linha">
                        <strong>Meta:</strong> {minuscula(rec.metaSugerida.titulo)} até o fim do trimestre (
                        {formatarValor(rec.metaSugerida.valorBase)} → {formatarValor(rec.metaSugerida.valorAlvo)}{' '}
                        {rec.metaSugerida.unidade})
                      </p>
                    ) : (
                      // Sem indicador no catálogo: vira um lançamento em Registrar ações, com a descrição já escrita.
                      <p className="meta-linha">Prática: registre como ação quando implementar.</p>
                    )}
                  </div>

                  {/* Ação à direita do cartão (no celular, embaixo). */}
                  <div className="prioridade-acao">
                    {!rec.metaSugerida && podeEditar && (
                      <Link
                        className="botao"
                        to="/acoes"
                        state={{ descricao: `${PILARES[rec.pilar].nome}: ${rec.titulo}` }}
                      >
                        Registrar ação
                      </Link>
                    )}
                    {rec.metaSugerida && emAcompanhamento(rec.metaSugerida.indicadorId) && (
                      <p className="mensagem-sucesso">
                        Já em acompanhamento ✓ <Link to="/painel">Ver no painel</Link>
                      </p>
                    )}
                    {rec.metaSugerida && !emAcompanhamento(rec.metaSugerida.indicadorId) && podeEditar && (
                      <BotaoMeta
                        titulo={rec.titulo}
                        meta={rec.metaSugerida}
                        criadaPor={criadas[rec.metaSugerida.indicadorId]}
                        enviando={enviando === rec.titulo}
                        erro={erro.titulo === rec.titulo ? erro.mensagem : ''}
                        aoCriar={criarMeta}
                      />
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Para ir além: o que a empresa já faz (Sim + dado no trimestre) vira o próximo passo. */}
          {irAlem.length > 0 && (
            <section aria-labelledby="titulo-ir-alem" className="secao-resultado">
              <h2 id="titulo-ir-alem" className="titulo-secao">Para ir além</h2>
              <p className="texto-suave subtitulo-secao">O que a empresa já faz, com um próximo passo para virar meta.</p>
              <ul className="lista-prioridades">
                {irAlem.map((card) => (
                  <li key={card.titulo} className="cartao cartao-prioridade" style={{ borderLeftColor: PILARES[card.pilar].cor }}>
                    <div className="prioridade-texto">
                      <h3>{card.titulo}</h3>
                      <p className="texto-suave">{card.texto}</p>
                      <p className="meta-linha">
                        <strong>Meta:</strong> {card.metaSugerida.titulo} até o fim do trimestre (
                        {formatarValor(card.metaSugerida.valorBase)} → {formatarValor(card.metaSugerida.valorAlvo)}{' '}
                        {card.metaSugerida.unidade})
                      </p>
                    </div>
                    <div className="prioridade-acao">
                      {emAcompanhamento(card.metaSugerida.indicadorId) ? (
                        <p className="mensagem-sucesso">
                          Já em acompanhamento ✓ <Link to="/painel">Ver no painel</Link>
                        </p>
                      ) : (
                        podeEditar && (
                          <BotaoMeta
                            titulo={card.titulo}
                            meta={card.metaSugerida}
                            criadaPor={criadas[card.metaSugerida.indicadorId]}
                            enviando={enviando === card.titulo}
                            erro={erro.titulo === card.titulo ? erro.mensagem : ''}
                            aoCriar={criarMeta}
                          />
                        )
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Riscos do clima: vêm das 3 perguntas do bloco Clima e não mudam as notas. */}
          <section aria-labelledby="titulo-clima" className="secao-resultado">
            <h2 id="titulo-clima" className="titulo-secao">Riscos do clima</h2>
            <p className="texto-suave subtitulo-secao">
              A maioria das pequenas empresas já sentiu algum evento extremo, mas poucas se preparam.
            </p>
            {riscosDoClima(dados).length === 0 ? (
              <Vazio>Nenhum impacto do clima relatado. Vale revisar uma vez por ano.</Vazio>
            ) : (
              <ul className="lista-prioridades">
                {riscosDoClima(dados).map((risco) => (
                  <li key={risco.titulo} className="cartao cartao-prioridade cartao-clima">
                    <div className="prioridade-texto">
                      <h3>{risco.titulo}</h3>
                      <p className="texto-suave">{risco.prevencao}</p>
                    </div>
                    <div className="prioridade-acao">
                      {/* Mesmo fluxo das práticas: abre Registrar ações com a descrição já escrita. */}
                      {podeEditar && (
                        <Link className="botao" to="/acoes" state={{ descricao: `Clima: ${risco.prevencao}` }}>
                          Registrar ação
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>


          <div className="botoes navegacao-etapas">
            <button type="button" className="botao botao-secundario" onClick={() => irPara(2)}>
              Voltar
            </button>
            <button type="button" className="botao-link" onClick={refazer}>
              Refazer diagnóstico
            </button>
          </div>
        </div>
      )}

      </div>

      {rodape}
    </div>
  );
}
