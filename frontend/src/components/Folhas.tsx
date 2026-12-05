// Enfeite de folhas, desenhado aqui mesmo em SVG (sem imagem externa). É só moldura:
// aria-hidden esconde do leitor de tela e o CSS (.folhas) tira o clique, esconde no PDF e abaixo de 480px.
//
// variante: ramo (galho com 7 folhas, o padrão), folha (uma folha solta) ou broto (para estados vazios).
// lugar: a posição e a opacidade, definidas no CSS (.folhas-<lugar>).
// tom: verde (sobre fundo claro ou escuro: usa as variáveis do tema) ou claro (sobre o cartão verde da nota).

type Lugar =
  | 'acesso' // login/cadastro: ramo grande da coluna da esquerda
  | 'acesso-canto' // login/cadastro: canto do lado do formulário
  | 'score' // cartão verde da nota
  | 'vazio' // estados vazios ("Nenhuma meta...")
  | 'passos' // cartão "Primeiros passos"
  | 'menu' // rodapé do menu lateral
  | 'cabecalho' // canto do cabeçalho do Painel
  | 'diagnostico' // abertura e resultado do Diagnóstico
  | 'topo-direita' // landing: canto superior direito (o único que balança)
  | 'topo-esquerda' // landing: canto superior esquerdo
  | 'solta-1' // landing, "Como funciona"
  | 'solta-2'
  | 'rodape' // landing: rodapé
  | 'nota' // landing: "Sem caixa-preta"
  | 'cta'; // landing: chamada final

// [cor, opacidade] de cada folha; no tom verde, as cores vêm do tema (claro ou escuro).
const TONS: Record<'verde' | 'claro', { galho: string; cores: [string, number][] }> = {
  verde: {
    galho: 'var(--verde-escuro)',
    cores: [
      ['var(--verde-escuro)', 1],
      ['var(--verde)', 1],
      ['var(--verde-escuro)', 0.8],
      ['var(--verde)', 0.7],
      ['var(--verde)', 0.5],
    ],
  },
  claro: {
    galho: '#cfe6d3',
    cores: [
      ['#ffffff', 1],
      ['#cfe6d3', 1],
      ['#a9d3b0', 1],
      ['#e7f3e9', 1],
      ['#ffffff', 1],
    ],
  },
};

// Formato de uma folha (a mesma do logo), com a nervura do meio.
function Folha({ cor, opacidade, transform }: { cor: string; opacidade: number; transform: string }) {
  return (
    <g transform={transform} fillOpacity={opacidade}>
      <path d="M0 0 C5 -9 19 -11 30 -4 C21 4 8 5 0 0 Z" fill={cor} />
      <path d="M1.5 -0.3 L26 -4" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="0.9" strokeLinecap="round" />
    </g>
  );
}

// Ramo: [x, y, giro, escala, índice da cor]
const RAMO = [
  [34, 68, -72, 1.1, 0],
  [56, 64, 22, 1, 1],
  [88, 55, -68, 1.25, 2],
  [112, 47, 18, 1.05, 1],
  [142, 35, -62, 1, 0],
  [162, 27, 14, 0.9, 3],
  [180, 19, -40, 0.7, 4],
];

export default function Folhas({
  lugar,
  tom = 'verde',
  variante = 'ramo',
}: {
  lugar: Lugar;
  tom?: 'verde' | 'claro';
  variante?: 'ramo' | 'folha' | 'broto';
}) {
  const { galho, cores } = TONS[tom];
  const classe = `folhas folhas-${lugar}`;

  if (variante === 'folha') {
    return (
      <svg className={classe} viewBox="0 0 40 30" aria-hidden="true" focusable="false">
        <Folha cor={cores[1][0]} opacidade={1} transform="translate(4 24) rotate(-35) scale(1.1)" />
      </svg>
    );
  }

  if (variante === 'broto') {
    // Caule saindo do chão e duas folhas abertas.
    return (
      <svg className={classe} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <path d="M8 37 H32" stroke={galho} strokeWidth="1.5" strokeLinecap="round" />
        <path d="M20 37 Q19 26 21 16" fill="none" stroke={galho} strokeWidth="1.8" strokeLinecap="round" />
        <Folha cor={cores[1][0]} opacidade={1} transform="translate(20 22) rotate(-155) scale(0.55)" />
        <Folha cor={cores[0][0]} opacidade={1} transform="translate(21 17) rotate(-35) scale(0.6)" />
      </svg>
    );
  }

  return (
    <svg className={classe} viewBox="0 0 200 80" aria-hidden="true" focusable="false">
      <path d="M8 74 Q90 60 194 12" fill="none" strokeWidth="2" strokeLinecap="round" stroke={galho} />
      {RAMO.map(([x, y, giro, escala, cor]) => (
        <Folha
          key={`${x}-${y}`}
          cor={cores[cor][0]}
          opacidade={cores[cor][1]}
          transform={`translate(${x} ${y}) rotate(${giro}) scale(${escala})`}
        />
      ))}
    </svg>
  );
}

// Folha da marca: uma folha só, antes de "Syncro" no logo (landing, menu, login, cadastro e relatório).
export function FolhaMarca() {
  return (
    <svg className="marca-folha" viewBox="-2 -14 34 20" aria-hidden="true" focusable="false">
      <g transform="rotate(-48 14 -4)">
        <path d="M0 0 C5 -9 19 -11 30 -4 C21 4 8 5 0 0 Z" fill="#3a9b4c" />
        <path d="M1.5 -0.3 L26 -4" stroke="#ffffff" strokeWidth="1.2" strokeLinecap="round" />
      </g>
    </svg>
  );
}
