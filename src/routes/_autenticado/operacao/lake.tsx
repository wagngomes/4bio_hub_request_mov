import { createFileRoute } from "@tanstack/react-router";

import { PaginaDoLake } from "@/interface/paginas/operacao/pagina-do-lake";

export const Route = createFileRoute("/_autenticado/operacao/lake")({
  head: () => ({ meta: [{ title: "Lake · Transferências entre CDs" }] }),
  component: PaginaDoLake,
});
