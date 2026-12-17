import { createFileRoute } from "@tanstack/react-router";

import {
  ABA_INICIAL_DA_ADMINISTRACAO,
  calcularAbaDaAdministracao,
  type AbaDaAdministracao,
} from "@/dominio/administracao";
import { PaginaDeAdministracao } from "@/interface/paginas/admin/pagina-de-administracao";

interface BuscaDaAdministracao {
  aba?: AbaDaAdministracao;
}

export const Route = createFileRoute("/_autenticado/admin/")({
  validateSearch: (busca: Record<string, unknown>): BuscaDaAdministracao => {
    const aba = calcularAbaDaAdministracao(busca["aba"]);
    return aba === ABA_INICIAL_DA_ADMINISTRACAO ? {} : { aba };
  },
  head: () => ({ meta: [{ title: "Administração · Transferências entre CDs" }] }),
  component: RotaDaAdministracao,
});

function RotaDaAdministracao() {
  const { aba = ABA_INICIAL_DA_ADMINISTRACAO } = Route.useSearch();
  const { usuario } = Route.useRouteContext();
  const navegar = Route.useNavigate();

  return (
    <PaginaDeAdministracao
      abaAtiva={aba}
      idDoUsuarioAtual={usuario.id}
      aoTrocarDeAba={(novaAba) =>
        void navegar({
          search: novaAba === ABA_INICIAL_DA_ADMINISTRACAO ? {} : { aba: novaAba },
          replace: true,
        })
      }
    />
  );
}
