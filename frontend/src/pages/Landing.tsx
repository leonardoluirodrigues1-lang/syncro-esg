import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { aquecerServidor, lerToken } from '../api';
// Fontes self-hosted (sem Google Fonts), só neste chunk. O Fontsource já usa font-display: swap.
import '@fontsource/newsreader/400-italic.css';
import Folhas, { FolhaMarca } from '../components/Folhas';
import '../landing.css';
import { salvarTema } from '../tema';

const TITULO = 'Syncro ESG — metas ESG para pequenas empresas';
const DEMO = '/login?demo=1';
// Blocos que aparecem com fade ao entrar na tela (animacoes.css, .l-revelar).
const REVELAR = '.l-como h2, .l-esg-frase, .l-esg-porque, .l-como-lista li, .l-painel h2, .l-topo-figura, .l-passos h2, .l-passo, .l-nota-grade, .l-cta-grade';

// Logado: no lugar de "Ver a demonstração" / "Ver demo", um botão que leva ao painel
// ("Ver a demonstração"; no menu de cima, "Entrar na demo").
function BotaoDemo({
  texto,
  classe = 'l-botao',
  textoLogado = 'Ver a demonstração',
}: {
  texto: string;
  classe?: string;
  textoLogado?: string;
}) {
  return lerToken() ? (
    <Link to="/painel" className={classe}>
      {textoLogado}
    </Link>
  ) : (
    <Link to={DEMO} className={classe}>
      {texto}
    </Link>
  );
}

// Mesma preferência de Configurações → Aparência (tema.ts, data-tema no <html>): alterna entre claro e escuro.
function BotaoTema() {
  const [escuro, setEscuro] = useState(() => document.documentElement.dataset.tema === 'escuro');
  function alternar() {
    salvarTema(escuro ? 'claro' : 'escuro');
    setEscuro(!escuro);
  }
  return (
    <button type="button" className="l-botao-tema" aria-label="Alternar tema" aria-pressed={escuro} onClick={alternar}>
      {/* No escuro mostra o sol (volta ao claro); no claro, a lua. */}
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        {escuro ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </>
        ) : (
          <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
        )}
      </svg>
    </button>
  );
}

// Página pública de apresentação, sempre em "/" (logado ou não).
export default function Landing() {
  // Só o <title> muda na landing; as metatags (description, og:*) ficam fixas no index.html.
  useEffect(aquecerServidor, []);
  // Sem JS, sem IntersectionObserver ou com menos movimento, nada recebe a classe: tudo fica visível.
  useEffect(() => {
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (!entrada.isIntersecting) continue;
          entrada.target.classList.add('l-visivel');
          observador.unobserve(entrada.target); // uma vez só
        }
      },
      { rootMargin: '0px 0px -40px 0px' },
    );
    document.querySelectorAll(REVELAR).forEach((alvo) => {
      alvo.classList.add('l-revelar');
      observador.observe(alvo);
    });
    return () => observador.disconnect();
  }, []);
  useEffect(() => {
    const tituloAnterior = document.title;
    document.title = TITULO;
    return () => {
      document.title = tituloAnterior;
    };
  }, []);

  return (
    <div className="landing">
      <a href="#principal" className="pular-conteudo">
        Pular para o conteúdo
      </a>
      <Menu />
      <main id="principal" tabIndex={-1}>
        <Topo />
        <OQueEEsg />
        <ComoFunciona />
        <Painel />
        <Recursos />
        <Nota />
        <Chamada />
      </main>
      <Rodape />
    </div>
  );
}

