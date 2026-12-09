// Tutorial de primeiro acesso (RNF006): quando abre sozinho.
// - Cadastro concluído e entrada na conta demo deixam um pedido na sessão (sessionStorage).
// - O Layout atende o pedido quando o perfil carrega; contas normais que já viram não abrem de novo.
// - A demo abre a cada login (o pedido é da sessão e nunca marcamos a demo como "vista").

const PEDIDO = 'syncro_tutorial_pedido';
const VISTO = 'syncro_tutorial_visto:'; // + e-mail da conta, em localStorage

// Regra pura (testada em test/tutorial.test.ts).
export function deveAbrirTutorial({ pedido, demo, visto }: { pedido: boolean; demo: boolean; visto: boolean }) {
  return pedido && (demo || !visto);
}

// Storage pode falhar (modo privado, bloqueio do navegador): sem ele, o tutorial só não abre sozinho.
function ler(storage: () => Storage, chave: string) {
  try {
    return storage().getItem(chave) !== null;
  } catch {
    return false;
  }
}

function gravar(storage: () => Storage, chave: string, valor: string | null) {
  try {
    if (valor === null) storage().removeItem(chave);
    else storage().setItem(chave, valor);
  } catch {
    // sem armazenamento: segue sem lembrar
  }
}

export const pedirTutorial = () => gravar(() => sessionStorage, PEDIDO, '1');
export const tutorialPedido = () => ler(() => sessionStorage, PEDIDO);

export const tutorialVisto = (email: string) => ler(() => localStorage, VISTO + email);

// Ao fechar: o pedido foi atendido; conta normal fica marcada como "vista" (a demo não).
export function concluirTutorial(email: string, demo: boolean) {
  gravar(() => sessionStorage, PEDIDO, null);
  if (!demo) gravar(() => localStorage, VISTO + email, '1');
}
