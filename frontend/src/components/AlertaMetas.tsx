import { Link } from 'react-router-dom';
import type { Meta } from '../tipos';

// Aviso no topo do Painel e de Metas (RF009). Só aparece no trimestre em andamento:
// nos encerrados o status já é final (Atingida / Não atingida).
export default function AlertaMetas({ metas, comLink = true }: { metas: Meta[]; comLink?: boolean }) {
  const precisam = metas.filter((m) => m.status === 'em_risco' || m.status === 'atencao');
  if (precisam.length === 0) return null;

  const risco = precisam.some((m) => m.status === 'em_risco');
  const texto =
    precisam.length === 1 ? '1 meta precisa de atenção' : `${precisam.length} metas precisam de atenção`;
  return (
    <p className={`alerta-metas ${risco ? 'alerta-risco' : 'alerta-atencao'}`} role="status">
      <strong>{texto}:</strong> {precisam.map((m) => m.indicador).join(', ')}.
      {comLink && <Link to="/metas">Ver metas</Link>}
    </p>
  );
}
