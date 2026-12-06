import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import CabecalhoPagina from '../components/CabecalhoPagina';
import { ENE_01, GOV_01 } from '../diagnostico/calculoDiagnostico';
import type { Acao, DadosPainel } from '../tipos';

// Programas de crédito verde. Só o que as fontes dizem: não inventar taxas nem condições.
const FONTES = [
  {
    nome: 'Empreender Clima',
    quem: 'governo federal, MEMP + BNDES + Sebrae',
    texto: 'crédito a partir de 4,4% ao ano, até 100% de financiamento de projetos sustentáveis.',
    url: 'https://agenciagov.ebc.com.br/noticias/202511/governo-brasileiro-lanca-plataforma-digital-que-oferece-credito-verde-com-juros-reduzidos-a-pequenos-negocios',
  },
  {
    nome: 'Acredita Sustentabilidade',
    quem: 'Sebrae/Fampe',
    texto: 'aval para crédito verde de micro e pequenas empresas.',
    url: 'https://agenciasebrae.com.br/?p=35185',
  },
];

export default function CreditoVerde() {
  const [painel, setPainel] = useState<DadosPainel | null>(null);
  const [acoes, setAcoes] = useState<Acao[]>([]);
  const [erro, setErro] = useState('');

  // Os mesmos GETs do Painel e de Registrar ações, sem periodoId: o trimestre atual.
  useEffect(() => {
    Promise.all([api<DadosPainel>('/painel'), api<Acao[]>('/acoes')])
      .then(([p, a]) => {
        setPainel(p);
        setAcoes(a);
      })
      .catch((e) => setErro(e.message));
  }, []);

  // Políticas internas publicadas (GOV-01) lançadas no trimestre.
  const politicas = acoes.filter((a) => a.codigo === 'GOV-01').reduce((total, a) => total + Number(a.valor), 0);

  // O que a empresa já tem para mostrar ao banco. "estado" é o que aparece ao lado do ✓.
  const itens = painel
    ? [
        {
          nome: 'Relatório ESG gerado',
          feito: painel.primeirosPassos.relatorio,
          estado: 'sim',
          link: <Link to="/relatorio">Abrir o relatório</Link>,
        },
        {
          nome: 'Metas ativas',
          feito: painel.metas.length > 0,
          estado: painel.metas.length === 1 ? '1 meta' : `${painel.metas.length} metas`,
          link: <Link to="/metas">Ver metas</Link>,
        },
        {
          nome: 'Emissões calculadas',
          feito: painel.emissoes.kwh > 0,
          estado: 'sim',
          link: (
            <Link to="/acoes" state={{ indicadorId: ENE_01 }}>
              Lançar a conta de luz
            </Link>
          ),
        },
        {
          nome: 'Políticas registradas',
          feito: politicas > 0,
          estado: politicas === 1 ? '1 política' : `${politicas} políticas`,
          link: (
            <Link to="/acoes" state={{ indicadorId: GOV_01 }}>
              Registrar política
            </Link>
          ),
        },
      ]
    : [];

  return (
    <>
      <CabecalhoPagina
        titulo="Crédito verde: o ESG que vira juros menores"
        descricao="Bancos e programas públicos oferecem crédito mais barato para projetos sustentáveis, como placa solar, equipamento que gasta menos energia e reciclagem. Para pedir, ajuda mostrar o que a empresa já faz em ESG."
      />

      <section className="cartao">
        <h2>O que você já tem</h2>
        {erro && <p className="mensagem-erro">{erro}</p>}
        {!painel && !erro && <p className="texto-suave">Carregando...</p>}
        <ul className="checklist">
          {itens.map((item) => (
            <li key={item.nome}>
              <span className={item.feito ? 'feito' : 'falta'}>{item.feito ? `✓ ${item.estado}` : 'ainda não'}</span>
              <span>{item.nome}</span>
              {item.link}
            </li>
          ))}
        </ul>
        <p className="nota">Metas, emissões e políticas contam o trimestre atual.</p>
      </section>

      <section className="cartao">
        <h2>Onde procurar</h2>
        <ul className="lista-fontes">
          {FONTES.map((f) => (
            <li key={f.nome}>
              <a href={f.url} target="_blank" rel="noopener">
                {f.nome}
                <span className="visualmente-oculto"> (abre em nova aba)</span>
              </a>{' '}
              ({f.quem}): {f.texto}
            </li>
          ))}
        </ul>
      </section>

      <p className="nota">Informação de referência, não é oferta nem análise de crédito.</p>
    </>
  );
}
