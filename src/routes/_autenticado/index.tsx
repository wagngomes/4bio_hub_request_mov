import { createFileRoute } from "@tanstack/react-router";

import { PaginaDoPortal } from "@/interface/paginas/portal/pagina-do-portal";

// O endereço principal é o portal: qualquer forma de entrar no app cai aqui.
export const Route = createFileRoute("/_autenticado/")({
  head: () => ({ meta: [{ title: "Portal · Transferências entre CDs" }] }),
  component: PaginaDoPortal,
});
