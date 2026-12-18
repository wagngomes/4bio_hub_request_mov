import type { ReactNode } from "react";

import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import type { UsuarioDaBarraLateral } from "./barra-lateral";
import { MenuDoUsuario } from "./menu-do-usuario";

interface PropriedadesDoCabecalho {
  usuario: UsuarioDaBarraLateral;
  aoSair: () => void;
  titulo?: string | undefined;
  /** Ações à direita, antes do menu do usuário. */
  acoes?: ReactNode;
}

export function Cabecalho({ usuario, aoSair, titulo, acoes }: PropriedadesDoCabecalho) {
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-fundo-da-aplicacao/95 px-4 backdrop-blur">
      <SidebarTrigger className="-ml-1" aria-label="Recolher ou abrir o menu" />
      <Separator orientation="vertical" className="h-5" />
      {titulo && <h1 className="truncate text-sm font-medium">{titulo}</h1>}
      <div className="ml-auto flex items-center gap-2">
        {acoes}
        <MenuDoUsuario usuario={usuario} aoSair={aoSair} />
      </div>
    </header>
  );
}
