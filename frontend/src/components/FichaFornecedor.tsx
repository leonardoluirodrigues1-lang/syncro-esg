import { useEffect, useState } from 'react';
import { api, comPeriodo } from '../api';
import { formatarData, formatarValor, mediaMensal, STATUS } from '../formatos';
import { fichaEmTexto, montarFicha, NAO_INFORMADO, type GrupoFicha } from '../relatorio/fichaFornecedor';
import type { Acao, DadosPainel, DadosRelatorio } from '../tipos';

// Metas do trimestre na ficha: alvo, prazo (fim do trimestre) e status.
function grupoMetas(dados: DadosRelatorio): GrupoFicha {
  const prazo = formatarData(dados.periodo.data_fim);
  return {
    titulo: 'Metas',
    perguntas:
      dados.metas.length === 0
        ? [{ pergunta: 'Metas do trimestre', resposta: NAO_INFORMADO }]
        : dados.metas.map((m) => ({
            pergunta: `Meta: ${m.indicador}`,
            resposta: `de ${formatarValor(m.valor_base, m.unidade)} para ${formatarValor(m.valor_alvo, m.unidade)} ${m.unidade}${mediaMensal(m.codigo)} até ${prazo}. Status: ${STATUS[m.status]}.`,
          })),
  };
}

// Ficha ESG do fornecedor (aba da tela Relatório): respostas prontas para o questionário ESG de um cliente.
// Usa os GETs que já existem: o relatório (empresa e metas), os lançamentos e as emissões do trimestre.
export default function FichaFornecedor({ dados }: { dados: DadosRelatorio }) {
  const periodoId = dados.periodo.id;
  const [extra, setExtra] = useState<{ acoes: Acao[]; emissoes: DadosPainel['emissoes'] } | null>(null);
  const [erro, setErro] = useState('');
  const [copia, setCopia] = useState<'' | 'ok' | 'falhou'>(''); // resultado do "Copiar respostas"

  useEffect(() => {
    setExtra(null);
    setCopia('');
    let atual = true; // ignora a resposta se o trimestre mudar antes de ela chegar
    Promise.all([api<Acao[]>(comPeriodo('/acoes', periodoId)), api<DadosPainel>(comPeriodo('/painel', periodoId))])
      .then(([acoes, painel]) => atual && setExtra({ acoes, emissoes: painel.emissoes }))
      .catch((e) => atual && setErro(e.message));
    return () => {
      atual = false;
    };
  }, [periodoId]);

  if (erro) return <p className="mensagem-erro">{erro}</p>;
  if (!extra) return <p className="texto-suave">Carregando a ficha...</p>;

  const grupos = [...montarFicha({ empresa: dados.empresa, ...extra }), grupoMetas(dados)];
  const titulo = `Ficha ESG do fornecedor · ${dados.empresa.nome} · ${dados.periodo.nome}`;
  const rodape = `Dados declarados pela empresa no Syncro ESG em ${new Date().toLocaleDateString('pt-BR')}. Emissões estimadas com o fator médio do SIN (MCTI).`;

  // Texto simples (pergunta: resposta), pronto para colar no formulário do cliente.
  function copiar() {
    navigator.clipboard
      .writeText(`${fichaEmTexto(titulo, grupos)}\n\n${rodape}`)
      .then(() => setCopia('ok'), () => setCopia('falhou'));
  }

  return (
    <article className="cartao relatorio ficha">
      {/* Baixar PDF: a mesma impressão do Relatório (sempre no tema claro, sem menu e sem estes botões). */}
      <div className="botoes nao-imprimir">
        <button type="button" className="botao" onClick={copiar}>
          {copia === 'ok' ? 'Copiado ✓' : 'Copiar respostas'}
        </button>
        <button type="button" className="botao botao-secundario" onClick={() => window.print()}>
          Baixar PDF
        </button>
        <span role="status">
          {copia === 'falhou' && <span className="mensagem-erro">Não foi possível copiar. Selecione o texto e use Ctrl+C.</span>}
        </span>
      </div>
      <h2>{titulo}</h2>
      {grupos.map((g) => (
        <section key={g.titulo}>
          <h3>{g.titulo}</h3>
          <dl className="ficha-respostas">
            {g.perguntas.map((p) => (
              <div key={p.pergunta}>
                <dt>{p.pergunta}</dt>
                <dd className={p.resposta === NAO_INFORMADO ? 'texto-suave' : undefined}>{p.resposta}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <p className="texto-suave relatorio-rodape">{rodape}</p>
    </article>
  );
}
