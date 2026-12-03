interface Props {
  fracao: number; // de 0 a 1
  cor: string;
  hoje?: number; // de 0 a 1: onde a meta deveria estar hoje (tempo decorrido do trimestre); sem valor, sem marcador
}

export default function Barra({ fracao, cor, hoje }: Props) {
  const largura = Math.max(0, Math.min(1, fracao)) * 100;
  return (
    <div className="barra" role="progressbar" aria-valuenow={Math.round(largura)} aria-valuemin={0} aria-valuemax={100}>
      <div className="barra-preenchida" style={{ width: `${largura}%`, background: cor }} />
      {hoje !== undefined && (
        <span className="barra-hoje" aria-hidden="true" style={{ left: `${Math.max(0, Math.min(1, hoje)) * 100}%` }} />
      )}
    </div>
  );
}

// Legenda do marcador, uma vez acima da lista de metas (como na mini-tela da landing).
export function LegendaHoje() {
  return (
    <p className="legenda-hoje">
      <span className="marca-hoje" aria-hidden="true" /> onde deveria estar hoje
    </p>
  );
}
