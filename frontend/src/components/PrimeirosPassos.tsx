import { Link } from 'react-router-dom';
import Barra from './Barra';
import Folhas from './Folhas';
import type { PrimeirosPassos as Passos } from '../tipos';

// Onboarding do painel: cada passo se marca sozinho a partir dos dados da empresa (GET /painel).
const PASSOS: { chave: keyof Passos; texto: string; link: string; destino: string }[] = [
  { chave: 'empresa', texto: 'Completar os dados da empresa (setor e porte)', link: '/configuracoes', destino: 'Configurações' },
  { chave: 'meta', texto: 'Criar a primeira meta do trimestre', link: '/metas', destino: 'Metas' },
  { chave: 'lancamento', texto: 'Registrar o primeiro lançamento', link: '/acoes', destino: 'Registrar ações' },
  { chave: 'relatorio', texto: 'Ver o relatório do trimestre', link: '/relatorio', destino: 'Relatório' },
];

export default function PrimeirosPassos({ passos }: { passos: Passos }) {
  const feitos = PASSOS.filter((p) => passos[p.chave]).length;
  if (feitos === PASSOS.length) return null;

  return (
    <section className="cartao primeiros-passos" aria-labelledby="titulo-primeiros-passos">
      <div className="linha-meta">
        <h2 id="titulo-primeiros-passos">Primeiros passos</h2>
        <Folhas lugar="passos" />
        <span className="texto-suave">
          {feitos} de {PASSOS.length}
        </span>
      </div>
      <Barra fracao={feitos / PASSOS.length} cor="var(--verde)" />
      <ol className="lista-passos">
        {PASSOS.map((p) => (
          <li key={p.chave} className={passos[p.chave] ? 'passo-feito' : undefined}>
            <span aria-hidden="true">{passos[p.chave] ? '✓' : '○'}</span>
            <span className="visualmente-oculto">{passos[p.chave] ? 'Feito: ' : 'A fazer: '}</span>
            {p.texto}
            {!passos[p.chave] && <Link to={p.link}>Ir para {p.destino}</Link>}
          </li>
        ))}
      </ol>
    </section>
  );
}
