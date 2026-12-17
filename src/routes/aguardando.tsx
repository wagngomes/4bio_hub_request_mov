import { createFileRoute } from "@tanstack/react-router";

import { exigirUsuarioAguardandoLiberacao } from "@/aplicacao/guardas-de-rota";
import { useSincronizarSessao } from "@/aplicacao/hooks/use-autenticacao";
import { CarregandoPagina } from "@/interface/comum/carregando-pagina";
import { PaginaAguardando } from "@/interface/paginas/auth/pagina-aguardando";

export const Route = createFileRoute("/aguardando")({
  ssr: false,
  beforeLoad: exigirUsuarioAguardandoLiberacao,
  head: () => ({ meta: [{ title: "Aguardando liberação · Transferências entre CDs" }] }),
  pendingComponent: CarregandoPagina,
  component: RotaDeAguardando,
});

function RotaDeAguardando() {
  useSincronizarSessao();
  const { usuario } = Route.useRouteContext();
  return <PaginaAguardando usuario={usuario} />;
}
