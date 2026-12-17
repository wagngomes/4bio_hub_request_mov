import { createFileRoute } from "@tanstack/react-router";

import { PaginaEmConstrucao } from "@/interface/paginas/comum/pagina-em-construcao";

export const Route = createFileRoute("/_autenticado/operacao/lake")({
  head: () => ({ meta: [{ title: "Lake · Transferências entre CDs" }] }),
  component: () => <PaginaEmConstrucao tarefa="T11" />,
});
