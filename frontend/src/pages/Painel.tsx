import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, comPeriodo } from '../api';
import Ajuda from '../components/Ajuda';
import Barra, { LegendaHoje } from '../components/Barra';
import SeletorPeriodo from '../components/SeletorPeriodo';
import AlertaFechavel from '../components/AlertaFechavel';
import CabecalhoPagina from '../components/CabecalhoPagina';
import type { ContextoLayout } from '../components/Layout';
import Folhas from '../components/Folhas';
import NumeroSuave from '../components/NumeroSuave';
import PrimeirosPassos from '../components/PrimeirosPassos';
import Vazio from '../components/Vazio';
import SeloStatus from '../components/SeloStatus';
import { ENE_01, TARIFA_MEDIA_KWH } from '../diagnostico/calculoDiagnostico';
import { emAndamento, formatarReais, formatarValor, hojeIso, PILARES } from '../formatos';
import { diferencaDeEnergia, kwhPorMes, lancouEnergiaNoMes, mesAnterior } from '../painel/energia';
import type { Acao, DadosPainel, Meta, Periodo } from '../tipos';

const inteiro = (n: number) => String(Math.round(n));
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DESCRICAO =
  'Resumo do desempenho ESG da empresa no trimestre: notas, metas e emissões. Escolha o trimestre ao lado para comparar.';

// "Subiu 16 desde o 3º tri": no card "Score geral por trimestre" (só quando há trimestre anterior).
function textoVariacao(nota: number, anterior: number, nomeAnterior: string) {
  const d = Math.round(nota - anterior);
  return d > 0 ? `Subiu ${d} desde o ${nomeAnterior}` : d < 0 ? `Caiu ${-d} desde o ${nomeAnterior}` : `Igual ao ${nomeAnterior}`;
}

// Faixa abaixo das notas: um só alerta, as metas que pedem ação (ou que está tudo em dia).
function Resumo({ metas }: { metas: Meta[] }) {
  // Trimestre em andamento: metas em risco ou atenção. Encerrado: o status já é final (Atingida / Não atingida).
  const andamento = metas.some(emAndamento);
  const pendentes = metas.filter((m) => (andamento ? m.status === 'em_risco' || m.status === 'atencao' : m.status === 'nao_atingida'));
  const classe = pendentes.some((m) => m.status !== 'atencao') ? 'resumo-risco' : 'resumo-atencao';
  const n = pendentes.length;
  if (metas.length === 0) return null; // sem metas, o painel mostra a chamada para o Diagnóstico
  return (
    <AlertaFechavel className="resumo-painel" role="status" aria-label="Situação das metas">
      {n > 0 ? (
        <span className={classe}>
          {andamento
            ? n === 1 ? '1 meta precisa de atenção' : `${n} metas precisam de atenção`
            : n === 1 ? '1 meta não atingida' : `${n} metas não atingidas`}{' '}
          <Link to="/metas">Ver metas</Link>
        </span>
      ) : (
        <span className="resumo-ok">{andamento ? 'Todas as metas no prazo' : 'Todas as metas atingidas'}</span>
      )}
    </AlertaFechavel>
  );
}

