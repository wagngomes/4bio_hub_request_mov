import { createFileRoute } from "@tanstack/react-router";

import { PaginaNovaSolicitacao } from "@/interface/paginas/solicitacoes/pagina-nova-solicitacao";

export const Route = createFileRoute("/_autenticado/solicitacoes/nova")({
  head: () => ({ meta: [{ title: "Nova solicitação · Transferências entre CDs" }] }),
  component: PaginaNovaSolicitacao,
});
