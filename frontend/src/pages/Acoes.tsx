import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation, useOutletContext } from 'react-router-dom';
import { api, comPeriodo } from '../api';
import type { ContextoLayout } from '../components/Layout';
import CabecalhoPagina from '../components/CabecalhoPagina';
import LinkEvidencia from '../components/LinkEvidencia';
import SeletorPeriodo from '../components/SeletorPeriodo';
import Vazio from '../components/Vazio';
import {
  agruparPorPilar,
  formatarData,
  formatarMes,
  formatarValor,
  hojeIso,
  nomeDoIndicador,
  periodoAtualId,
  PILARES,
} from '../formatos';
import type { Acao, Indicador, Periodo } from '../tipos';

const FORMULARIO_VAZIO = { indicadorId: '', valor: '', data: hojeIso(), descricao: '', evidencia: '' };

// Atalhos do topo: abrem o mesmo formulário já com o indicador escolhido (codigo null = ação ou política).
const ATALHOS = [
  { titulo: 'Lançar conta de luz', texto: 'Os kWh da conta de luz do mês.', codigo: 'ENE-01' },
  { titulo: 'Lançar conta de água', texto: 'Os m³ da conta de água do mês.', codigo: 'AGU-01' },
  { titulo: 'Registrar uma ação ou política', texto: 'Treinamento, ação no bairro ou política publicada.', codigo: null },
];

// Indicadores de "ação ou política": o terceiro atalho mostra só estes na lista.
const CODIGOS_DE_ACAO = ['SOC-01', 'SOC-04', 'GOV-01'];

