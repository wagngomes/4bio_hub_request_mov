import { createFileRoute } from "@tanstack/react-router";

import { PaginaDaSolicitacao } from "@/interface/paginas/solicitacoes/pagina-da-solicitacao";

interface BuscaDaSolicitacao {
  /** Abre o modal "Adicionar itens" ao chegar. */
  adicionar?: true;
}

export const Route = createFileRoute("/_autenticado/solicitacoes/$id")({
  validateSearch: (busca: Record<string, unknown>): BuscaDaSolicitacao =>
    busca["adicionar"] === true || busca["adicionar"] === "true" ? { adicionar: true } : {},
  head: () => ({ meta: [{ title: "Solicitação · Transferências entre CDs" }] }),
  component: RotaDaSolicitacao,
});

function RotaDaSolicitacao() {
  const { id } = Route.useParams();
  const { adicionar } = Route.useSearch();
  const navegar = Route.useNavigate();

  return (
    <PaginaDaSolicitacao
      key={id}
      id={id}
      deveAbrirItens={adicionar === true}
      aoAtenderPedidoDeAbrirItens={() => void navegar({ search: {}, replace: true })}
    />
  );
}
