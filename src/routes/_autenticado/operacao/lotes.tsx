import { createFileRoute } from "@tanstack/react-router";

import { PaginaEmConstrucao } from "@/interface/paginas/comum/pagina-em-construcao";

export const Route = createFileRoute("/_autenticado/operacao/lotes")({
  head: () => ({ meta: [{ title: "Lotes · Transferências entre CDs" }] }),
  component: () => <PaginaEmConstrucao tarefa="T12" />,
});
