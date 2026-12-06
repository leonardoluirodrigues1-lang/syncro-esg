import { useEffect, useState } from 'react';
import { useLocation, useOutletContext } from 'react-router-dom';
import { api, comPeriodo } from '../api';
import CabecalhoPagina from '../components/CabecalhoPagina';
import DocumentoRelatorio from '../components/DocumentoRelatorio';
import FichaFornecedor from '../components/FichaFornecedor';
import type { ContextoLayout } from '../components/Layout';
import SeletorPeriodo from '../components/SeletorPeriodo';
import type { DadosRelatorio, Periodo } from '../tipos';

// "Gerar link para compartilhar" (RF012): quem tem o link vê este trimestre sem login, só leitura.
function LinkPublico({ dados, aoMudar }: { dados: DadosRelatorio; aoMudar: (token: string | null) => void }) {
  const { podeEditar } = useOutletContext<ContextoLayout>();
  const [erro, setErro] = useState('');
  const [copiado, setCopiado] = useState(false);
  const url = dados.linkPublico ? `${window.location.origin}/r/${dados.linkPublico}` : '';
  if (!podeEditar && !url) return null;

  async function mudar(metodo: 'POST' | 'DELETE') {
    if (metodo === 'DELETE' && !window.confirm('Desativar o link? Quem tiver o endereço deixa de ver o relatório.')) return;
    setErro('');
    setCopiado(false);
    try {
      const r = await api<{ token: string | null }>(comPeriodo('/relatorio/link', dados.periodo.id), { metodo });
      aoMudar(r.token);
    } catch (e) {
      setErro((e as Error).message);
    }
  }

  return (
    <section className="cartao link-publico nao-imprimir">
      <h2>Compartilhar</h2>
      <p className="dica-campo">O link abre o relatório sem precisar de conta.</p>
      {url ? (
        <>
          <p className="dica-campo">
            Quem tiver este link vê o relatório do {dados.periodo.nome}, só para leitura.
          </p>
          <div className="linha-link">
            <input value={url} readOnly aria-label="Link público do relatório" onFocus={(e) => e.target.select()} />
            <button
              type="button"
              className="botao"
              onClick={() => navigator.clipboard.writeText(url).then(() => setCopiado(true), () => setCopiado(false))}
            >
              {copiado ? 'Copiado' : 'Copiar link'}
            </button>
            {podeEditar && (
              <button type="button" className="botao botao-secundario" onClick={() => mudar('DELETE')}>
                Desativar link
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="botoes">
          <button type="button" className="botao botao-secundario" onClick={() => mudar('POST')}>
            Gerar link para compartilhar
          </button>
        </div>
      )}
      {erro && <p className="mensagem-erro">{erro}</p>}
    </section>
  );
}

const DESCRICAO = 'Envie para o cliente, banco ou edital que pediu informações ESG da sua empresa.';
const DESCRICAO_FICHA = 'Recebeu um questionário ESG de um cliente? Estas são as respostas que a sua empresa já tem.';

// Enquanto o relatório carrega: blocos cinza no formato do documento (cabeçalho, pilares e tabela), sem animação.
function EsqueletoRelatorio() {
  const bloco = (classe: string) => <span className={`esqueleto ${classe}`} />;
  return (
    <>
      <CabecalhoPagina titulo="Relatório" descricao={DESCRICAO} classe="nao-imprimir" />
      <div aria-busy="true">
        <p className="visualmente-oculto" role="status">
          Carregando o relatório...
        </p>
        <article className="cartao relatorio" aria-hidden="true">
          <header className="relatorio-cabecalho">
            <div className="coluna" style={{ flex: 1 }}>
              {bloco('esqueleto-titulo')}
              {bloco('esqueleto-linha curta')}
            </div>
            {bloco('esqueleto-numero')}
          </header>
          <section className="relatorio-pilares">
            {[0, 1, 2].map((i) => (
              <div key={i}>
                {bloco('esqueleto-rotulo')}
                {bloco('esqueleto-numero')}
              </div>
            ))}
          </section>
          <div className="coluna">
            {bloco('esqueleto-titulo')}
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className="esqueleto esqueleto-linha" />
            ))}
          </div>
        </article>
      </div>
    </>
  );
}

export default function Relatorio() {
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [periodoId, setPeriodoId] = useState(''); // vazio = trimestre atual
  const [dados, setDados] = useState<DadosRelatorio | null>(null);
  const [erro, setErro] = useState('');
  const [aba, setAba] = useState<'relatorio' | 'ficha'>('relatorio');
  const { hash } = useLocation();

  // /relatorio#como-calculamos (link do painel): rola até a seção depois que o relatório carrega.
  const carregou = dados !== null;
  useEffect(() => {
    if (carregou && hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [carregou, hash]);

  useEffect(() => {
    api<Periodo[]>('/periodos').then(setPeriodos).catch((e) => setErro(e.message));
  }, []);

  useEffect(() => {
    api<DadosRelatorio>(comPeriodo('/relatorio', periodoId))
      .then(setDados)
      .catch((e) => setErro(e.message));
  }, [periodoId]);

  if (erro) return <p className="mensagem-erro">{erro}</p>;
  if (!dados) return <EsqueletoRelatorio />;

  return (
    <>
      <CabecalhoPagina titulo="Relatório" descricao={aba === 'ficha' ? DESCRICAO_FICHA : DESCRICAO} classe="nao-imprimir">
        <div className="botoes">
          <SeletorPeriodo periodos={periodos} valor={dados.periodo.id} aoMudar={setPeriodoId} />
          {/* O navegador gera o PDF pela opção "Salvar como PDF" da impressão. Na ficha, o botão fica nela. */}
          {aba === 'relatorio' && (
            <button type="button" className="botao" onClick={() => window.print()}>
              Baixar PDF
            </button>
          )}
        </div>
      </CabecalhoPagina>

      {/* Dois documentos do mesmo trimestre: o relatório completo e a ficha para questionário de cliente. */}
      <div className="sim-nao abas-relatorio nao-imprimir" role="group" aria-label="Documento">
        <button type="button" aria-pressed={aba === 'relatorio'} onClick={() => setAba('relatorio')}>
          Relatório ESG
        </button>
        <button type="button" aria-pressed={aba === 'ficha'} onClick={() => setAba('ficha')}>
          Ficha para questionário de cliente
        </button>
      </div>

      {aba === 'relatorio' ? (
        <>
          <LinkPublico dados={dados} aoMudar={(linkPublico) => setDados({ ...dados, linkPublico })} />
          <DocumentoRelatorio dados={dados} />
        </>
      ) : (
        <FichaFornecedor dados={dados} />
      )}
    </>
  );
}
