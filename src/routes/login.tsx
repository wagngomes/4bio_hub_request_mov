import { createFileRoute } from "@tanstack/react-router";

import { desviarQuemJaEstaLogado } from "@/aplicacao/guardas-de-rota";
import { calcularDestinoSeguro } from "@/dominio/navegacao";
import { CarregandoPagina } from "@/interface/comum/carregando-pagina";
import { PaginaDeLogin } from "@/interface/paginas/auth/pagina-de-login";

interface BuscaDoLogin {
  destino?: string;
}

export const Route = createFileRoute("/login")({
  ssr: false,
  validateSearch: (busca: Record<string, unknown>): BuscaDoLogin => {
    const destino = calcularDestinoSeguro(busca["destino"]);
    return destino === undefined ? {} : { destino };
  },
  beforeLoad: (argumentos) => desviarQuemJaEstaLogado(argumentos, argumentos.search.destino),
  head: () => ({ meta: [{ title: "Entrar · Transferências entre CDs" }] }),
  pendingComponent: CarregandoPagina,
  component: RotaDoLogin,
});

function RotaDoLogin() {
  const { destino } = Route.useSearch();
  return <PaginaDeLogin destino={destino} />;
}
