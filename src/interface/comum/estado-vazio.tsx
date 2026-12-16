import type { ReactNode } from "react";
import { Inbox, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

interface PropriedadesDoEstadoVazio {
  titulo: string;
  descricao?: string;
  icone?: LucideIcon;
  /** Ação sugerida (ex.: botão "Nova solicitação"). */
  acao?: ReactNode;
  className?: string;
}

export function EstadoVazio({
  titulo,
  descricao,
  icone: Icone = Inbox,
  acao,
  className,
}: PropriedadesDoEstadoVazio) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center",
        className,
      )}
    >
      <div className="grid size-12 place-items-center rounded-full bg-muted">
        <Icone aria-hidden="true" className="size-6 text-muted-foreground" />
      </div>
      <div className="space-y-1">
        <p className="text-base font-semibold">{titulo}</p>
        {descricao && <p className="max-w-sm text-sm text-muted-foreground">{descricao}</p>}
      </div>
      {acao}
    </div>
  );
}