// Menu e rodapé também servem à página /privacidade: os links das seções levam à landing ("/#...").
export function Menu() {
  return (
    <header className="l-menu">
      <div className="l-caixa l-menu-linha">
        <a href="/#principal" className="l-marca">
          <FolhaMarca />
          Syncro ESG
        </a>
        <nav className="l-menu-links" aria-label="Seções da página">
          <a href="/#como-funciona">Como funciona</a>
          <a href="/#nota">Como a nota é calculada</a>
          <a href="#sobre">Sobre o projeto</a>
        </nav>
        <div className="l-menu-acoes">
          <BotaoTema />
          {lerToken() ? (
            <BotaoDemo texto="Ver demo" textoLogado="Entrar na demo" />
          ) : (
            <>
              <BotaoDemo texto="Ver demo" classe="l-link-entrar" />
              <Link to="/login" className="l-botao">
                Entrar
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function Topo() {
  return (
    <section className="l-topo" aria-labelledby="titulo-topo">
      {/* Ramos entrando pelos cantos de cima: moldura, longe do texto. */}
      <Folhas lugar="topo-direita" />
      <Folhas lugar="topo-esquerda" />
      <div className="l-caixa">
        <div className="l-topo-grade">
          <h1 id="titulo-topo">
            A sua pequena empresa já faz ESG. <em>O Syncro mostra quanto.</em>
          </h1>
          <div className="l-topo-lado">
            <p>
              Plataforma para pequenas empresas descobrirem, organizarem e provarem o que já fazem em ESG — e
              responderem ao cliente e ao banco que pedem isso.
            </p>
            <div className="l-topo-acoes">
              {/* Logado, /login e /cadastro já levam ao painel (App.tsx). */}
              <Link to="/login" className="l-botao">
                Entrar
              </Link>
              <Link to="/cadastro" className="l-botao l-botao-secundario">
                Criar conta
              </Link>
              <BotaoDemo texto="Ver a demonstração" classe="l-link-sublinhado" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Para quem nunca ouviu falar: o que é cada letra, com exemplos do dia a dia de uma pequena empresa.
const PILARES_ESG = [
  ['e', 'E', 'Ambiental', 'Conta de luz e água, lixo e reciclagem, emissões.'],
  ['s', 'S', 'Social', 'Treinar a equipe, bem-estar, ações no bairro, diversidade.'],
  ['g', 'G', 'Governança', 'Regras de ética por escrito, transparência, prestar contas.'],
];

function OQueEEsg() {
  return (
    <section id="o-que-e-esg" className="l-como l-esg" aria-labelledby="titulo-esg">
      <div className="l-caixa">
        <h2 id="titulo-esg">O que é ESG?</h2>
        <p className="l-esg-frase">
          ESG é como uma empresa cuida do meio ambiente, das pessoas e da forma como é administrada.
        </p>
        <ul className="l-como-lista">
          {PILARES_ESG.map(([pilar, letra, nome, exemplos]) => (
            <li key={pilar} className={`l-esg-card l-esg-${pilar}`}>
              <h3>
                <span className="l-esg-letra" aria-hidden="true">
                  {letra}
                </span>{' '}
                {nome}
              </h3>
              <p>Ex.: {exemplos}</p>
            </li>
          ))}
        </ul>
        <p className="l-esg-porque">
          <strong>Por que isso importa para a sua empresa:</strong> clientes grandes cobram dos fornecedores, bancos
          oferecem crédito mais barato e a empresa se prepara para o clima.
        </p>
      </div>
    </section>
  );
}

// O caminho de quem usa, em 3 passos curtos (o detalhe de cada recurso vem mais abaixo).
const COMO_FUNCIONA = [
  ['Responda o diagnóstico', 'Doze perguntas de sim ou não e o consumo da conta de luz.'],
  ['Transforme em metas', 'Cada recomendação vira uma meta do trimestre com um clique.'],
  ['Acompanhe no painel', 'Lance os números do mês e veja o que está em dia e o que atrasou.'],
];

function ComoFunciona() {
  return (
    <section id="como-funciona" className="l-como" aria-labelledby="titulo-como-funciona">
      <Folhas lugar="solta-1" variante="folha" />
      <Folhas lugar="solta-2" variante="folha" />
      <div className="l-caixa">
        <h2 id="titulo-como-funciona">Como funciona</h2>
        <ol className="l-como-lista">
          {COMO_FUNCIONA.map(([titulo, texto], i) => (
            <li key={titulo}>
              <span className="l-passo-numero" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3>{titulo}</h3>
              <p>{texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Painel() {
  return (
    <section className="l-painel" aria-labelledby="titulo-painel">
      <div className="l-caixa">
        <h2 id="titulo-painel">É assim que fica o seu painel</h2>
        <figure className="l-topo-figura">
          <img
            src="/landing/landing-painel.webp"
            width={1200}
            height={750}
            loading="lazy"
            alt="Painel do Syncro ESG: nota geral da empresa, notas de Ambiental, Social e Governança, situação das metas do trimestre e emissões de CO₂."
          />
          <figcaption>Dados da empresa de demonstração.</figcaption>
        </figure>
      </div>
    </section>
  );
}

// Metas da empresa demo como o seed as deixa no dia da apresentação (npm run db:seed -- 2026-12-09):
// ritmo esperado = 69/91 dias do 4º tri = 76%; no prazo = ritmo + 5; atenção = ritmo - 12; em risco = ritmo - 40
// (progressoPara em backend/scripts/seed-demo.mjs). Mesma regra da view: desvio = progresso - ritmo esperado.
const RITMO_HOJE = 76;
const METAS_DEMO: [string, number, 'no_prazo' | 'atencao' | 'em_risco', string][] = [
  ['Consumo de energia elétrica', 81, 'no_prazo', 'No prazo'],
  ['Fornecedores com código de conduta', 81, 'no_prazo', 'No prazo'],
  ['Consumo de água', 64, 'atencao', 'Atenção'],
  ['Mulheres em cargos de liderança', 36, 'em_risco', 'Em risco'],
];

const PILARES_DEMO: [string, number][] = [
  ['Ambiental', 81],
  ['Social', 55],
  ['Governança', 87],
];

function TelaMetas() {
  return (
    <div className="l-tela">
      <p className="l-tela-titulo">Metas do trimestre</p>
      <ul className="l-metas">
        {METAS_DEMO.map(([nome, progresso, status, rotulo]) => (
          <li key={nome}>
            <span className="l-meta-nome">{nome}</span>
            <span className="l-barra">
              <span className={`l-barra-cheia l-cor-${status}`} style={{ width: `${progresso}%` }} />
              <span className="l-barra-hoje" style={{ left: `${RITMO_HOJE}%` }} />
            </span>
            <span className={`selo selo-${status}`}>{rotulo}</span>
          </li>
        ))}
      </ul>
      <p className="l-tela-legenda">
        <span className="l-legenda-hoje" /> onde a meta deveria estar hoje
      </p>
    </div>
  );
}

function TelaEmissoes() {
  return (
    <div className="l-tela">
      <p className="l-tela-titulo">Lançar consumo de energia</p>
      <div className="l-campos">
        <span className="l-campo">
          <span className="l-campo-rotulo">Mês</span>
          <span className="l-campo-valor">setembro de 2026</span>
        </span>
        <span className="l-campo">
          <span className="l-campo-rotulo">Consumo (kWh)</span>
          <span className="l-campo-valor l-mono">4.144</span>
        </span>
      </div>
      <div className="l-conta">
        <span className="l-campo-rotulo">Emissões do escopo 2</span>
        <span className="l-mono">
          4.144 kWh × 0,0462 tCO₂/MWh ÷ 1.000 = <strong>0,191 tCO₂e</strong>
        </span>
      </div>
    </div>
  );
}

// Ficha para questionário de cliente: 3 perguntas com as respostas da demo (Padaria Estrela, 4º tri).
const FICHA_DEMO: [string, string][] = [
  ['A empresa mede o consumo de energia?', 'Sim: média de 4.067 kWh por mês'],
  ['Ações na comunidade registradas', '2 ações (doação de pães)'],
  ['% de fornecedores com código de conduta', '75,2%'],
];

function TelaFicha() {
  return (
    <div className="l-tela">
      <div className="l-relatorio-topo">
        <p className="l-tela-titulo">Ficha para questionário de cliente</p>
        <span className="l-botao l-botao-falso">Copiar respostas</span>
      </div>
      <dl className="l-ficha">
        {FICHA_DEMO.map(([pergunta, resposta]) => (
          <div key={pergunta}>
            <dt className="l-campo-rotulo">{pergunta}</dt>
            <dd>{resposta}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function TelaRelatorio() {
  return (
    <div className="l-tela">
      <div className="l-relatorio-topo">
        <p className="l-tela-titulo">Relatório ESG do trimestre</p>
        <span className="l-botao l-botao-falso">Baixar PDF</span>
      </div>
      <div className="l-relatorio-geral">
        <span className="l-mono l-relatorio-nota">75</span>
        <span className="l-campo-rotulo">Nota geral</span>
      </div>
      <ul className="l-relatorio-pilares">
        {PILARES_DEMO.map(([pilar, nota]) => (
          <li key={pilar}>
            <span>{pilar}</span>
            <span className="l-barra">
              <span className="l-barra-cheia l-cor-pilar" style={{ width: `${nota}%` }} />
            </span>
            <span className="l-mono">{nota}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const PASSOS = [
  {
    titulo: 'Avisa quando uma meta atrasou',
    texto:
      'O Syncro compara o progresso de cada meta com o tempo que já passou e marca o que está em dia, em atenção ou atrasado.',
    resumo:
      'Exemplo de tela: quatro metas da empresa de demonstração. Consumo de energia e fornecedores com código de conduta estão no prazo, consumo de água está em atenção e mulheres em cargos de liderança está em risco.',
    tela: <TelaMetas />,
  },
  {
    titulo: 'Transforma conta de luz em emissões',
    texto:
      'Você lança o consumo em kWh e o sistema converte em toneladas de CO₂, com o fator oficial do MCTI.',
    resumo:
      'Exemplo de tela: 4.144 kWh em setembro de 2026, vezes 0,0462 tCO₂ por MWh, divididos por 1.000, dão 0,191 tonelada de CO₂ equivalente.',
    tela: <TelaEmissoes />,
  },
  {
    titulo: 'Gera o relatório que o cliente pede',
    texto:
      'Um PDF por pilar, com metas, números e nota, para o cliente, o banco ou o edital.',
    resumo: 'Exemplo de tela: relatório com nota geral 75, Ambiental 81, Social 55 e Governança 87, e o botão Baixar PDF.',
    tela: <TelaRelatorio />,
  },
  {
    titulo: 'Responde o questionário do seu cliente',
    texto: 'O cliente grande pediu informações ESG? A ficha sai pronta para copiar e colar.',
    resumo:
      'Exemplo de tela: ficha com três perguntas e respostas da empresa de demonstração (consumo de energia, ações na comunidade e fornecedores com código de conduta) e o botão Copiar respostas.',
    tela: <TelaFicha />,
  },
];

function Recursos() {
  return (
    <section id="recursos" className="l-passos" aria-labelledby="titulo-recursos">
      <div className="l-caixa">
        <h2 id="titulo-recursos">Quatro coisas que a planilha não faz por você.</h2>
        <ol className="l-passos-lista">
          {PASSOS.map((passo, i) => (
            <li key={passo.titulo} className={i % 2 ? 'l-passo l-passo-invertido' : 'l-passo'}>
              <div className="l-passo-texto">
                <span className="l-passo-numero" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3>{passo.titulo}</h3>
                <p>{passo.texto}</p>
                <p className="l-so-leitor">{passo.resumo}</p>
              </div>
              {/* Mini-tela estática só para ver; o resumo acima é o que o leitor de tela lê. */}
              <div className="l-moldura" aria-hidden="true">
                {passo.tela}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// Mesmas fórmulas de db/schema.sql (vw_score_pilar, vw_meta_status) e painel.service.ts.
const FORMULAS = `nota do pilar = 0,7 × progresso das metas + 0,3 × cobertura
nota geral    = 0,4 × Ambiental + 0,3 × Social + 0,3 × Governança
status        = progresso comparado com o tempo já decorrido`;

function Nota() {
  return (
    <section id="nota" className="l-nota" aria-labelledby="titulo-nota">
      <div className="l-caixa l-nota-grade">
        <div className="l-nota-texto">
          <h2 id="titulo-nota">Sem caixa-preta.</h2>
          <p>
            Toda nota do painel pode ser refeita à mão: os pesos estão aqui ao lado. O fator de emissão é o oficial do
            MCTI, e cada indicador aponta o ODS da ONU a que se liga.
          </p>
        </div>
        <pre className="l-formulas">
          <code>{FORMULAS}</code>
        </pre>
      </div>
    </section>
  );
}

function Chamada() {
  return (
    <section className="l-cta" aria-labelledby="titulo-cta">
      <div className="l-caixa l-cta-grade">
        <div className="l-cta-texto">
          <h2 id="titulo-cta">Veja o painel com os dados de uma empresa de demonstração.</h2>
          <p>Sem criar conta: a demo já vem com metas e registros.</p>
          <p>E mostra onde buscar crédito verde com o que a empresa já tem.</p>
        </div>
        <div className="l-cta-acoes">
          <BotaoDemo texto="Ver a demonstração" classe="l-botao l-botao-claro" />
          <Link to="/cadastro" className="l-botao l-botao-contorno-claro">
            Criar conta
          </Link>
        </div>
      </div>
    </section>
  );
}

export function Rodape() {
  return (
    <footer id="sobre" className="l-rodape">
      <Folhas lugar="rodape" />
      <div className="l-caixa l-rodape-linha">
        <p>Syncro ESG · Projeto Integrador 2 · IFSP São José do Rio Preto, 2026</p>
        <p>Leonardo Luís Rodrigues e Cauê Alberto André · Orientação: Profa. Dra. Lairce Castanhera</p>
        <p>
          <Link to="/privacidade">Política de privacidade</Link>
        </p>
      </div>
    </footer>
  );
}
