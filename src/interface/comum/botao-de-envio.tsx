import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PropriedadesDoBotaoDeEnvio {
  estaEnviando: boolean;
  children: ReactNode;
  className?: string | undefined;
}

/** Botão principal de formulário: largura total e spinner durante o envio. */
export function BotaoDeEnvio({ estaEnviando, children, className }: PropriedadesDoBotaoDeEnvio) {
  return (
    <Button type="submit" className={cn("h-10 w-full", className)} disabled={estaEnviando}>
      {estaEnviando && <Loader2 aria-hidden="true" className="animate-spin" />}
      {children}
    </Button>
  );
}
