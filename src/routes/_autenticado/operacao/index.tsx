import { createFileRoute } from "@tanstack/react-router";

import { PaginaDaFila } from "@/interface/paginas/operacao/pagina-da-fila";

export const Route = createFileRoute("/_autenticado/operacao/")({
  head: () => ({ meta: [{ title: "Fila da operação · Transferências entre CDs" }] }),
  component: PaginaDaFila,
});
