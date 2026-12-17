import { createFileRoute } from "@tanstack/react-router";

import { consultaDoUsuarioAtual } from "@/aplicacao/hooks/use-usuario-atual";
import { CarregandoPagina } from "@/interface/comum/carregando-pagina";
import { PaginaRedefinirSenha } from "@/interface/paginas/auth/pagina-redefinir-senha";

// O link do e-mail abre uma sessão temporária no navegador: sem SSR, e sem
// cache (a sessão acabou de nascer).
export const Route = createFileRoute("/redefinir-senha")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const usuario = await context.queryClient.fetchQuery({
      ...consultaDoUsuarioAtual,
      staleTime: 0,
    });
    return { possuiSessao: usuario !== null };
  },
  head: () => ({ meta: [{ title: "Criar senha nova · Transferências entre CDs" }] }),
  pendingComponent: CarregandoPagina,
  component: RotaDeRedefinirSenha,
});

function RotaDeRedefinirSenha() {
  const { possuiSessao } = Route.useRouteContext();
  return <PaginaRedefinirSenha possuiSessao={possuiSessao} />;
}
