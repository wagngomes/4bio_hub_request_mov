import { createFileRoute } from "@tanstack/react-router";

import { PaginaEmConstrucao } from "@/interface/paginas/comum/pagina-em-construcao";

export const Route = createFileRoute("/_autenticado/solicitacoes/$id")({
  head: () => ({ meta: [{ title: "Solicitação · Transferências entre CDs" }] }),
  component: () => <PaginaEmConstrucao tarefa="T8" />,
});