// "283 kWh por mês a menos que no 3º tri ≈ R$ 226": a conta de luz do trimestre contra a do anterior.
// Compara a média por mês (o trimestre em andamento ainda não tem os 3 meses), lida do GET /acoes.
// Sem trimestre anterior, ou sem conta de luz lançada em um dos dois, não mostra nada.
function ComparacaoEnergia({ periodoId, anterior }: { periodoId: string; anterior: Periodo | undefined }) {
  const [medias, setMedias] = useState<(number | null)[]>([]);

  useEffect(() => {
    setMedias([]);
    if (!anterior) return;
    let atual = true; // ignora a resposta se o trimestre mudar antes de ela chegar
    Promise.all([periodoId, anterior.id].map((id) => api<Acao[]>(comPeriodo('/acoes', id)).then(kwhPorMes)))
      .then((lista) => atual && setMedias(lista))
      .catch(() => {}); // é um complemento: se falhar, o card fica só com as emissões
    return () => {
      atual = false;
    };
  }, [periodoId, anterior]);

  const [agora, antes] = medias;
  if (!anterior || agora == null || antes == null) return null;
  const { kwh, reais } = diferencaDeEnergia(agora, antes, TARIFA_MEDIA_KWH);
  const nome = anterior.nome.replace(/ \d{4}$/, ''); // "3º tri 2026" -> "3º tri"
  return (
    <p className="comparacao-energia">
      {kwh === 0
        ? `Mesmo consumo por mês que no ${nome}`
        : `${formatarValor(Math.abs(kwh), 'kWh')} kWh por mês a ${kwh < 0 ? 'menos' : 'mais'} que no ${nome} ≈ ${formatarReais(Math.abs(reais))}`}
      <small className="nota">estimativa com tarifa média de {formatarReais(TARIFA_MEDIA_KWH, 2)}/kWh</small>
    </p>
  );
}

// Lembrete: falta a conta de luz do mês passado (conta pelo dia de hoje, não pelo trimestre escolhido).
// Lê os lançamentos do trimestre daquele mês (GET /acoes). Só para quem pode registrar.
function LembreteContaDeLuz({ periodos }: { periodos: Periodo[] }) {
  const { podeEditar } = useOutletContext<ContextoLayout>();
  const mes = mesAnterior(hojeIso()); // "2026-11"
  const primeiroDia = `${mes}-01`;
  const periodo = periodos.find((p) => p.data_inicio <= primeiroDia && primeiroDia <= p.data_fim);
  const [falta, setFalta] = useState(false);

  useEffect(() => {
    // Sem trimestre para aquele mês, a empresa não lançou nada nele.
    if (!periodo) {
      setFalta(true);
      return;
    }
    api<Acao[]>(comPeriodo('/acoes', periodo.id))
      .then((acoes) => setFalta(!lancouEnergiaNoMes(acoes, mes)))
      .catch(() => {}); // é só um lembrete: se falhar, não aparece
  }, [periodo, mes]);

  if (!podeEditar || !falta) return null;
  const nomeDoMes = new Date(`${primeiroDia}T12:00`).toLocaleDateString('pt-BR', { month: 'long' }); // "novembro"
  return (
    <AlertaFechavel className="lembrete-luz" role="status">
      <span>Você ainda não lançou a conta de luz de {nomeDoMes}.</span>
      {/* Abre Registrar ações com a energia escolhida e a data no dia 1 daquele mês. */}
      <Link className="botao" to="/acoes" state={{ indicadorId: ENE_01, data: primeiroDia }}>
        Lançar agora
      </Link>
    </AlertaFechavel>
  );
}

// Enquanto o painel carrega: blocos cinza no formato dos cards, sem animação.
function EsqueletoPainel() {
  const bloco = (classe: string) => <span className={`esqueleto ${classe}`} />;
  return (
    <>
      <CabecalhoPagina titulo="Painel" descricao={DESCRICAO} />
      <div aria-busy="true">
        <p className="visualmente-oculto" role="status">
          Carregando o painel...
        </p>
        <section className="grade-scores" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <div className="cartao" key={i}>
              {bloco('esqueleto-rotulo')}
              {bloco('esqueleto-numero')}
              {bloco('esqueleto-linha')}
            </div>
          ))}
        </section>
        <section className="grade-duas-colunas grade-painel" aria-hidden="true">
          <div className="cartao coluna">
            {bloco('esqueleto-titulo')}
            {[0, 1, 2, 3].map((i) => (
              <div className="coluna esqueleto-meta" key={i}>
                {bloco('esqueleto-linha')}
                {bloco('esqueleto-linha curta')}
              </div>
            ))}
          </div>
          <div className="coluna">
            <div className="cartao coluna">
              {bloco('esqueleto-titulo')}
              {bloco('esqueleto-numero')}
              {bloco('esqueleto-linha')}
            </div>
            <div className="cartao coluna">
              {bloco('esqueleto-titulo')}
              {bloco('esqueleto-grafico')}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}

