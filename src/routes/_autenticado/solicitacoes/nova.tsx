import { createFileRoute } from "@tanstack/react-router";

import { PaginaEmConstrucao } from "@/interface/paginas/comum/pagina-em-construcao";

export const Route = createFileRoute("/_autenticado/solicitacoes/nova")({
  head: () => ({ meta: [{ title: "Nova solicitação · Transferências entre CDs" }] }),
  component: () => <PaginaEmConstrucao tarefa="T8" />,
});
