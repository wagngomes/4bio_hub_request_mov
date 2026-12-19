import { createFileRoute } from "@tanstack/react-router";

import { PaginaDoRelatorio } from "@/interface/paginas/relatorios/pagina-do-relatorio";

export const Route = createFileRoute("/_autenticado/relatorios/$id")({
  head: () => ({ meta: [{ title: "Relatório · Transferências entre CDs" }] }),
  component: RotaDoRelatorio,
});

function RotaDoRelatorio() {
  const { id } = Route.useParams();
  const navegar = Route.useNavigate();
  return (
    <PaginaDoRelatorio
      idDoRelatorio={id}
      aoCriar={(novoId) =>
        void navegar({ to: "/relatorios/$id", params: { id: novoId }, replace: true })
      }
      aoExcluir={() => void navegar({ to: "/relatorios" })}
    />
  );
}
