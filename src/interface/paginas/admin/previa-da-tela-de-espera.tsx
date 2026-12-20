import { Link } from "@tanstack/react-router";
import { ArrowLeft, Eye } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import type { UsuarioAtual } from "@/dominio/usuario";
import { PaginaAguardando } from "@/interface/paginas/auth/pagina-aguardando";

/**
 * O que vê quem acabou de se cadastrar e espera a liberação, aberto pelo admin.
 * Cobre a tela inteira (como a tela real, sem a sidebar), com uma faixa de prévia
 * flutuando no topo para voltar.
 */
export function PreviaDaTelaDeEspera({ usuario }: { usuario: UsuarioAtual }) {
  return (
    <div className="fixed inset-0 z-50 bg-background">
      <PaginaAguardando usuario={{ ...usuario, estaAtivo: true }} eModoDePrevia />
      <div className="fixed top-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-full border bg-card/95 py-1.5 pr-1.5 pl-4 text-sm shadow-lg backdrop-blur">
        <span className="flex items-center gap-1.5 font-medium">
          <Eye aria-hidden="true" className="size-4 text-primary" />
          Prévia da tela de espera
        </span>
        <Link to="/admin" className={buttonVariants({ size: "sm", className: "rounded-full" })}>
          <ArrowLeft aria-hidden="true" />
          Voltar à administração
        </Link>
      </div>
    </div>
  );
}
