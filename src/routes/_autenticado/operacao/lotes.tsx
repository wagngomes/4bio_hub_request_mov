import { createFileRoute } from "@tanstack/react-router";

import { PaginaDeLotes } from "@/interface/paginas/operacao/pagina-de-lotes";

export const Route = createFileRoute("/_autenticado/operacao/lotes")({
  head: () => ({ meta: [{ title: "Lotes · Transferências entre CDs" }] }),
  component: PaginaDeLotes,
});
