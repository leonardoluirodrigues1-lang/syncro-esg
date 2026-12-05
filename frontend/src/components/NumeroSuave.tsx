import { useEffect, useRef, useState } from 'react';

const DURACAO_MS = 500; // a contagem nunca passa de 0,5 s

// Número que conta até o valor: de 0 ao abrir a tela e do valor anterior quando muda (ex.: simulador).
// Quem pediu menos movimento no sistema vê o número final direto.
export default function NumeroSuave({ valor, formatar }: { valor: number; formatar: (n: number) => string }) {
  const [mostrado, setMostrado] = useState(0);
  const atual = useRef(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      atual.current = valor;
      setMostrado(valor);
      return;
    }
    const inicio = atual.current;
    const t0 = performance.now();
    let quadro = 0;
    const passo = (agora: number) => {
      const fracao = Math.min(1, (agora - t0) / DURACAO_MS);
      const suave = 1 - (1 - fracao) ** 3; // ease-out: rápido no começo, devagar no fim
      atual.current = inicio + (valor - inicio) * suave;
      setMostrado(atual.current);
      if (fracao < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valor]);
  return <>{formatar(mostrado)}</>;
}
