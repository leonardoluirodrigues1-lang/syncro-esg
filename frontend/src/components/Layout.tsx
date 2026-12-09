import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { api, sair } from '../api';
import Folhas, { FolhaMarca } from './Folhas';
import SenhaProvisoria from './SenhaProvisoria';
import Tutorial from './Tutorial';
import { concluirTutorial, deveAbrirTutorial, tutorialPedido, tutorialVisto } from '../tutorial';
import { PAPEIS } from '../formatos';
import type { Papel, Perfil } from '../tipos';

// Conta de demonstração da feira: o backend recusa (403) trocar e-mail e senha, alterar a empresa e excluir.
export const EMAIL_DEMO = 'demo@syncro.com';

// O que o Layout entrega às páginas (lido com useOutletContext).
export interface ContextoLayout {
  aoRenomearEmpresa: (nome: string) => void;
  demo: boolean; // esconde o que a demo não pode fazer
  papel: Papel | undefined; // undefined enquanto o perfil carrega
  podeEditar: boolean; // cria, edita e exclui ações e metas (gestor e responsável ESG)
  verTutorial: () => void; // Configurações > Ver tutorial
}

export default function Layout() {
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [tutorial, setTutorial] = useState(false);
  const { pathname } = useLocation();
  const demo = perfil?.email === EMAIL_DEMO;

  useEffect(() => {
    api<Perfil>('/auth/perfil')
      .then((p) => {
        setPerfil(p);
        // Pedido deixado pelo cadastro ou pela entrada na demo (src/tutorial.ts).
        const pedido = tutorialPedido();
        const demoAgora = p.email === EMAIL_DEMO;
        if (deveAbrirTutorial({ pedido, demo: demoAgora, visto: tutorialVisto(p.email) })) setTutorial(true);
        else if (pedido) concluirTutorial(p.email, demoAgora);
      })
      .catch(() => setPerfil(null));
  }, []);

  function fecharTutorial() {
    setTutorial(false);
    if (perfil) concluirTutorial(perfil.email, demo);
  }

  return (
    <div className="estrutura">
      {/* Primeiro item do Tab: leva direto ao conteúdo, sem passar pelo menu. */}
      <a href="#conteudo" className="pular-conteudo">
        Pular para o conteúdo
      </a>
      <aside className="menu-lateral">
        <div className="marca">
          <FolhaMarca />
          Syncro <span>ESG</span>
        </div>
        <nav>
          <NavLink to="/painel">
            Painel
          </NavLink>
          <NavLink to="/diagnostico">Diagnóstico Rápido</NavLink>
          <NavLink to="/acoes">Registrar ações</NavLink>
          <NavLink to="/metas">Metas</NavLink>
          <NavLink to="/relatorio">Relatório</NavLink>
          <NavLink to="/credito-verde">Crédito verde</NavLink>
          <NavLink to="/configuracoes">Configurações</NavLink>
        </nav>
        <Folhas lugar="menu" />
        <div className="menu-rodape">
          <span className="menu-empresa">{perfil?.empresa ?? ''}</span>
          {perfil && (
            <span className="menu-usuario">
              {perfil.nome} · {PAPEIS[perfil.papel]}
            </span>
          )}
          <button type="button" className="botao botao-secundario" onClick={() => sair()}>
            Sair
          </button>
        </div>
      </aside>
      <main id="conteudo" className="conteudo" tabIndex={-1}>
        {/* Configurações avisa aqui quando o nome da empresa muda: o rodapé do menu atualiza na hora. */}
        {/* Senha provisória: o backend recusa (403) o resto até a troca, então a tela pede só isso. */}
        {perfil?.trocar_senha ? (
          <SenhaProvisoria aoTrocar={() => setPerfil({ ...perfil, trocar_senha: false })} />
        ) : (
          // A key muda a cada tela: o React recria o bloco e a animação de entrada (animacoes.css) roda de novo.
          <div key={pathname} className="entrada-pagina">
            <Outlet
              context={
                {
                  aoRenomearEmpresa: (nome) => setPerfil((p) => (p ? { ...p, empresa: nome } : p)),
                  demo,
                  papel: perfil?.papel,
                  // Enquanto o perfil carrega, mostra os botões (o caso comum); o backend barra de qualquer jeito.
                  podeEditar: perfil?.papel !== 'visualizador',
                  verTutorial: () => setTutorial(true),
                } satisfies ContextoLayout
              }
            />
          </div>
        )}
        {/* Não abre por cima da troca obrigatória de senha provisória. */}
        {tutorial && !perfil?.trocar_senha && <Tutorial aoFechar={fecharTutorial} />}
      </main>
    </div>
  );
}
