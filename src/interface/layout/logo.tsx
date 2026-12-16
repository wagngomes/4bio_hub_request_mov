import { ArrowLeftRight } from "lucide-react";

import { cn } from "@/lib/utils";

export const NOME_DO_SISTEMA = "4BIO Hub";
export const SUBTITULO_DO_SISTEMA = "Solicitações de Transferência";

/** Quadrado lima com o ícone em verde-escuro (style.md). */
export function MarcaDoSistema({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-lg bg-marca-destaque text-marca-escura",
        className,
      )}
    >
      <ArrowLeftRight aria-hidden="true" className="size-4" />
    </div>
  );
}
