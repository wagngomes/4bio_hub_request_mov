import { Link, useRouterState } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { listarNavegacaoDoPerfil, type ItemDeNavegacao } from "@/dominio/navegacao";
import { ROTULO_DO_PERFIL, type Perfil } from "@/dominio/perfil";
import { ICONES_DE_NAVEGACAO } from "./icones-de-navegacao";
import { MarcaDoSistema, NOME_DO_SISTEMA, SUBTITULO_DO_SISTEMA } from "./logo";

export interface UsuarioDaBarraLateral {
  nome: string;
  email: string;
  perfil: Perfil;
}

interface PropriedadesDaBarraLateral {
  usuario: UsuarioDaBarraLateral;
  aoSair: () => void;
}

// Item ativo em lima com texto verde-escuro; hover em verde (style.md).
const CLASSES_DO_ITEM =
  "data-[active=true]:bg-sidebar-primary data-[active=true]:text-sidebar-primary-foreground data-[active=true]:hover:bg-sidebar-primary data-[active=true]:hover:text-sidebar-primary-foreground";

function calcularItemEstaAtivo(item: ItemDeNavegacao, caminhoAtual: string): boolean {
  if (item.caminho === "/") return caminhoAtual === "/";
  return caminhoAtual === item.caminho || caminhoAtual.startsWith(`${item.caminho}/`);
}

function calcularIniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/);
  const primeira = partes[0]?.[0] ?? "";
  const ultima = partes.length > 1 ? (partes.at(-1)?.[0] ?? "") : "";
  return `${primeira}${ultima}`.toUpperCase();
}

export function BarraLateral({ usuario, aoSair }: PropriedadesDaBarraLateral) {
  const caminhoAtual = useRouterState({ select: (estado) => estado.location.pathname });
  const grupos = listarNavegacaoDoPerfil(usuario.perfil);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 justify-center border-b border-sidebar-border">
        <div className="flex items-center gap-2 px-1">
          <MarcaDoSistema />
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-sm font-bold">{NOME_DO_SISTEMA}</p>
            <p className="truncate text-xs text-sidebar-foreground/70">{SUBTITULO_DO_SISTEMA}</p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        {grupos.map((grupo) => (
          <SidebarGroup key={grupo.titulo}>
            <SidebarGroupLabel className="text-sidebar-foreground/60">
              {grupo.titulo}
            </SidebarGroupLabel>
            <SidebarMenu>
              {grupo.itens.map((item) => {
                const Icone = ICONES_DE_NAVEGACAO[item.icone];
                return (
                  <SidebarMenuItem key={item.caminho}>
                    <SidebarMenuButton
                      asChild
                      tooltip={item.rotulo}
                      isActive={calcularItemEstaAtivo(item, caminhoAtual)}
                      className={CLASSES_DO_ITEM}
                    >
                      <Link to={item.caminho}>
                        <Icone aria-hidden="true" />
                        <span>{item.rotulo}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <div className="flex items-center gap-2 px-1 py-1">
          <div className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar-accent text-xs font-semibold">
            {calcularIniciais(usuario.nome)}
          </div>
          <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-sm font-medium">{usuario.nome}</p>
            <p className="truncate text-xs text-sidebar-foreground/70">
              {ROTULO_DO_PERFIL[usuario.perfil]}
            </p>
          </div>
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Sair" onClick={aoSair}>
              <LogOut aria-hidden="true" />
              <span>Sair</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
