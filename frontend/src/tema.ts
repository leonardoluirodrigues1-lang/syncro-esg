// Aparência (Configurações): claro, escuro ou automático (segue o sistema).
// O index.html aplica a mesma regra antes da primeira pintura, para a tela não piscar branca.

export type Tema = 'claro' | 'escuro' | 'automatico';

const CHAVE_TEMA = 'syncro_tema';
const SISTEMA_ESCURO = window.matchMedia('(prefers-color-scheme: dark)');

// Sem escolha salva, fica claro (como sempre foi).
export function lerTema(): Tema {
  try {
    const salvo = localStorage.getItem(CHAVE_TEMA);
    return salvo === 'escuro' || salvo === 'automatico' ? salvo : 'claro';
  } catch {
    return 'claro'; // localStorage bloqueado (modo privado)
  }
}

// O CSS só conhece data-tema="escuro" (estilos.css); qualquer outro caso é o tema claro.
export function aplicarTema(tema = lerTema()) {
  const escuro = tema === 'escuro' || (tema === 'automatico' && SISTEMA_ESCURO.matches);
  if (escuro) document.documentElement.dataset.tema = 'escuro';
  else delete document.documentElement.dataset.tema;
}

export function salvarTema(tema: Tema) {
  // Classe só durante a troca: as cores mudam em 200 ms (animacoes.css) em vez de piscar.
  document.documentElement.classList.add('trocando-tema');
  setTimeout(() => document.documentElement.classList.remove('trocando-tema'), 300);
  try {
    localStorage.setItem(CHAVE_TEMA, tema);
  } catch {
    // sem armazenamento: vale só até recarregar a página
  }
  aplicarTema(tema);
}

// No automático, acompanha quando o sistema troca de claro para escuro (ex.: à noite).
SISTEMA_ESCURO.addEventListener('change', () => aplicarTema());
