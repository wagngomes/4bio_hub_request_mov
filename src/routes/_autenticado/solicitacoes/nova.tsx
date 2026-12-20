import { createFileRoute, redirect } from "@tanstack/react-router";

// A nova solicitação é um modal no Início; este endereço (menu lateral, links
// antigos) só abre o modal.
export const Route = createFileRoute("/_autenticado/solicitacoes/nova")({
  beforeLoad: () => {
    throw redirect({ to: "/inicio", search: { nova: true } });
  },
});