export default function Acoes() {
  const [indicadores, setIndicadores] = useState<Indicador[]>([]);
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [periodoId, setPeriodoId] = useState('');
  const [acoes, setAcoes] = useState<Acao[] | null>(null); // null = lista ainda carregando
  const [versao, setVersao] = useState(0); // muda para forçar o recarregamento da tabela
  // Vindo de outra tela, o formulário já abre preenchido: a descrição (Diagnóstico Rápido, "Registrar ação")
  // ou o indicador e a data (Painel, "Lançar agora" da conta de luz).
  const sugestao = useLocation().state as { descricao?: string; indicadorId?: number; data?: string } | null;
  const [formulario, setFormulario] = useState({
    ...FORMULARIO_VAZIO,
    descricao: sugestao?.descricao ?? '',
    indicadorId: sugestao?.indicadorId ? String(sugestao.indicadorId) : '',
    data: sugestao?.data ?? FORMULARIO_VAZIO.data,
  });
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [soAcoes, setSoAcoes] = useState(false); // lista de indicadores só com ações e políticas (3º atalho)
  const [aberto, setAberto] = useState(!!sugestao); // formulário visível (Novo lançamento ou Editar)
  const formRef = useRef<HTMLFormElement>(null);
  const [previa, setPrevia] = useState<number | null>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');

  const { demo, podeEditar } = useOutletContext<ContextoLayout>();

  const indicador = indicadores.find((i) => String(i.id) === formulario.indicadorId);
  // Indicadores do <select>, por pilar (no 3º atalho, só ações e políticas).
  const gruposDaLista = agruparPorPilar(
    soAcoes ? indicadores.filter((i) => CODIGOS_DE_ACAO.includes(i.codigo)) : indicadores,
  ).filter((grupo) => grupo.itens.length > 0);

  useEffect(() => {
    api<Indicador[]>('/indicadores').then(setIndicadores).catch((e) => setErro(e.message));
    carregarPeriodos();
  }, []);

  useEffect(() => {
    if (!periodoId) return;
    setAcoes(null);
    api<Acao[]>(comPeriodo('/acoes', periodoId))
      .then(setAcoes)
      .catch((e) => setErro(e.message));
  }, [periodoId, versao]);

  // Prévia de emissões: só para energia elétrica, quando há valor e data.
  useEffect(() => {
    setPrevia(null);
    if (indicador?.codigo !== 'ENE-01' || !formulario.valor || !formulario.data) return;
    let atual = true; // ignora respostas antigas se o usuário continuar digitando
    api<{ tco2e: number }>(`/indicadores/previa-emissao?kwh=${formulario.valor}&data=${formulario.data}`)
      .then((r) => atual && setPrevia(r.tco2e))
      .catch(() => atual && setPrevia(null));
    return () => {
      atual = false;
    };
  }, [indicador?.codigo, formulario.valor, formulario.data]);

  // Formulário aberto (Novo ... ou Editar): volta ao topo e põe o foco no primeiro campo editável.
  useEffect(() => {
    if (!aberto) return;
    window.scrollTo({ top: 0 });
    formRef.current?.querySelector<HTMLElement>('select:not(:disabled), input:not(:disabled)')?.focus({ preventScroll: true });
  }, [aberto, editandoId]);

  function carregarPeriodos() {
    return api<Periodo[]>('/periodos')
      .then((lista) => {
        setPeriodos(lista);
        setPeriodoId((escolhido) => escolhido || periodoAtualId(lista));
      })
      .catch((e) => setErro(e.message));
  }

  function alterar(campo: keyof typeof FORMULARIO_VAZIO, valor: string) {
    setFormulario({ ...formulario, [campo]: valor });
  }

  function limparFormulario() {
    setFormulario(FORMULARIO_VAZIO);
    setEditandoId(null);
    setAberto(false);
    setSoAcoes(false);
  }

  function cancelar() {
    limparFormulario();
    setErro('');
  }

  function novo() {
    setAviso('');
    setErro('');
    setSoAcoes(false);
    setAberto(true);
  }

  // Atalho do topo: novo registro com o indicador já escolhido (ou só a lista de ações e políticas).
  function abrirAtalho(codigo: string | null) {
    const escolhido = indicadores.find((i) => i.codigo === codigo);
    setEditandoId(null);
    setFormulario({ ...FORMULARIO_VAZIO, indicadorId: escolhido ? String(escolhido.id) : '' });
    setSoAcoes(codigo === null);
    setAviso('');
    setErro('');
    setAberto(true);
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setErro('');
    setAviso('');
    const corpo = {
      indicadorId: Number(formulario.indicadorId),
      valor: Number(formulario.valor),
      dataReferencia: formulario.data,
      descricao: formulario.descricao || undefined,
      evidenciaUrl: formulario.evidencia.trim() || undefined,
    };
    try {
      const resposta = editandoId
        ? await api<{ periodo_id: string }>(`/acoes/${editandoId}`, { metodo: 'PUT', corpo })
        : await api<{ periodo_id: string }>('/acoes', { metodo: 'POST', corpo });
      setAviso(editandoId ? 'Registro atualizado.' : 'Registro salvo.');
      limparFormulario();
      // A data pode ter caído em outro trimestre (até um novo): mostra a tabela dele.
      await carregarPeriodos();
      setPeriodoId(resposta.periodo_id);
      setVersao((v) => v + 1);
    } catch (e) {
      setErro((e as Error).message);
    }
  }

  function editar(acao: Acao) {
    setEditandoId(acao.id);
    setFormulario({
      indicadorId: String(acao.indicador_id),
      valor: String(acao.valor),
      data: acao.data_referencia,
      descricao: acao.descricao ?? '',
      evidencia: acao.evidencia_url ?? '',
    });
    setAviso('');
    setErro('');
    setSoAcoes(false);
    setAberto(true);
  }

  async function excluir(acao: Acao) {
    if (!window.confirm(`Excluir o registro de ${acao.indicador} em ${formatarData(acao.data_referencia)}?`)) return;
    try {
      await api(`/acoes/${acao.id}`, { metodo: 'DELETE' });
      if (editandoId === acao.id) limparFormulario();
      setErro('');
      setAviso('Registro excluído.'); // substitui a mensagem anterior (ex.: "Registro salvo.")
      setVersao((v) => v + 1);
    } catch (e) {
      setErro((e as Error).message);
    }
  }

  const formularioAberto = podeEditar && aberto; // com o formulário aberto, a tela mostra só ele

  return (
    <>
      <CabecalhoPagina titulo="Registrar ações" descricao="Anote aqui o que a empresa mediu ou fez (consumo de energia, treinamentos, reuniões etc.). Escolha o indicador, informe o valor e a data e clique em Registrar.">
        <SeletorPeriodo periodos={periodos} valor={periodoId} aoMudar={setPeriodoId} />
      </CabecalhoPagina>

      {!podeEditar && (
        <p className="dica-campo">O seu papel (Visualizador) permite consultar, mas não registrar nem alterar.</p>
      )}
      {podeEditar && !aberto && (
        <div className="atalhos-registro">
          {ATALHOS.map((a) => (
            <button key={a.titulo} type="button" className="cartao atalho-registro" onClick={() => abrirAtalho(a.codigo)}>
              <strong>{a.titulo}</strong>
              <span className="texto-suave">{a.texto}</span>
            </button>
          ))}
        </div>
      )}
      {formularioAberto && (
      <form ref={formRef} className="cartao formulario" onSubmit={salvar}>
        <button type="button" className="botao-link" style={{ alignSelf: 'flex-start' }} onClick={cancelar}>
          ← Voltar para registros
        </button>
        <h2>{editandoId ? 'Editar registro' : 'Novo registro'}</h2>
        <label>
          Indicador
          <select value={formulario.indicadorId} onChange={(e) => alterar('indicadorId', e.target.value)} required>
            <option value="">Selecione um indicador</option>
            {gruposDaLista.map((grupo) => (
              <optgroup key={grupo.pilar} label={PILARES[grupo.pilar].nome}>
                {grupo.itens.map((i) => (
                  <option key={i.id} value={i.id}>
                    {nomeDoIndicador(i.nome)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <small className="dica-campo">O que está sendo medido. Cada indicador tem sua unidade (kWh, horas, %).</small>
        </label>

        {indicador && (
          <p className="info-indicador">
            <span style={{ color: PILARES[indicador.pilar].texto }}>{PILARES[indicador.pilar].nome}</span> · Unidade:{' '}
            {indicador.unidade} ·{' '}
            {indicador.agregacao === 'soma'
              ? 'os registros do trimestre são somados'
              : 'o trimestre usa a média dos registros'}
            <small className="nota">
              Referência: <span className="mono">{indicador.referencia}</span> (GRI: padrão internacional de relatórios de sustentabilidade; ODS:
              Objetivos de Desenvolvimento Sustentável da ONU)
            </small>
          </p>
        )}

        <div className="linha-campos">
          <label>
            Valor {indicador && `(${indicador.unidade})`}
            <input
              type="number"
              min="0"
              max={indicador?.unidade === '%' ? 100 : undefined} // percentuais vão até 100
              step="any"
              value={formulario.valor}
              onChange={(e) => alterar('valor', e.target.value)}
              required
            />
          </label>
          <label>
            Data
            <input
              type="date"
              max={hojeIso()} // não aceita data no futuro (o backend também recusa)
              value={formulario.data}
              onChange={(e) => alterar('data', e.target.value)}
              required
            />
            <small className="dica-campo">
              Dia a que o valor se refere (ex.: mês da conta de luz). Ela define em qual trimestre o registro entra.
            </small>
          </label>
        </div>

        {previa !== null && (
          <p className="previa-emissao">
            Emissão estimada desta conta de luz: <strong>{formatarValor(previa, 'tCO₂e')} toneladas de CO₂</strong>
            <small className="nota">tCO₂e · GHG Protocol, escopo 2 · fator médio do SIN/MCTI</small>
          </p>
        )}

        <label>
          Observação (opcional)
          <textarea value={formulario.descricao} onChange={(e) => alterar('descricao', e.target.value)} rows={2} />
        </label>

        <label>
          Link da evidência (Drive, foto, nota fiscal) (opcional)
          <input
            type="url"
            inputMode="url"
            pattern="https://.+"
            maxLength={500}
            placeholder="https://"
            value={formulario.evidencia}
            onChange={(e) => alterar('evidencia', e.target.value)}
            title="Endereço começando com https://"
          />
          <small className="dica-campo">Cole o link de um arquivo já publicado (começando com https://).</small>
        </label>

        {erro && <p className="mensagem-erro">{erro}</p>}
        <div className="botoes">
          <button type="submit" className="botao">
            {editandoId ? 'Salvar alterações' : 'Registrar'}
          </button>
          <button type="button" className="botao botao-secundario" onClick={cancelar}>
            Cancelar
          </button>
        </div>
      </form>
      )}
      {/* Com o formulário fechado (depois de salvar ou excluir), as mensagens aparecem aqui. */}
      {!aberto && erro && <p className="mensagem-erro">{erro}</p>}
      {aviso && <p className="mensagem-sucesso">{aviso}</p>}

      {!formularioAberto && (
      <section className="cartao">
        <div className="cabecalho-cartao">
          <h2>Registros do trimestre</h2>
          {podeEditar && (
            <button type="button" className="botao" onClick={novo}>
              Novo registro
            </button>
          )}
        </div>
        {demo && <p className="dica-campo">A conta de demonstração não permite excluir registros.</p>}
        {acoes === null ? (
          <p className="texto-suave">Carregando...</p>
        ) : acoes.length === 0 ? (
          <Vazio>Nenhum registro neste trimestre.</Vazio>
        ) : (
          <div className="tabela-rolavel">
            <table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Indicador</th>
                  <th className="numero">Valor</th>
                  <th>Observação</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {acoes.map((a, i) => (
                  // A lista vem da mais nova para a mais antiga: um cabeçalho a cada mês novo.
                  <Fragment key={a.id}>
                    {(i === 0 || acoes[i - 1].data_referencia.slice(0, 7) !== a.data_referencia.slice(0, 7)) && (
                      <tr className="linha-mes">
                        <th colSpan={5} scope="colgroup">
                          {formatarMes(a.data_referencia.slice(0, 7))}
                        </th>
                      </tr>
                    )}
                    <tr>
                      <td className="mono">{formatarData(a.data_referencia)}</td>
                      <td>
                        <span className="ponto-pilar" style={{ background: PILARES[a.pilar].cor }} />
                        {/* Referência GRI/ODS só no tooltip: a lista fica limpa. */}
                        <span title={`Referência: ${a.referencia}`}>{nomeDoIndicador(a.indicador)}</span>
                      </td>
                      <td className="numero">
                        {formatarValor(a.valor, a.unidade)} {a.unidade}
                      </td>
                      <td className="texto-suave">
                        {a.descricao}
                        {a.evidencia_url && <LinkEvidencia url={a.evidencia_url} />}
                      </td>
                      <td className="acoes-linha">
                        {podeEditar && (
                          <button type="button" className="botao-link" onClick={() => editar(a)}>
                            Editar
                          </button>
                        )}
                        {podeEditar && !demo && (
                          <button type="button" className="botao-link perigo" onClick={() => excluir(a)}>
                            Excluir
                          </button>
                        )}
                      </td>
                    </tr>
                  </Fragment>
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
