import type { DadosRelatorio } from '../tipos';

// Ficha ESG do fornecedor (aba da tela Relatório): respostas prontas para o questionário ESG de um cliente.
export default function FichaFornecedor({ dados }: { dados: DadosRelatorio }) {
  return (
    <article className="cartao relatorio ficha">
      <h2>Ficha ESG do fornecedor · {dados.periodo.nome}</h2>
    </article>
  );
}
