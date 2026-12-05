import { formatarPercentual, formatarValor, hojeIso } from '../formatos';
import {
  alcancaOAlvo,
  erroDoAlvo,
  progressoDaMeta,
  projecaoFimDoTrimestre,
  ritmoEsperado,
  statusDaMeta,
} from '../metas/previaMeta';
import type { Indicador, Periodo } from '../tipos';
import SeloStatus from './SeloStatus';

// Quadro ao lado do EditorAlvo: como a meta ficaria com esse alvo, recalculado a cada tecla ou arrasto.
// O status usa a mesma regra da view do back (copiada em metas/previaMeta.ts).
export default function PreviaMeta(props: {
  base: string;
  alvo: string;
  indicador: Indicador | undefined;
  periodo: Periodo | undefined;
  atual: number | null; // valor do indicador no trimestre (null = sem lançamentos)
  lancamentos: number;
}) {
  const { base, alvo, indicador, periodo, atual, lancamentos } = props;
  const nBase = Number(base);
  const nAlvo = Number(alvo);
  const hoje = hojeIso();

  let aviso = '';
  if (!indicador || !periodo || base === '' || alvo === '') aviso = 'Escolha o indicador, a base e o alvo para ver como a meta fica.';
  else if (erroDoAlvo(nBase, nAlvo, indicador.direcao)) aviso = 'Corrija o alvo para ver a prévia.';
  else if (hoje > periodo.data_fim) aviso = 'Trimestre encerrado: a prévia vale só para o trimestre em andamento.';

  if (aviso || !indicador || !periodo) {
    return (
      <aside className="previa-meta" aria-label="Prévia da meta">
        <h3>Prévia</h3>
        <p className="texto-suave">{aviso}</p>
      </aside>
    );
  }

  const unidade = indicador.unidade;
  const valorAtual = lancamentos > 0 && atual !== null ? atual : nBase; // sem lançamento, a view usa a base
  const ritmo = ritmoEsperado(periodo.data_inicio, periodo.data_fim, hoje);
  const status = statusDaMeta(progressoDaMeta(nBase, nAlvo, valorAtual), ritmo);
  const projecao = lancamentos > 0 ? projecaoFimDoTrimestre(nBase, valorAtual, ritmo, unidade) : null;

  return (
    <aside className="previa-meta" aria-label="Prévia da meta">
      <h3>Prévia</h3>
      <p className="linha-previa">
        Status com esse alvo hoje:{' '}
        <span aria-live="polite">
          <SeloStatus status={status} />
        </span>
      </p>

      {projecao === null ? (
        <p className="texto-suave">
          {lancamentos === 0
            ? 'Ainda sem lançamentos para projetar.'
            : 'Ainda é cedo para projetar: o trimestre acabou de começar.'}
        </p>
      ) : (
        <>
          <p>
            No ritmo atual, você chega a{' '}
            <strong>
              {formatarValor(projecao, unidade)} {unidade}
            </strong>{' '}
            até o fim do trimestre.
          </p>
          {/* Mesmas etiquetas coloridas dos status: verde = alcançável, âmbar = ambiciosa. */}
          {alcancaOAlvo(projecao, nAlvo, indicador.direcao) ? (
            <span className="selo selo-no_prazo">Alcançável no ritmo atual</span>
          ) : (
            <span className="selo selo-atencao">Ambiciosa: precisa acelerar</span>
          )}
        </>
      )}

      <p className="dica-campo">
        Hoje: {formatarValor(valorAtual, unidade)} {unidade} · {formatarPercentual(ritmo)} do trimestre já passou.
      </p>
    </aside>
  );
}
