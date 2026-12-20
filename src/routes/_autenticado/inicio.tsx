import { createFileRoute } from "@tanstack/react-router";

import {
  ABA_INICIAL_DO_INICIO,
  calcularAbaDoInicio,
  type AbaDoInicio,
} from "@/dominio/solicitacao";
import { PaginaDeInicio } from "@/interface/paginas/solicitacoes/pagina-de-inicio";

interface BuscaDoInicio {
  aba?: AbaDoInicio;
  /** Abre o modal "Nova solicitação". */
  nova?: true;
}

export const Route = createFileRoute("/_autenticado/inicio")({
  validateSearch: (busca: Record<string, unknown>): BuscaDoInicio => {
    const aba = calcularAbaDoInicio(busca["aba"]);
    const estaCriando = busca["nova"] === true || busca["nova"] === "true";
    return {
      ...(aba === ABA_INICIAL_DO_INICIO ? {} : { aba }),
      ...(estaCriando ? { nova: true as const } : {}),
    };
  },
  head: () => ({ meta: [{ title: "Início · Transferências entre CDs" }] }),
  component: RotaDoInicio,
});

function RotaDoInicio() {
  const { aba = ABA_INICIAL_DO_INICIO, nova } = Route.useSearch();
  const { usuario } = Route.useRouteContext();
  const navegar = Route.useNavigate();

  return (
    <PaginaDeInicio
      usuario={usuario}
      abaAtiva={aba}
      aoTrocarDeAba={(novaAba) =>
        void navegar({
          search: (atual) => ({
            ...(novaAba === ABA_INICIAL_DO_INICIO ? {} : { aba: novaAba }),
            ...(atual.nova ? { nova: true as const } : {}),
          }),
          replace: true,
        })
      }
      estaCriandoSolicitacao={nova === true}
      aoAbrirNovaSolicitacao={() =>
        void navegar({ search: (atual) => ({ ...atual, nova: true as const }) })
      }
      aoFecharNovaSolicitacao={() =>
        void navegar({
          search: ({ aba: abaAtual }) => (abaAtual ? { aba: abaAtual } : {}),
          replace: true,
        })
      }
    />
  );
}
