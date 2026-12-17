import { createFileRoute } from "@tanstack/react-router";

import { PaginaEmConstrucao } from "@/interface/paginas/comum/pagina-em-construcao";

export const Route = createFileRoute("/_autenticado/operacao/")({
  head: () => ({ meta: [{ title: "Fila da operação · Transferências entre CDs" }] }),
  component: () => <PaginaEmConstrucao tarefa="T10" />,
});
