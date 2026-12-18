import type { ReactNode } from "react";
import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useTema } from "@/aplicacao/hooks/use-tema";

interface PropriedadesDoCabecalho {
  titulo?: string | undefined;
  /** Ações à direita, antes do botão de tema. */
  acoes?: ReactNode;
}

export function Cabecalho({ titulo, acoes }: PropriedadesDoCabecalho) {
  const { tema, alternarTema } = useTema();
  const rotuloDoTema = tema === "escuro" ? "Usar tema claro" : "Usar tema escuro";

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-fundo-da-aplicacao/95 px-4 backdrop-blur">
      <SidebarTrigger className="-ml-1" aria-label="Recolher ou abrir o menu" />
      <Separator orientation="vertical" className="h-5" />
      {titulo && <h1 className="truncate text-sm font-medium">{titulo}</h1>}
      <div className="ml-auto flex items-center gap-2">
        {acoes}
        <Button
          variant="ghost"
          size="icon"
          onClick={alternarTema}
          aria-label={rotuloDoTema}
          title={rotuloDoTema}
        >
          {tema === "escuro" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
        </Button>
      </div>
    </header>
  );
}
