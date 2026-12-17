import { Loader2 } from "lucide-react";

/** Enquanto as guardas de rota conferem a sessão (rotas com ssr: false). */
export function CarregandoPagina() {
  return (
    <div className="grid min-h-screen place-items-center bg-background" aria-busy="true">
      <Loader2 aria-label="Carregando" className="size-6 animate-spin text-muted-foreground" />
    </div>
  );
}
