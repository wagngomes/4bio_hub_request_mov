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
import type { Perfil } from "@/dominio/perfil";
import { ICONES_DE_NAVEGACAO } from "./icones-de-navegacao";
import { LogoDa4bio, MarcaDoSistema, NOME_DO_SISTEMA, SUBTITULO_DO_SISTEMA } from "./logo";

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

export function BarraLateral({ usuario, aoSair }: PropriedadesDaBarraLateral) {
  const caminhoAtual = useRouterState({ select: (estado) => estado.location.pathname });
  const grupos = listarNavegacaoDoPerfil(usuario.perfil);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 justify-center border-b border-sidebar-border">
        <div className="flex items-center gap-2.5 px-1">
          {/* Recolhida: só o quadrado; aberta: o logo oficial em branco sobre o verde. */}
          <MarcaDoSistema className="hidden group-data-[collapsible=icon]:grid" />
          <LogoDa4bio variante="branco" className="h-6 group-data-[collapsible=icon]:hidden" />
          <div className="min-w-0 border-l border-sidebar-foreground/20 pl-2.5 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-xs font-semibold">{NOME_DO_SISTEMA}</p>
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
