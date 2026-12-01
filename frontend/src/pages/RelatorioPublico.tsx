import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import DocumentoRelatorio from '../components/DocumentoRelatorio';
import type { DadosRelatorio } from '../tipos';

// /r/:token: relatório compartilhado pelo link (RF012). Sem login e sem menu, só leitura.
export default function RelatorioPublico() {
  const { token = '' } = useParams();
  const [dados, setDados] = useState<DadosRelatorio | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    api<DadosRelatorio>(`/publico/relatorio/${encodeURIComponent(token)}`)
      .then(setDados)
      .catch((e) => setErro(e.message));
  }, [token]);

  return (
    <main className="pagina-publica">
      {erro ? (
        <div className="cartao">
          <p className="mensagem-erro">{erro}</p>
          <p className="texto-suave">
            Peça um novo link a quem compartilhou. <Link to="/">Conheça o Syncro ESG</Link>
          </p>
        </div>
      ) : !dados ? (
        <p className="texto-suave">Carregando...</p>
      ) : (
        <>
          <div className="botoes nao-imprimir">
            <button type="button" className="botao" onClick={() => window.print()}>
              Baixar PDF
            </button>
          </div>
          <DocumentoRelatorio dados={dados} />
        </>
      )}
    </main>
  );
}
