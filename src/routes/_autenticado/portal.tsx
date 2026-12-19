import { createFileRoute } from "@tanstack/react-router";

import { PaginaDoPortal } from "@/interface/paginas/portal/pagina-do-portal";

export const Route = createFileRoute("/_autenticado/portal")({
  head: () => ({ meta: [{ title: "Início · Transferências entre CDs" }] }),
  component: PaginaDoPortal,
});
