import { MessageCircle } from "lucide-react";

import { formatarNumero } from "@/dominio/formatos";
import { cn } from "@/lib/utils";

/** Mensagens do chat ainda não lidas. Nada quando não há. */
export function SeloDeMensagensNaoLidas({
  quantidade,
  className,
}: {
  quantidade: number | undefined;
  className?: string;
}) {
  if (!quantidade) return null;
  const descricao = `${formatarNumero(quantidade)} ${quantidade === 1 ? "mensagem não lida" : "mensagens não lidas"}`;
  return (
    <span
      title={descricao}
      aria-label={descricao}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-1.5 py-0.5 text-xs font-semibold text-primary-foreground tabular-nums",
        className,
      )}
    >
      <MessageCircle aria-hidden="true" className="size-3" />
      {formatarNumero(quantidade)}
    </span>
  );
}
