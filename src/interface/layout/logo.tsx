import { ArrowLeftRight } from "lucide-react";

import logoBranco from "@/assets/marca/logo-4bio-branco.png";
import logoColorido from "@/assets/marca/logo-4bio-colorido.png";
import logoPreto from "@/assets/marca/logo-4bio-preto.png";
import { cn } from "@/lib/utils";

export const NOME_DO_SISTEMA = "4BIO Hub";
export const SUBTITULO_DO_SISTEMA = "Solicitações de Transferência";
const TEXTO_ALTERNATIVO_DO_LOGO = "4BIO";

/**
 * Versões oficiais do logo (src/assets/marca):
 * - colorido: sobre fundo claro;
 * - branco: sobre o verde da marca ou no tema escuro;
 * - preto: impressão e fundos claros sem cor.
 */
const ARQUIVO_DO_LOGO = {
  colorido: logoColorido,
  branco: logoBranco,
  preto: logoPreto,
} as const;
export type VarianteDoLogo = keyof typeof ARQUIVO_DO_LOGO;

interface PropriedadesDoLogo {
  variante: VarianteDoLogo;
  /** Defina a altura (ex.: "h-6"); a largura acompanha a proporção. */
  className?: string;
}

export function LogoDa4bio({ variante, className }: PropriedadesDoLogo) {
  return (
    <img
      src={ARQUIVO_DO_LOGO[variante]}
      alt={TEXTO_ALTERNATIVO_DO_LOGO}
      className={cn("h-6 w-auto shrink-0 select-none", className)}
      draggable={false}
    />
  );
}

/** Colorido no tema claro, branco no escuro. */
export function LogoDa4bioAdaptavel({ className }: { className?: string }) {
  return (
    <>
      <LogoDa4bio variante="colorido" className={cn("dark:hidden", className)} />
      <LogoDa4bio variante="branco" className={cn("hidden dark:block", className)} />
    </>
  );
}

/** Quadrado lima com o ícone em verde-escuro: a marca na barra recolhida. */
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
