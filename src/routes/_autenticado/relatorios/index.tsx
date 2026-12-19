import { createFileRoute } from "@tanstack/react-router";

import { PaginaDeRelatorios } from "@/interface/paginas/relatorios/pagina-de-relatorios";

export const Route = createFileRoute("/_autenticado/relatorios/")({
  head: () => ({ meta: [{ title: "Relatórios · Transferências entre CDs" }] }),
  component: PaginaDeRelatorios,
});
