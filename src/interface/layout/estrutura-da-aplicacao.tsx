import type { CSSProperties, ReactNode } from "react";

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { BarraLateral, type UsuarioDaBarraLateral } from "./barra-lateral";
import { Cabecalho } from "./cabecalho";
import { Rodape } from "./rodape";

// Recolhida, a sidebar mostra só os ícones (style.md: 4.5rem).
const LARGURA_DA_BARRA_RECOLHIDA = "4.5rem";

interface PropriedadesDaEstrutura {
  usuario: UsuarioDaBarraLateral;
  aoSair: () => void;
  titulo?: string | undefined;
  children: ReactNode;
}

export function EstruturaDaAplicacao({
  usuario,
  aoSair,
  titulo,
  children,
}: PropriedadesDaEstrutura) {
  return (
    <SidebarProvider
      style={{ "--sidebar-width-icon": LARGURA_DA_BARRA_RECOLHIDA } as CSSProperties}
    >
      <BarraLateral usuario={usuario} aoSair={aoSair} />
      <SidebarInset className="min-w-0 bg-fundo-da-aplicacao">
        <Cabecalho usuario={usuario} aoSair={aoSair} titulo={titulo} />
        <div className="min-w-0 flex-1 p-4 md:p-6">{children}</div>
        <Rodape />
      </SidebarInset>
    </SidebarProvider>
  );
}
