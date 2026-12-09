import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

// Ícones em traço verde, no estilo da folha da marca.
const icone = (desenho: ReactNode) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {desenho}
  </svg>
);

const PASSOS: { titulo: string; texto: string; icone: ReactNode }[] = [
  {
    titulo: 'Bem-vindo ao Syncro',
    texto: 'Em 5 passos rápidos você vê como usar. Leva menos de 1 minuto.',
    icone: icone(<><path d="M5 19C5 10 11 5 20 4c0 9-5 15-14 15z" /><path d="M5 19l9-9" /></>),
  },
  {
    titulo: 'Comece pelo Diagnóstico Rápido',
    texto: 'Responda 12 perguntas de sim ou não e veja onde sua empresa está e o que fazer primeiro.',
    icone: icone(<><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4h6v3H9zM9 14l2 2 4-4" /></>),
  },
  {
    titulo: 'Registre todo mês',
    texto:
      'Em Registrar ações, lance a conta de luz, a de água e o que a empresa fez. É daqui que saem a nota e as emissões.',
    icone: icone(<><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4M12 13v4M10 15h4" /></>),
  },
  {
    titulo: 'Defina metas',
    texto: 'Escolha aonde quer chegar no trimestre. O Syncro avisa quando uma meta está atrasada.',
    icone: icone(<><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="0.6" /></>),
  },
  {
    titulo: 'Mostre seus resultados',
    texto: 'No Relatório, baixe o PDF ou copie a Ficha para responder ao cliente ou ao banco.',
    icone: icone(<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M12 11v6M9 14l3 3 3-3" /></>),
  },
];

// Tutorial de primeiro acesso: janela central com 5 passos (quando abre sozinho: src/tutorial.ts).
// <dialog> com showModal(): o resto da tela fica inerte (foco preso aqui dentro) e Esc fecha.
export default function Tutorial({ aoFechar }: { aoFechar: () => void }) {
  const janela = useRef<HTMLDialogElement>(null);
  const [passo, setPasso] = useState(0);
  const navegar = useNavigate();
  const ultimo = passo === PASSOS.length - 1;
  const atual = PASSOS[passo];

  useEffect(() => {
    const dialogo = janela.current;
    // Sem close() na limpeza: o close dispararia o onClose (no StrictMode, logo depois de abrir).
    // Ao desmontar, o <dialog> sai do DOM e o navegador já o tira da frente.
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);

  function irPara(destino: string) {
    aoFechar();
    navegar(destino);
  }

  return (
    <dialog
      ref={janela}
      className="tutorial"
      aria-labelledby="tutorial-titulo"
      aria-describedby="tutorial-texto"
      // Esc fecha o <dialog> pelo navegador (com ou sem o evento cancel); o close avisa o React.
      onClose={aoFechar}
    >
      <p className="tutorial-contagem">
        Passo {passo + 1} de {PASSOS.length}
      </p>
      <div className="tutorial-pontos" aria-hidden="true">
        {PASSOS.map((p, i) => (
          <span key={p.titulo} className={i <= passo ? 'tutorial-ponto feito' : 'tutorial-ponto'} />
        ))}
      </div>

      {/* A key recria o bloco a cada passo, e a animação de entrada roda de novo. */}
      <div key={passo} className="tutorial-passo">
        <div className="tutorial-icone">{atual.icone}</div>
        <h2 id="tutorial-titulo">{atual.titulo}</h2>
        <p id="tutorial-texto">{atual.texto}</p>
      </div>

      <div className="tutorial-botoes">
        <button type="button" className="botao botao-secundario" onClick={() => setPasso(passo - 1)} disabled={passo === 0}>
          Voltar
        </button>
        {ultimo ? (
          <>
            <button type="button" className="botao botao-secundario" onClick={() => irPara('/painel')}>
              Ir para o painel
            </button>
            <button type="button" className="botao" onClick={() => irPara('/diagnostico')} autoFocus>
              Fazer o diagnóstico
            </button>
          </>
        ) : (
          <button type="button" className="botao" onClick={() => setPasso(passo + 1)} autoFocus>
            Próximo
          </button>
        )}
      </div>
      <button type="button" className="tutorial-pular" onClick={aoFechar}>
        Pular tutorial
      </button>
    </dialog>
  );
}
