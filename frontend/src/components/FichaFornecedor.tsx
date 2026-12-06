import { useEffect, useState } from 'react';
import { api, comPeriodo } from '../api';
import { formatarData, formatarValor, mediaMensal, STATUS } from '../formatos';
import { montarFicha, NAO_INFORMADO, type GrupoFicha } from '../relatorio/fichaFornecedor';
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

  useEffect(() => {
    setExtra(null);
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

  return (
    <article className="cartao relatorio ficha">
      <h2>Ficha ESG do fornecedor · {dados.periodo.nome}</h2>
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
    </article>
  );
}
