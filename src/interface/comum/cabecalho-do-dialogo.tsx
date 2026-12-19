import type { ReactNode } from "react";

import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * Faixa verde da marca no topo do modal. Encosta nas bordas do DialogContent
 * (desfaz o p-6 dele); o DialogContent precisa de CLASSE_DO_DIALOGO_COM_CABECALHO
 * para o X de fechar ficar legível sobre o verde.
 */
export const CLASSE_DO_DIALOGO_COM_CABECALHO =
  "overflow-x-hidden [&>button:last-child]:text-primary-foreground [&>button:last-child]:opacity-90";

interface PropriedadesDoCabecalhoDoDialogo {
  titulo: ReactNode;
  descricao: ReactNode;
  /** Algo à direita do título, como o contador de linhas. */
  complemento?: ReactNode;
}

export function CabecalhoDoDialogo({
  titulo,
  descricao,
  complemento,
}: PropriedadesDoCabecalhoDoDialogo) {
  return (
    <DialogHeader className="-mx-6 -mt-6 bg-primary px-6 py-5 text-primary-foreground sm:rounded-t-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
        <DialogTitle className="text-xl">{titulo}</DialogTitle>
        {complemento}
      </div>
      <DialogDescription className="text-primary-foreground/85">{descricao}</DialogDescription>
    </DialogHeader>
  );
}

/** Selo claro sobre o verde do cabeçalho (ex.: "12/30 linhas"). */
export function SeloDoCabecalho({
  children,
  estaEmAlerta = false,
}: {
  children: ReactNode;
  estaEmAlerta?: boolean;
}) {
  return (
    <span
      className={cn(
        "rounded-full bg-primary-foreground/15 px-2.5 py-0.5 text-xs font-medium tabular-nums",
        estaEmAlerta && "bg-background text-status-pendencia",
      )}
      aria-live="polite"
    >
      {children}
    </span>
  );
}