export default function Painel() {
  const [periodoId, setPeriodoId] = useState(''); // vazio = trimestre atual
  const [dados, setDados] = useState<DadosPainel | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    api<DadosPainel>(comPeriodo('/painel', periodoId))
      .then(setDados)
      .catch((e) => setErro(e.message));
  }, [periodoId]);

  if (erro) return <p className="mensagem-erro">{erro}</p>;
  if (!dados) return <EsqueletoPainel />;

  const { scores } = dados;
  // O histórico vem em ordem de data e inclui o trimestre escolhido.
  const posicao = dados.historico.findIndex((h) => h.nome === scores.nome);
  const anterior = posicao > 0 ? dados.historico[posicao - 1] : undefined;
  const nomeAnterior = anterior?.nome.replace(/ \d{4}$/, '') ?? ''; // "3º tri 2026" -> "3º tri"
  // Trimestre imediatamente antes do escolhido (o mais recente que termina antes de ele começar).
  const periodoAnterior = dados.periodos
    .filter((p) => p.data_fim < dados.periodo.data_inicio)
    .sort((a, b) => b.data_inicio.localeCompare(a.data_inicio))[0];
  const pilares = [
    { ...PILARES.E, score: scores.ambiental },
    { ...PILARES.S, score: scores.social },
    { ...PILARES.G, score: scores.governanca },
  ];

  return (
    <>
      <CabecalhoPagina titulo="Painel" descricao={DESCRICAO}>
        <Folhas lugar="cabecalho" />
        <SeletorPeriodo periodos={dados.periodos} valor={dados.periodo.id} aoMudar={setPeriodoId} />
      </CabecalhoPagina>

      <section className="grade-scores">
        <div className="cartao cartao-score-geral">
          <Folhas lugar="score" tom="claro" />
          <span className="rotulo">Score ESG geral</span>
          <strong className="score-grande">
            <NumeroSuave valor={scores.geral} formatar={inteiro} />
          </strong>
          <Link className="link-discreto" to="/relatorio#como-calculamos">
            Como calculamos
          </Link>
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

      {/* Logo abaixo das notas, um só alerta: metas que pedem ação (ou que está tudo no prazo). */}
      <Resumo metas={dados.metas} />
      <LembreteContaDeLuz periodos={dados.periodos} />
      {dados.metas.length === 0 && (
        <section className="cartao chamada-diagnostico">
          <h2>Comece pelo Diagnóstico Rápido</h2>
          <p className="texto-suave">
            Responda 12 perguntas, veja as notas E, S e G na hora e transforme as recomendações em metas com um clique.
          </p>
          <Link className="botao" to="/diagnostico">
            Fazer o diagnóstico
          </Link>
        </section>
      )}
      <PrimeirosPassos passos={dados.primeirosPassos} />

      <section className="grade-duas-colunas grade-painel">
        <div className="cartao">
          <h2>Metas do trimestre</h2>
          {dados.metas.length === 0 && <Vazio>Nenhuma meta cadastrada neste trimestre.</Vazio>}
          {dados.metas.some(emAndamento) && <LegendaHoje />}
          <ul className="lista-metas">
            {dados.metas.map((m) => (
              <li key={m.id}>
                <div className="linha-meta">
                  <span>{m.indicador}</span>
                  <SeloStatus status={m.status} />
                </div>
                <Barra fracao={m.progresso} cor={PILARES[m.pilar].cor} hoje={emAndamento(m) ? m.ritmo_esperado : undefined} />
              </li>
            ))}
          </ul>
        </div>

        <div className="coluna">
          <div className="cartao">
            {/* Linguagem do dono da empresa no título; o termo técnico fica pequeno, como detalhe. */}
            <h2>
              Emissões da conta de luz <small className="referencia">escopo 2</small>
            </h2>
            <strong className="score-medio">{formatarValor(dados.emissoes.tco2e, 'tCO₂e')}</strong>{' '}
            <span title="tCO₂e: toneladas de CO₂ equivalente">toneladas de CO₂</span>
            <p className="texto-suave">a partir da energia elétrica do trimestre</p>
            <ComparacaoEnergia periodoId={dados.periodo.id} anterior={periodoAnterior} />
            <details className="recolhivel">
              <summary>
                Ver detalhes<span className="visualmente-oculto"> das emissões</span>
              </summary>
              {/* Detalhe a um clique: explicação, kWh, fator do SIN e metodologia ficam dentro do "?". */}
              <Ajuda pergunta="Como as emissões são calculadas?">
              <p>
                É o CO₂ que a geração da energia da sua conta de luz soltou no ar (no termo técnico, escopo 2).
                Multiplicamos os kWh lançados pelo fator de emissão do SIN (Sistema Interligado Nacional, a rede
                elétrica do país) do mês, publicado pelo MCTI (Ministério da Ciência, Tecnologia e Inovação).
              </p>
              <p>
                Toneladas de CO₂ equivalente (tCO₂e), calculadas a partir de {formatarValor(dados.emissoes.kwh, 'kWh')} kWh de energia elétrica lançados no trimestre.
              </p>
              {dados.emissoes.fatores.length > 0 && (
                <p>
                  Fator do SIN (Sistema Interligado Nacional) usado:{' '}
                  {dados.emissoes.fatores
                    .map((f) => `${formatarValor(f.valor, 'tCO₂/MWh')} tCO₂/MWh (${f.mes ? `${MESES[f.mes - 1]}/` : 'anual '}${f.ano})`)
                    .join('; ')}
                  . Fonte: MCTI/SIRENE.
                </p>
              )}
              <p>Metodologia: GHG Protocol – escopo 2 (abordagem por localização).</p>
              </Ajuda>
            </details>
          </div>

          {/* Evolução: a variação fica à vista; o gráfico, em "Ver detalhes". */}
          <div className="cartao">
            <h2>Score geral por trimestre</h2>
            <strong className="score-medio">
              {anterior ? textoVariacao(scores.geral, anterior.geral, nomeAnterior) : 'Primeiro trimestre'}
            </strong>
            <details className="recolhivel">
              <summary>
                Ver detalhes<span className="visualmente-oculto"> do score por trimestre</span>
              </summary>
              <div className="grafico">
              <ResponsiveContainer width="100%" height={220}>
                {/* Cores pelas variáveis CSS, para o gráfico acompanhar o modo escuro. */}
                <BarChart data={dados.historico} margin={{ top: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--linha)" />
                  <XAxis dataKey="nome" fontSize={12} tick={{ fill: 'var(--suave)' }} stroke="var(--linha)" />
                  <YAxis domain={[0, 100]} fontSize={12} width={32} tick={{ fill: 'var(--suave)' }} stroke="var(--linha)" />
                  <Tooltip
                    formatter={(valor) => [valor, 'Score geral']}
                    cursor={{ fill: 'var(--fundo-claro)' }}
                    contentStyle={{ background: 'var(--branco)', border: '1px solid var(--linha)', color: 'var(--tinta)' }}
                    labelStyle={{ color: 'var(--tinta)' }}
                    itemStyle={{ color: 'var(--tinta)' }}
                  />
                  <Bar dataKey="geral" fill="var(--verde)" radius={[4, 4, 0, 0]}>
                    <LabelList dataKey="geral" position="top" fontSize={12} fill="var(--tinta)" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              </div>
            </details>
          </div>
        </div>
      </section>

    </>
  );
}
