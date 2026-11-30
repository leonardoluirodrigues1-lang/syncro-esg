import { STATUS } from '../formatos';
import type { Status } from '../tipos';

// Selo colorido: verde "No prazo"/"Atingida", âmbar "Atenção", vermelho "Em risco"/"Não atingida".
export default function SeloStatus({ status }: { status: Status }) {
  return <span className={`selo selo-${status}`}>{STATUS[status]}</span>;
}
