import { createFileRoute } from "@tanstack/react-router";

import { PaginaDoPainel } from "@/interface/paginas/painel/pagina-do-painel";

export const Route = createFileRoute("/_autenticado/painel")({
  head: () => ({ meta: [{ title: "Dashboard · Transferências entre CDs" }] }),
  component: PaginaDoPainel,
});
