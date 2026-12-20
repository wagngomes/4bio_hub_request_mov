import { CAMINHO_DO_INICIO, perfilPodeAcessar } from "./navegacao";
import type { Perfil } from "./perfil";

/** Tela inicial (portal): um card por área. A ilustração é traduzida pela interface. */
export type AreaDoPortal =
  "planejamento" | "operacao" | "comercial" | "relatorios" | "admin" | "dashboard";

export interface CardDoPortal {
  area: AreaDoPortal;
  titulo: string;
  descricao: string;
  caminho: string;
}

export const CARDS_DO_PORTAL: readonly CardDoPortal[] = [
  {
    area: "planejamento",
    titulo: "Planejamento",
    descricao: "Solicitações de transferência e acompanhamento.",
    caminho: CAMINHO_DO_INICIO,
  },
  {
    area: "operacao",
    titulo: "Operação",
    descricao: "Fila, Lake e lotes para executar as transferências.",
    caminho: "/operacao",
  },
  {
    area: "comercial",
    titulo: "Comercial",
    descricao: "Suas solicitações e o andamento de cada uma.",
    caminho: CAMINHO_DO_INICIO,
  },
  {
    area: "relatorios",
    titulo: "Relatórios",
    descricao: "E-mails automáticos com o resumo e o Excel anexo.",
    caminho: "/relatorios",
  },
  {
    area: "admin",
    titulo: "Administração",
    descricao: "Usuários, CDs, produtos e notificações.",
    caminho: "/admin",
  },
  {
    area: "dashboard",
    titulo: "Dashboard",
    descricao: "Valores, tempos de cada etapa e rotas mais pedidas.",
    caminho: "/painel",
  },
];

export interface CardDoPortalComAcesso extends CardDoPortal {
  estaLiberado: boolean;
}

/** Todos os cards aparecem; os que o perfil não abre vêm bloqueados. */
export function listarCardsDoPortal(perfil: Perfil | null): CardDoPortalComAcesso[] {
  return CARDS_DO_PORTAL.map((card) => ({
    ...card,
    estaLiberado: perfilPodeAcessar(perfil, card.caminho),
  }));
}
