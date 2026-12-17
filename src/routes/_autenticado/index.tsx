import { createFileRoute } from "@tanstack/react-router";

import {
  ABA_INICIAL_DO_INICIO,
  calcularAbaDoInicio,
  type AbaDoInicio,
} from "@/dominio/solicitacao";
import { PaginaDeInicio } from "@/interface/paginas/solicitacoes/pagina-de-inicio";

interface BuscaDoInicio {
  aba?: AbaDoInicio;
}

export const Route = createFileRoute("/_autenticado/")({
  validateSearch: (busca: Record<string, unknown>): BuscaDoInicio => {
    const aba = calcularAbaDoInicio(busca["aba"]);
    return aba === ABA_INICIAL_DO_INICIO ? {} : { aba };
  },
  head: () => ({ meta: [{ title: "Início · Transferências entre CDs" }] }),
  component: RotaDoInicio,
});

function RotaDoInicio() {
  const { aba = ABA_INICIAL_DO_INICIO } = Route.useSearch();
  const { usuario } = Route.useRouteContext();
  const navegar = Route.useNavigate();

  return (
    <PaginaDeInicio
      usuario={usuario}
      abaAtiva={aba}
      aoTrocarDeAba={(novaAba) =>
        void navegar({
          search: novaAba === ABA_INICIAL_DO_INICIO ? {} : { aba: novaAba },
          replace: true,
        })
      }
    />
  );
}
