import { Clock } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  TEXTO_PARA_VALOR_AUSENTE,
  calcularNivelDeAlertaDosDias,
  formatarDias,
  type NivelDeAlertaDosDias,
} from "@/dominio/formatos";

const CLASSES_DO_NIVEL: Record<NivelDeAlertaDosDias, string> = {
  normal: "bg-secondary text-secondary-foreground",
  ambar: "bg-status-andamento/12 text-status-andamento",
  vermelho: "bg-status-falha/12 text-status-falha",
};

/** Dias em aberto (só enviadas e em execução; nas demais vem null). */
export function ChipDeDiasEmAberto({ dias }: { dias: number | null }) {
  if (dias === null) {
    return <span className="text-muted-foreground">{TEXTO_PARA_VALOR_AUSENTE}</span>;
  }
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
        CLASSES_DO_NIVEL[calcularNivelDeAlertaDosDias(dias)],
      )}
    >
      <Clock aria-hidden="true" className="size-3" />
      {formatarDias(dias)}
    </span>
  );
}
