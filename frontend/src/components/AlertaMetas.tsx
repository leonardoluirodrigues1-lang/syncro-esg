import { Link } from 'react-router-dom';
import AlertaFechavel from './AlertaFechavel';
import { STATUS } from '../formatos';
import type { Meta } from '../tipos';

// Aviso no topo de Metas (RF009; no Painel o resumo faz esse papel). Só aparece no trimestre em andamento:
// nos encerrados o status já é final (Atingida / Não atingida).
// Compacto: ícone, quantas metas, um chip por meta na cor do status e a borda na cor do pior status.
export default function AlertaMetas({ metas, comLink = true }: { metas: Meta[]; comLink?: boolean }) {
  const precisam = metas.filter((m) => m.status === 'em_risco' || m.status === 'atencao');
  if (precisam.length === 0) return null;

  const risco = precisam.some((m) => m.status === 'em_risco');
  const texto =
    precisam.length === 1 ? '1 meta precisa de atenção' : `${precisam.length} metas precisam de atenção`;
  return (
    <AlertaFechavel className={`alerta-metas ${risco ? 'alerta-risco' : 'alerta-atencao'}`} role="status">
      <svg className="alerta-icone" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="M8 1.8 15 14.2H1Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M8 6.2v3.6M8 11.9v.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <strong>{texto}</strong>
      {/* Quando são todas as metas da lista, os chips só repetiriam a tabela: fica só a contagem. */}
      {precisam.length < metas.length && (
        <ul className="alerta-chips">
          {precisam.map((m) => (
            <li key={m.id} className={`selo selo-${m.status}`} title={m.indicador}>
              <span className="visualmente-oculto">{STATUS[m.status]}: </span>
              {m.indicador}
            </li>
          ))}
        </ul>
      )}
      {comLink && <Link to="/metas">Ver metas</Link>}
    </AlertaFechavel>
  );
}
