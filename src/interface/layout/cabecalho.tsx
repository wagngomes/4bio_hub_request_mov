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
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b bg-card/90 px-4 shadow-xs backdrop-blur md:px-6">
      <div aria-hidden="true" className="faixa-da-marca absolute inset-x-0 top-0 h-0.75" />
      <SidebarTrigger
        className="-ml-1 text-marca hover:bg-marca/10 hover:text-marca dark:text-primary"
        aria-label="Recolher ou abrir o menu"
      />
      <Separator orientation="vertical" className="h-6" />
      {titulo && (
        <h1 className="truncate text-base font-semibold tracking-tight text-marca-escura dark:text-foreground">
          {titulo}
        </h1>
      )}
      <div className="ml-auto flex items-center gap-2">
        {acoes}
        <MenuDoUsuario usuario={usuario} aoSair={aoSair} />
      </div>
    </header>
  );
}
