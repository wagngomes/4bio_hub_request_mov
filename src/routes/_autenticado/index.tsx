import { createFileRoute } from "@tanstack/react-router";

import { PaginaEmConstrucao } from "@/interface/paginas/comum/pagina-em-construcao";

export const Route = createFileRoute("/_autenticado/")({
  head: () => ({ meta: [{ title: "Início · Transferências entre CDs" }] }),
  component: () => <PaginaEmConstrucao tarefa="T7" />,
});
