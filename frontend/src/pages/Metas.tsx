import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api, comPeriodo } from '../api';
import type { ContextoLayout } from '../components/Layout';
import Ajuda from '../components/Ajuda';
import AlertaMetas from '../components/AlertaMetas';
import Barra, { LegendaHoje } from '../components/Barra';
import SeletorPeriodo from '../components/SeletorPeriodo';
import CabecalhoPagina from '../components/CabecalhoPagina';
import EditorAlvo from '../components/EditorAlvo';
import PreviaMeta from '../components/PreviaMeta';
import SeloStatus from '../components/SeloStatus';
import Vazio from '../components/Vazio';
import { agruparPorPilar, emAndamento, formatarPercentual, formatarValor, mediaMensal, nomeDoIndicador, periodoAtualId, PILARES } from '../formatos';
import { erroDoAlvo, valorNoTrimestre } from '../metas/previaMeta';
import type { Acao, Indicador, Meta, Periodo } from '../tipos';

const FORMULARIO_VAZIO = { indicadorId: '', valorBase: '', valorAlvo: '' };

export default function Metas() {
  const [indicadores, setIndicadores] = useState<Indicador[]>([]);
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [periodoId, setPeriodoId] = useState('');
  const [metas, setMetas] = useState<Meta[]>([]);
  const [versao, setVersao] = useState(0); // muda para forçar o recarregamento da lista
  const [formulario, setFormulario] = useState(FORMULARIO_VAZIO);
  const [editandoId, setEditandoId] = useState<string | null>(null); // meta sendo editada (null = criando)
  const [aberto, setAberto] = useState(false); // formulário visível (Nova meta ou Editar)
  const formRef = useRef<HTMLFormElement>(null);
  const [erro, setErro] = useState('');
  const [acoesDoTrimestre, setAcoesDoTrimestre] = useState<Acao[]>([]); // para a prévia da Nova meta

  const { demo, podeEditar } = useOutletContext<ContextoLayout>();

  const indicador = indicadores.find((i) => String(i.id) === formulario.indicadorId);
  const periodo = periodos.find((p) => p.id === periodoId);
  const nomePeriodo = periodo?.nome ?? '';

  // Valor atual do indicador para a prévia: na edição vem da própria meta; na Nova meta, dos lançamentos.
  const metaEditada = metas.find((m) => m.id === editandoId);
  const situacao = metaEditada
    ? { atual: Number(metaEditada.valor_atual), lancamentos: metaEditada.lancamentos }
    : indicador
      ? valorNoTrimestre(acoesDoTrimestre, indicador.id, indicador.agregacao)
      : { atual: null, lancamentos: 0 };

  useEffect(() => {
    api<Indicador[]>('/indicadores').then(setIndicadores).catch((e) => setErro(e.message));
    api<Periodo[]>('/periodos')
      .then((lista) => {
        setPeriodos(lista);
        setPeriodoId(periodoAtualId(lista));
      })
      .catch((e) => setErro(e.message));
  }, []);

  useEffect(() => {
    if (!periodoId) return;
    api<Meta[]>(comPeriodo('/metas', periodoId))
      .then(setMetas)
      .catch((e) => setErro(e.message));
  }, [periodoId, versao]);

  // Nova meta: busca os lançamentos do trimestre uma vez, para a prévia calcular o valor atual.
  useEffect(() => {
    if (!aberto || editandoId || !periodoId) return;
    api<Acao[]>(comPeriodo('/acoes', periodoId))
      .then(setAcoesDoTrimestre)
      .catch((e) => setErro(e.message));
  }, [aberto, editandoId, periodoId]);

  // Formulário aberto (Nova ... ou Editar): volta ao topo e põe o foco no primeiro campo editável.
  useEffect(() => {
    if (!aberto) return;
    window.scrollTo({ top: 0 });
    formRef.current?.querySelector<HTMLElement>('select:not(:disabled), input:not(:disabled):not([readonly])')?.focus({ preventScroll: true });
  }, [aberto, editandoId]);

  function alterar(campo: keyof typeof FORMULARIO_VAZIO, valor: string) {
    setFormulario({ ...formulario, [campo]: valor });
  }

  function limparFormulario() {
    setFormulario(FORMULARIO_VAZIO);
    setEditandoId(null);
    setAberto(false);
  }

  function cancelar() {
    limparFormulario();
    setErro('');
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setErro('');
    const valores = { valorBase: Number(formulario.valorBase), valorAlvo: Number(formulario.valorAlvo) };
    // Alvo inválido: o erro já aparece junto do campo (EditorAlvo); o back recusaria do mesmo jeito.
    if (indicador && erroDoAlvo(valores.valorBase, valores.valorAlvo, indicador.direcao)) return;
    try {
      if (editandoId) {
        // Na edição só a base e o alvo mudam; indicador e trimestre continuam os mesmos.
        await api(`/metas/${editandoId}`, { metodo: 'PUT', corpo: valores });
      } else {
        await api('/metas', {
          metodo: 'POST',
          corpo: { indicadorId: Number(formulario.indicadorId), ...valores, periodoId },
        });
      }
      limparFormulario();
      setVersao((v) => v + 1);
    } catch (e) {
      setErro((e as Error).message);
    }
  }

  // Preenche o formulário de cima com a meta escolhida, como na tela de ações.
  function editar(meta: Meta) {
    setEditandoId(meta.id);
    setFormulario({
      indicadorId: String(meta.indicador_id),
      valorBase: String(meta.valor_base),
      valorAlvo: String(meta.valor_alvo),
    });
    setErro('');
    setAberto(true);
  }

  async function excluir(meta: Meta) {
    if (!window.confirm(`Excluir a meta de ${meta.indicador}?`)) return;
    try {
      await api(`/metas/${meta.id}`, { metodo: 'DELETE' });
      if (editandoId === meta.id) limparFormulario();
      setVersao((v) => v + 1);
    } catch (e) {
      setErro((e as Error).message);
    }
  }

  const formularioAberto = podeEditar && aberto; // com o formulário aberto, a tela mostra só ele

  return (
    <>
      <CabecalhoPagina titulo="Metas" descricao="Defina aonde a empresa quer chegar em cada indicador no trimestre. O sistema compara o progresso com o tempo que já passou.">
        <SeletorPeriodo periodos={periodos} valor={periodoId} aoMudar={setPeriodoId} />
      </CabecalhoPagina>

      {!formularioAberto && <AlertaMetas metas={metas} comLink={false} />}

      {!podeEditar && (
        <p className="dica-campo">O seu papel (Visualizador) permite consultar, mas não criar nem alterar metas.</p>
      )}
      {formularioAberto && (
      <form ref={formRef} className="cartao formulario" onSubmit={salvar}>
        <button type="button" className="botao-link" style={{ alignSelf: 'flex-start' }} onClick={cancelar}>
          ← Voltar para metas
        </button>
        <h2>{editandoId ? `Editar meta do ${nomePeriodo}` : `Nova meta para o ${nomePeriodo}`}</h2>
        <label>
          Indicador
          <select
            value={formulario.indicadorId} onChange={(e) => alterar('indicadorId', e.target.value)}
            disabled={editandoId !== null} // o indicador não muda na edição
            required
          >
            <option value="">Selecione um indicador</option>
            {agruparPorPilar(indicadores).map((grupo) => (
              <optgroup key={grupo.pilar} label={PILARES[grupo.pilar].nome}>
                {grupo.itens.map((i) => (
                  <option key={i.id} value={i.id}>
                    {nomeDoIndicador(i.nome)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <small className="dica-campo">O que a empresa quer melhorar neste trimestre.</small>
        </label>

        {indicador && (
          <p className="info-indicador">
            {indicador.direcao === 'reduzir'
              ? `↓ Este indicador deve diminuir: o alvo precisa ser menor que a base (${indicador.unidade}).`
              : `↑ Este indicador deve aumentar: o alvo precisa ser maior que a base (${indicador.unidade}).`}
          </p>
        )}

        <div className="linha-campos">
          <label>
            Valor base
            <input
              type="number"
              max={indicador?.unidade === '%' ? 100 : undefined} // percentuais vão até 100
              step="any"
              value={formulario.valorBase}
              onChange={(e) => alterar('valorBase', e.target.value)}
              readOnly={editandoId !== null} // na edição a base não muda: o progresso é medido a partir dela
              required
            />
            <small className="dica-campo">
              {editandoId
                ? 'A base é fixada quando a meta é criada.'
                : 'Ponto de partida: quanto o indicador vale hoje, antes da meta.'}
            </small>
          </label>
        </div>

        {/* Controle à esquerda e prévia à direita; no celular a prévia vai para baixo. */}
        <div className="grade-alvo">
          <EditorAlvo
            base={formulario.valorBase}
            alvo={formulario.valorAlvo}
            indicador={indicador}
            aoMudar={(valor) => alterar('valorAlvo', valor)}
          />
          <PreviaMeta
            base={formulario.valorBase}
            alvo={formulario.valorAlvo}
            indicador={indicador}
            periodo={periodo}
            atual={situacao.atual}
            lancamentos={situacao.lancamentos}
          />
        </div>

        {erro && <p className="mensagem-erro">{erro}</p>}
        <div className="botoes">
          <button type="submit" className="botao">
            {editandoId ? 'Salvar alterações' : 'Criar meta'}
          </button>
          <button type="button" className="botao botao-secundario" onClick={cancelar}>
            Cancelar
          </button>
        </div>
      </form>
      )}
      {/* Com o formulário fechado, o erro (de carregar ou excluir) aparece aqui. */}
      {!aberto && erro && <p className="mensagem-erro">{erro}</p>}

      {!formularioAberto && (
      <section className="cartao">
        <div className="cabecalho-cartao">
          <h2>Metas do trimestre</h2>
          {podeEditar && !aberto && (
            <button type="button" className="botao" onClick={() => setAberto(true)}>
              Nova meta
            </button>
          )}
        </div>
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
        {demo && <p className="dica-campo">A conta de demonstração não permite excluir metas.</p>}
        {metas.length === 0 ? (
          <Vazio>Nenhuma meta cadastrada neste trimestre.</Vazio>
        ) : (
          <div className="tabela-rolavel">
            {/* O tempo decorrido é o mesmo para todas as metas do trimestre: uma linha só, acima da tabela. */}
            {metas.some(emAndamento) && (
              <p className="tempo-trimestre">{formatarPercentual(metas[0].ritmo_esperado)} do trimestre já passou</p>
            )}
            {metas.some(emAndamento) && <LegendaHoje />}
            <table>
              <thead>
                <tr>
                  <th>Indicador</th>
                  <th>Status</th>
                  <th className="numero">Base → Alvo</th>
                  <th className="numero">Atual</th>
                  <th>Progresso</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {metas.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <span className="ponto-pilar" style={{ background: PILARES[m.pilar].cor }} />
                      {m.indicador}
                    </td>
                    {/* Status logo depois do nome: é a primeira coisa lida na linha. */}
                    <td>
                      <SeloStatus status={m.status} />
                    </td>
                    <td className="numero">
                      {formatarValor(m.valor_base, m.unidade)} → {formatarValor(m.valor_alvo, m.unidade)} {m.unidade}
                      {mediaMensal(m.codigo)}
                    </td>
                    <td className="numero">
                      {m.lancamentos > 0
                        ? `${formatarValor(m.valor_atual, m.unidade)} ${m.unidade}${mediaMensal(m.codigo)}`
                        : 'sem registros'}
                    </td>
                    <td className="celula-progresso">
                      <Barra fracao={m.progresso} cor={PILARES[m.pilar].cor} hoje={emAndamento(m) ? m.ritmo_esperado : undefined} />
                      <span>{formatarPercentual(m.progresso)}</span>
                    </td>
                    <td className="acoes-linha">
                      {podeEditar && (
                        <button type="button" className="botao-link" onClick={() => editar(m)}>
                          Editar
                        </button>
                      )}
                      {podeEditar && !demo && (
                        <button type="button" className="botao-link perigo" onClick={() => excluir(m)}>
                          Excluir
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      )}
    </>
  );
}
