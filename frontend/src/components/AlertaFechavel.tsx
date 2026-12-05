import { useState, type HTMLAttributes } from 'react';

// Faixa de aviso com um X para fechar (alerta de metas em Metas e no Painel).
// O "fechado" fica só no estado do componente: ao sair da tela e voltar, o aviso aparece de novo.
// Não use em erros de formulário nem em explicações fixas: essas precisam continuar visíveis.
export default function AlertaFechavel({ className = '', children, ...atributos }: HTMLAttributes<HTMLDivElement>) {
  const [saindo, setSaindo] = useState(false); // tocando a animação de saída (animacoes.css)
  const [fechado, setFechado] = useState(false);
  if (fechado) return null;

  function fechar() {
    // Sem animação (prefers-reduced-motion), o animationend nunca chega: fecha na hora.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setFechado(true);
    else setSaindo(true);
    // O botão vai sumir: o foco volta para o conteúdo da página, sem rolar a tela.
    document.getElementById('conteudo')?.focus({ preventScroll: true });
  }

  return (
    <div
      {...atributos}
      className={`${className} alerta-fechavel ${saindo ? 'saindo' : ''}`}
      onAnimationEnd={(e) => saindo && e.target === e.currentTarget && setFechado(true)}
    >
      {children}
      <button type="button" className="botao-fechar" aria-label="Fechar aviso" onClick={fechar}>
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}
