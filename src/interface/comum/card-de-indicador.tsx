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
    <div className="rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-muted-foreground">{rotulo}</p>
        <Icone aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
      </div>
      {estaCarregando ? (
        <Skeleton className="mt-2 h-9 w-16" />
      ) : (
        <p className="mt-1 text-3xl font-semibold text-marca-escura tabular-nums dark:text-foreground">
          {valor}
        </p>
      )}
      {complemento && <p className="mt-1 text-xs text-muted-foreground">{complemento}</p>}
    </div>
  );
}
