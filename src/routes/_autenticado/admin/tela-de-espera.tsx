import { createFileRoute } from "@tanstack/react-router";

import { PreviaDaTelaDeEspera } from "@/interface/paginas/admin/previa-da-tela-de-espera";

// Sob /admin: só os perfis da administração abrem (regra do item "Administração").
export const Route = createFileRoute("/_autenticado/admin/tela-de-espera")({
  head: () => ({ meta: [{ title: "Prévia da tela de espera · Transferências entre CDs" }] }),
  component: RotaDaPreviaDaTelaDeEspera,
});

function RotaDaPreviaDaTelaDeEspera() {
  const { usuario } = Route.useRouteContext();
  return <PreviaDaTelaDeEspera usuario={usuario} />;
}
