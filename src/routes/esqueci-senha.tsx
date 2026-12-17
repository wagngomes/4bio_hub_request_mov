import { createFileRoute } from "@tanstack/react-router";

import { PaginaEsqueciSenha } from "@/interface/paginas/auth/pagina-esqueci-senha";

export const Route = createFileRoute("/esqueci-senha")({
  head: () => ({ meta: [{ title: "Esqueci minha senha · Transferências entre CDs" }] }),
  component: PaginaEsqueciSenha,
});
