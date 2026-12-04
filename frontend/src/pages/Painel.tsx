import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api, comPeriodo } from '../api';
import Ajuda from '../components/Ajuda';
import Barra, { LegendaHoje } from '../components/Barra';
import SeletorPeriodo from '../components/SeletorPeriodo';
import CabecalhoPagina from '../components/CabecalhoPagina';
import Folhas from '../components/Folhas';
import PrimeirosPassos from '../components/PrimeirosPassos';
import Vazio from '../components/Vazio';
import SeloStatus from '../components/SeloStatus';
import { emAndamento, formatarData, formatarPercentual, formatarValor, mediaMensal, PILARES } from '../formatos';
import type { DadosPainel, Meta } from '../tipos';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const DESCRICAO =
  'Resumo do desempenho ESG da empresa no trimestre: notas, metas, emissões e últimos lançamentos. Escolha o trimestre ao lado para comparar.';

// Diferença para o trimestre anterior: "+16 desde o 3º tri". Sem trimestre anterior, não aparece.
function Variacao({ atual, anterior, nome }: { atual: number; anterior?: number; nome: string }) {
  if (anterior === undefined) return null;
  const d = Math.round(atual - anterior);
  return (
    <span className={`variacao ${d > 0 ? 'subiu' : d < 0 ? 'caiu' : ''}`}>
      {d > 0 ? '+' : ''}
      {d} desde o {nome}
    </span>
  );
}

