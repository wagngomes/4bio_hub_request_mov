import { LogOut, Moon, Sun } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTema } from "@/aplicacao/hooks/use-tema";
import { calcularIniciaisDoNome } from "@/dominio/formatos";
import { ROTULO_DO_PERFIL } from "@/dominio/perfil";
import type { UsuarioDaBarraLateral } from "./barra-lateral";

interface PropriedadesDoMenuDoUsuario {
  usuario: UsuarioDaBarraLateral;
  aoSair: () => void;
}

/** Avatar com as iniciais; abre nome, e-mail, perfil, tema e Sair. */
export function MenuDoUsuario({ usuario, aoSair }: PropriedadesDoMenuDoUsuario) {
  const { tema, alternarTema } = useTema();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-auto gap-2 rounded-full p-1 pr-2 md:pr-3"
          aria-label={`Menu de ${usuario.nome}`}
        >
          <Avatar className="size-8">
            <AvatarFallback className="bg-marca text-xs font-semibold text-primary-foreground">
              {calcularIniciaisDoNome(usuario.nome)}
            </AvatarFallback>
          </Avatar>
          <span className="hidden max-w-40 truncate text-sm font-medium md:inline">
            {usuario.nome}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-sm font-semibold">{usuario.nome}</p>
          <p className="truncate text-xs text-muted-foreground">{usuario.email}</p>
          <p className="mt-1.5 inline-flex rounded-full bg-marca/12 px-2 py-0.5 text-xs font-medium text-marca">
            {ROTULO_DO_PERFIL[usuario.perfil]}
          </p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={alternarTema}>
          {tema === "escuro" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          {tema === "escuro" ? "Usar tema claro" : "Usar tema escuro"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={aoSair}>
          <LogOut aria-hidden="true" />
          Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
