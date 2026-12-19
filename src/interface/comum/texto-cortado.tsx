import { TEXTO_PARA_VALOR_AUSENTE } from "@/dominio/formatos";
import { cn } from "@/lib/utils";

/**
 * Texto de uma linha com reticências e o valor inteiro no title. A largura
 * máxima fica aqui, e não na célula: célula de tabela ignora max-width.
 */
export function TextoCortado({
  texto,
  largura,
  className,
}: {
  texto: string | null | undefined;
  /** Classe literal do Tailwind (ex.: "max-w-40"). */
  largura: string;
  className?: string;
}) {
  if (!texto) return <span className={className}>{TEXTO_PARA_VALOR_AUSENTE}</span>;
  return (
    <span className={cn("block truncate", largura, className)} title={texto}>
      {texto}
    </span>
  );
}
