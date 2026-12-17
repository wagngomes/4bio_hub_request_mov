import { createFileRoute } from "@tanstack/react-router";

import { PaginaEmConstrucao } from "@/interface/paginas/comum/pagina-em-construcao";

export const Route = createFileRoute("/_autenticado/admin/")({
  head: () => ({ meta: [{ title: "Administração · Transferências entre CDs" }] }),
  component: () => <PaginaEmConstrucao tarefa="T6" />,
});
