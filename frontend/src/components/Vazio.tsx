import type { ReactNode } from 'react';
import Folhas from './Folhas';

// Estado vazio ("Nenhuma meta...", "Nenhum lançamento..."): o texto com um broto ao lado.
export default function Vazio({ children }: { children: ReactNode }) {
  return (
    <p className="texto-suave estado-vazio">
      <Folhas lugar="vazio" variante="broto" />
      {children}
    </p>
  );
}
