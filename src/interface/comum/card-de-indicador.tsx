import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Skeleton } from "@/components/ui/skeleton";

interface PropriedadesDoCardDeIndicador {
  rotulo: string;
  icone: LucideIcon;
  estaCarregando: boolean;
  valor: string | null;
  complemento?: ReactNode;
}

/** Card de número grande (Início e fila da operação). */
export function CardDeIndicador({
  rotulo,
  icone: Icone,
  estaCarregando,
  valor,
  complemento,
}: PropriedadesDoCardDeIndicador) {
  return (
    <div className="relative overflow-hidden rounded-xl border bg-card p-4 shadow-xs">
      <div aria-hidden="true" className="fundo-pontilhado pointer-events-none absolute inset-0" />
      <div className="relative flex items-start justify-between gap-2">
        <p className="text-sm text-muted-foreground">{rotulo}</p>
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-marca/10 text-marca dark:bg-primary/15 dark:text-primary">
          <Icone aria-hidden="true" className="size-4" />
        </span>
      </div>
      {estaCarregando ? (
        <Skeleton className="relative mt-2 h-9 w-16" />
      ) : (
        <p className="relative mt-1 text-3xl font-semibold text-marca-escura tabular-nums dark:text-foreground">
          {valor}
        </p>
      )}
      {complemento && <p className="relative mt-1 text-xs text-muted-foreground">{complemento}</p>}
    </div>
  );
}
