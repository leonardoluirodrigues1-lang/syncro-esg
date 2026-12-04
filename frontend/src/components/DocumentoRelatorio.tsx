import { FolhaMarca } from './Folhas';
import Ajuda from './Ajuda';
import Barra, { LegendaHoje } from './Barra';
import LinkEvidencia from './LinkEvidencia';
import SeloStatus from './SeloStatus';
import Vazio from './Vazio';
import { emAndamento, formatarCnpj, formatarData, formatarPercentual, formatarValor, mediaMensal, PILARES } from '../formatos';
import type { DadosRelatorio, LinhaRelatorio } from '../tipos';

// Variação do trimestre anterior para o atual e se isso foi melhora ou piora
// (para indicadores "reduzir", cair é bom).
function variacao(linha: LinhaRelatorio) {
  const { atual, anterior } = linha;
  if (atual === null || anterior === null || anterior === 0) return null;
  const melhorou = linha.direcao === 'reduzir' ? atual < anterior : atual > anterior;
  return {
    texto: ((atual - anterior) / anterior).toLocaleString('pt-BR', {
      style: 'percent',
      maximumFractionDigits: 1,
      signDisplay: 'exceptZero',
    }),
    classe: atual === anterior ? '' : melhorou ? 'melhorou' : 'piorou',
  };
}

// Sem valor no trimestre, a célula diz isso por extenso.
function valorOuSemDado(valor: number | null, linha: LinhaRelatorio) {
  if (valor === null) return 'sem dado';
  return `${formatarValor(valor, linha.unidade)} ${linha.unidade}${linha.media_mensal ? ' (média mensal)' : ''}`;
}

// O documento do relatório: usado na tela Relatório (logado) e no link público /r/:token (só leitura).
export default function DocumentoRelatorio({ dados }: { dados: DadosRelatorio }) {
  const { empresa, scores } = dados;
  return (
    <article className="cartao relatorio">
      <header className="relatorio-cabecalho">
        <div>
          <p className="marca">
            <FolhaMarca />
          Syncro <span>ESG</span>
          </p>
          <h2>Relatório ESG · {dados.periodo.nome}</h2>
          <p>
            <strong>{empresa.nome}</strong> · CNPJ {formatarCnpj(empresa.cnpj)}
            {empresa.setor && ` · ${empresa.setor}`}
          </p>
        </div>
        <div className="relatorio-score">
          <span className="rotulo">Score geral</span>
          <strong className="score-grande">{scores.geral}</strong>
        </div>
      </header>

      <section className="relatorio-pilares">
        {[
          { ...PILARES.E, score: scores.ambiental },
          { ...PILARES.S, score: scores.social },
          { ...PILARES.G, score: scores.governanca },
        ].map((p) => (
          <div key={p.nome} style={{ borderColor: p.cor }}>
            <span className="rotulo" style={{ color: p.texto }}>
              {p.nome}
            </span>
            <strong>{p.score}</strong>
          </div>
        ))}
      </section>

      <h3>Indicadores</h3>
      <Ajuda pergunta="Como ler a variação?">
        <p>
          A variação mostra quanto o indicador mudou em relação ao trimestre anterior. Verde é melhora e vermelho é
          piora. Nos indicadores que devem diminuir (como o consumo de energia), cair é bom. "sem dado" quer dizer
          que faltou lançamento em um dos dois trimestres.
        </p>
        <p>
          Indicadores que se acumulam no trimestre (emissões, horas de treinamento, ações e políticas) aparecem como
          média mensal. Assim, um trimestre ainda em andamento é comparado de forma justa com um trimestre completo.
        </p>
        <p>
          As referências abaixo de cada indicador vêm do GRI (Global Reporting Initiative, padrão internacional de
          relatórios de sustentabilidade) e dos ODS (Objetivos de Desenvolvimento Sustentável da ONU).
        </p>
      </Ajuda>
      <div className="tabela-rolavel">
        <table>
          <thead>
            <tr>
              <th>Indicador</th>
              <th className="numero">{dados.periodo.nome}</th>
              <th className="numero">{dados.periodoAnterior?.nome ?? 'Trimestre anterior'}</th>
              <th className="numero">Variação</th>
            </tr>
          </thead>
          <tbody>
            {dados.indicadores.map((linha) => {
              const v = variacao(linha);
              // Falta valor em um dos trimestres: a variação também mostra "sem dado".
              const semDado = linha.atual === null || linha.anterior === null;
              return (
                <tr key={linha.codigo}>
                  <td>
                    <span className="ponto-pilar" style={{ background: PILARES[linha.pilar].cor }} />
                    {linha.nome}
                    <small className="referencia">{linha.referencia}</small>
                  </td>
                  <td className="numero">{valorOuSemDado(linha.atual, linha)}</td>
                  <td className="numero">{valorOuSemDado(linha.anterior, linha)}</td>
                  <td className={`numero ${v?.classe ?? ''}`}>{v?.texto ?? (semDado ? 'sem dado' : '—')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3>Metas</h3>
      {dados.metas.length === 0 ? (
        <Vazio>Nenhuma meta cadastrada neste trimestre.</Vazio>
      ) : (
        <div className="tabela-rolavel">
          {dados.metas.some(emAndamento) && <LegendaHoje />}
          <table>
            <thead>
              <tr>
                <th>Indicador</th>
                <th className="numero">Base → Alvo</th>
                <th className="numero">Atual</th>
                <th>Progresso</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {dados.metas.map((m) => (
                <tr key={m.id}>
                  <td>{m.indicador}</td>
                  <td className="numero">
                    {formatarValor(m.valor_base, m.unidade)} → {formatarValor(m.valor_alvo, m.unidade)} {m.unidade}
                    {mediaMensal(m.codigo)}
                  </td>
                  <td className="numero">
                    {formatarValor(m.valor_atual, m.unidade)} {m.unidade}
                    {mediaMensal(m.codigo)}
                  </td>
                  <td className="celula-progresso">
                    <Barra fracao={m.progresso} cor={PILARES[m.pilar].cor} hoje={emAndamento(m) ? m.ritmo_esperado : undefined} />
                    <span>{formatarPercentual(m.progresso)}</span>
                  </td>
                  <td>
                    <SeloStatus status={m.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dados.evidencias.length > 0 && (
        <>
          <h3>Evidências</h3>
          <ul className="lista-evidencias">
            {dados.evidencias.map((e) => (
              <li key={e.id}>
                <LinkEvidencia url={e.evidencia_url} texto={`${formatarData(e.data_referencia)} · ${e.indicador}`} />
                <small className="url-evidencia">{e.evidencia_url}</small>
              </li>
            ))}
          </ul>
        </>
      )}

      <section id="como-calculamos" className="como-calculamos">
        <h3>Como calculamos</h3>
        <p>
          Cada pilar = 70% do progresso médio das metas + 30% da cobertura (indicadores obrigatórios com lançamento no
          trimestre).
        </p>
        <p>Geral = 40% Ambiental + 30% Social + 30% Governança.</p>
      </section>

      <p className="texto-suave relatorio-rodape">
        Emitido em {new Date().toLocaleDateString('pt-BR')} pelo Syncro ESG. Emissões calculadas pelo GHG Protocol –
        escopo 2 (abordagem por localização), com o fator médio do SIN (MCTI). Referências dos indicadores: GRI
        Standards e Objetivos de Desenvolvimento Sustentável (ODS/ONU).
      </p>
    </article>
  );
}
