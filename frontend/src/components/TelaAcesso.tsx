import type { ReactNode } from 'react';
import Folhas, { FolhaMarca } from './Folhas';

// Login e cadastro: à esquerda a marca, o título e o ramo grande (fundo claro, como a landing);
// à direita o formulário. Abaixo de 900px fica só o formulário (o título segue para o leitor de tela).
export default function TelaAcesso({ children }: { children: ReactNode }) {
  return (
    <div className="tela-acesso">
      <aside className="acesso-lado">
        <p className="marca">
          <FolhaMarca />
          Syncro <span>ESG</span>
        </p>
        <h1>Suas metas ESG em um só lugar</h1>
        <p className="acesso-frase">Gestão ESG para pequenas e médias empresas.</p>
        <Folhas lugar="acesso" />
      </aside>
      <main className="acesso-formulario">
        <Folhas lugar="acesso-canto" />
        {children}
      </main>
    </div>
  );
}

// Marca dentro do cartão: só aparece quando a coluna da esquerda some (abaixo de 900px).
export function MarcaCelular() {
  return (
    <p className="marca so-celular" aria-hidden="true">
      <FolhaMarca />
      Syncro <span>ESG</span>
    </p>
  );
}
