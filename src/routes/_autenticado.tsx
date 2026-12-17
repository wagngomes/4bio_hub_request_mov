import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";

import { exigirAcessoAAreaLogada } from "@/aplicacao/guardas-de-rota";
import { useSair, useSincronizarSessao } from "@/aplicacao/hooks/use-autenticacao";
import { calcularTituloDoCaminho } from "@/dominio/navegacao";
import { CarregandoPagina } from "@/interface/comum/carregando-pagina";
import { EstruturaDaAplicacao } from "@/interface/layout/estrutura-da-aplicacao";

/**
 * Layout da área logada. A guarda roda a cada navegação: exige sessão,
 * perfil ativo e acesso ao caminho (regras em dominio/navegacao.ts).
 * Sem SSR: a sessão fica no navegador.
 */
export const Route = createFileRoute("/_autenticado")({
  ssr: false,
  beforeLoad: exigirAcessoAAreaLogada,
  pendingComponent: CarregandoPagina,
  component: LayoutDaAreaLogada,
});

function LayoutDaAreaLogada() {
  useSincronizarSessao();
  const { usuario } = Route.useRouteContext();
  const { pathname } = useLocation();
  const sair = useSair();

  return (
    <EstruturaDaAplicacao
      usuario={usuario}
      aoSair={() => sair.mutate()}
      titulo={calcularTituloDoCaminho(pathname)}
    >
      <Outlet />
    </EstruturaDaAplicacao>
  );
}