// Faixa do topo: responde "estamos bem e o que fazer agora?" (nota, variação e metas que pedem ação).
function Resumo({ nota, anterior, nomeAnterior, metas }: { nota: number; anterior?: number; nomeAnterior: string; metas: Meta[] }) {
  const d = anterior === undefined ? null : Math.round(nota - anterior);
  // Trimestre em andamento: metas em risco ou atenção. Encerrado: o status já é final (Atingida / Não atingida).
  const andamento = metas.some(emAndamento);
  const pendentes = metas.filter((m) => (andamento ? m.status === 'em_risco' || m.status === 'atencao' : m.status === 'nao_atingida'));
  const classe = pendentes.some((m) => m.status !== 'atencao') ? 'resumo-risco' : 'resumo-atencao';
  const n = pendentes.length;
  return (
    <section className="resumo-painel" aria-label="Resumo do trimestre">
      <strong className="resumo-nota">Nota {nota}</strong>
      {d !== null && (
        <span>{d > 0 ? `subiu ${d} desde o ${nomeAnterior}` : d < 0 ? `caiu ${-d} desde o ${nomeAnterior}` : `igual ao ${nomeAnterior}`}</span>
      )}
      {metas.length > 0 &&
        (n > 0 ? (
          <span className={classe}>
            {andamento
              ? n === 1 ? '1 meta precisa de atenção' : `${n} metas precisam de atenção`
              : n === 1 ? '1 meta não atingida' : `${n} metas não atingidas`}{' '}
            <Link to="/metas">Ver metas</Link>
          </span>
        ) : (
          <span className="resumo-ok">{andamento ? 'Todas as metas no prazo' : 'Todas as metas atingidas'}</span>
        ))}
    </section>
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
        <section className="grade-duas-colunas" aria-hidden="true">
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
  const pilares = [
    { ...PILARES.E, peso: '40%', score: scores.ambiental, anterior: anterior?.ambiental },
    { ...PILARES.S, peso: '30%', score: scores.social, anterior: anterior?.social },
    { ...PILARES.G, peso: '30%', score: scores.governanca, anterior: anterior?.governanca },
  ];

  return (
    <>
      <CabecalhoPagina titulo="Painel" descricao={DESCRICAO}>
        <SeletorPeriodo periodos={dados.periodos} valor={dados.periodo.id} aoMudar={setPeriodoId} />
      </CabecalhoPagina>

      <Resumo nota={scores.geral} anterior={anterior?.geral} nomeAnterior={nomeAnterior} metas={dados.metas} />
      <PrimeirosPassos passos={dados.primeirosPassos} />

      <section className="grade-scores">
        <div className="cartao cartao-score-geral">
          <Folhas lugar="score" tom="claro" />
          <span className="rotulo">Score ESG geral</span>
          <strong className="score-grande">{scores.geral}</strong>
          <Variacao atual={scores.geral} anterior={anterior?.geral} nome={nomeAnterior} />
          <span className="texto-suave">de 100 · {dados.periodo.nome}</span>
          <span className="texto-suave mono">40% A · 30% S · 30% G</span>
          {/* <details> abre e fecha sem JavaScript e funciona com teclado. */}
          <details className="como-calculado">
            <summary>
              <span className="ajuda-icone" aria-hidden="true">
                ?
              </span>{' '}
              Como é calculado?
            </summary>
            <p>
              Cada pilar = 70% do progresso médio das metas + 30% da cobertura (indicadores obrigatórios com
              lançamento no trimestre).
            </p>
            <p>Geral = 40% Ambiental + 30% Social + 30% Governança.</p>
          </details>
        </div>
        {pilares.map((p) => (
          <div className="cartao" key={p.nome}>
            <span className="rotulo" style={{ color: p.texto }}>
              {p.nome} · {p.peso}
            </span>
            <strong className="score-medio">{p.score}</strong>
            <Barra fracao={p.score / 100} cor={p.cor} />
            <Variacao atual={p.score} anterior={p.anterior} nome={nomeAnterior} />
          </div>
        ))}
      </section>

      <section className="grade-duas-colunas">
        <div className="cartao">
          <h2>Metas do trimestre</h2>
          <Ajuda pergunta="O que significa o status?">
            <p>
              O sistema compara o progresso da meta com o tempo que já passou no trimestre. No prazo: no máximo 10
              pontos atrás do tempo. Atenção: de 10 a 25 pontos atrás. Em risco: mais de 25 pontos atrás.
            </p>
            <p>Exemplo: com metade do trimestre passada (50%) e 30% de progresso, a meta está 20 pontos atrás: Atenção.</p>
            <p>
              Depois que o trimestre termina, o status vira final: Atingida, se a meta chegou a 100% de progresso, ou
              Não atingida, se ficou abaixo disso.
            </p>
          </Ajuda>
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
                <span className="texto-suave">
                  {formatarPercentual(m.progresso)} · {formatarValor(m.valor_base, m.unidade)} → {formatarValor(m.valor_alvo, m.unidade)}{' '}
                  {m.unidade}
                  {mediaMensal(m.codigo)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="coluna">
          <div className="cartao">
            <h2>Emissões (escopo 2)</h2>
            <Ajuda pergunta="Como as emissões são calculadas?">
              <p>
                Escopo 2 são as emissões indiretas da energia elétrica que a empresa compra. Multiplicamos os kWh
                lançados pelo fator de emissão do SIN (Sistema Interligado Nacional, a rede elétrica do país) do mês,
                publicado pelo MCTI (Ministério da Ciência, Tecnologia e Inovação).
              </p>
            </Ajuda>
            <strong className="score-medio">
              {formatarValor(dados.emissoes.tco2e, 'tCO₂e')} tCO<sub>2</sub>e
            </strong>
            <p className="texto-suave">
              Toneladas de CO₂ equivalente (tCO₂e), calculadas a partir de {formatarValor(dados.emissoes.kwh, 'kWh')} kWh de energia elétrica lançados no trimestre.
            </p>
            {dados.emissoes.fatores.length > 0 && (
              <p className="nota">
                Fator do SIN (Sistema Interligado Nacional) usado:{' '}
                {dados.emissoes.fatores
                  .map((f) => `${formatarValor(f.valor, 'tCO₂/MWh')} tCO₂/MWh (${f.mes ? `${MESES[f.mes - 1]}/` : 'anual '}${f.ano})`)
                  .join('; ')}
                . Fonte: MCTI/SIRENE.
              </p>
            )}
            <p className="nota">Metodologia: GHG Protocol – escopo 2 (abordagem por localização).</p>
          </div>

          <div className="cartao">
            <h2>Score geral por trimestre</h2>
            <div className="grafico">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={dados.historico} margin={{ top: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="nome" fontSize={12} />
                  <YAxis domain={[0, 100]} fontSize={12} width={32} />
                  <Tooltip formatter={(valor) => [valor, 'Score geral']} />
                  <Bar dataKey="geral" fill="#3a9b4c" radius={[4, 4, 0, 0]}>
                    <LabelList dataKey="geral" position="top" fontSize={12} fill="#16211a" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      <section className="cartao">
        <h2>Últimos lançamentos</h2>
        {dados.ultimosLancamentos.length === 0 && <Vazio>Nenhum lançamento neste trimestre.</Vazio>}
        <ul className="lista-simples">
          {dados.ultimosLancamentos.map((a) => (
            <li key={a.id}>
              <span>
                <span className="mono">{formatarData(a.data_referencia)}</span> · {a.indicador}
              </span>
              <strong>
                {formatarValor(a.valor, a.unidade)} {a.unidade}
              </strong>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
