import { cn } from "@/lib/utils";
import { calcularPercentualFinalizado } from "@/dominio/formatos";

interface PropriedadesDaBarraDeProgresso {
  finalizadas: number;
  total: number;
  className?: string;
}

/** Linhas finalizadas / total, com a contagem "x/y" ao lado. */
export function BarraDeProgresso({
  finalizadas,
  total,
  className,
}: PropriedadesDaBarraDeProgresso) {
  const percentual = calcularPercentualFinalizado(finalizadas, total);
  return (
    <div className={cn("flex min-w-28 items-center gap-2", className)}>
      <div
        role="progressbar"
        aria-label="Linhas finalizadas"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={finalizadas}
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300"
          style={{ width: `${percentual}%` }}
        />
      </div>
      <span className="text-xs tabular-nums text-muted-foreground">
        {finalizadas}/{total}
      </span>
    </div>
  );
}
