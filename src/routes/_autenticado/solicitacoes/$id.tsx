import { createFileRoute } from "@tanstack/react-router";

import { PaginaDaSolicitacao } from "@/interface/paginas/solicitacoes/pagina-da-solicitacao";

export const Route = createFileRoute("/_autenticado/solicitacoes/$id")({
  head: () => ({ meta: [{ title: "Solicitação · Transferências entre CDs" }] }),
  component: RotaDaSolicitacao,
});

function RotaDaSolicitacao() {
  const { id } = Route.useParams();
  return <PaginaDaSolicitacao key={id} id={id} />;
}
