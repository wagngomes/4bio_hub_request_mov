import { AlertCircle } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";

/** Erro do formulário inteiro (não de um campo), lido por leitores de tela. */
export function AvisoDeErro({ mensagem }: { mensagem: string | null }) {
  if (mensagem === null) return null;
  return (
    <Alert variant="destructive" role="alert">
      <AlertCircle aria-hidden="true" className="size-4" />
      <AlertDescription>{mensagem}</AlertDescription>
    </Alert>
  );
}
