import {
  PERFIS_DA_OPERACAO,
  PERFIS_DE_ADMINISTRACAO,
  PERFIS_SOLICITANTES,
  type Perfil,
} from "./perfil";

/** Nome do ícone; a interface traduz para o componente lucide. */
export type IconeDeNavegacao =
  "inicio" | "nova-solicitacao" | "operacao" | "lake" | "lotes" | "admin";

export interface ItemDeNavegacao {
  rotulo: string;
  caminho: string;
  icone: IconeDeNavegacao;
  perfis: readonly Perfil[];
}

export interface GrupoDeNavegacao {
  titulo: string;
  itens: ItemDeNavegacao[];
}

export const CAMINHO_DE_AGUARDANDO_LIBERACAO = "/aguardando";
export const CAMINHO_DE_LOGIN = "/login";

export const GRUPOS_DE_NAVEGACAO: readonly GrupoDeNavegacao[] = [
  {
    titulo: "Solicitações",
    itens: [
      { rotulo: "Início", caminho: "/", icone: "inicio", perfis: PERFIS_SOLICITANTES },
      {
        rotulo: "Nova solicitação",
        caminho: "/solicitacoes/nova",
        icone: "nova-solicitacao",
        perfis: PERFIS_SOLICITANTES,
      },
    ],
  },
  {
    titulo: "Operação",
    itens: [
      {
        rotulo: "Fila da operação",
        caminho: "/operacao",
        icone: "operacao",
        perfis: PERFIS_DA_OPERACAO,
      },
      { rotulo: "Lake", caminho: "/operacao/lake", icone: "lake", perfis: PERFIS_DA_OPERACAO },
      { rotulo: "Lotes", caminho: "/operacao/lotes", icone: "lotes", perfis: PERFIS_DA_OPERACAO },
    ],
  },
  {
    titulo: "Administração",
    itens: [
      {
        rotulo: "Administração",
        caminho: "/admin",
        icone: "admin",
        perfis: PERFIS_DE_ADMINISTRACAO,
      },
    ],
  },
];

/** Grupos e itens que o perfil enxerga; grupos vazios somem. */
export function listarNavegacaoDoPerfil(perfil: Perfil | null): GrupoDeNavegacao[] {
  if (perfil === null) return [];
  return GRUPOS_DE_NAVEGACAO.map((grupo) => ({
    titulo: grupo.titulo,
    itens: grupo.itens.filter((item) => item.perfis.includes(perfil)),
  })).filter((grupo) => grupo.itens.length > 0);
}

/** Para onde o usuário vai depois de entrar. */
export function calcularCaminhoInicialDoPerfil(perfil: Perfil | null): string {
  if (perfil === null) return CAMINHO_DE_AGUARDANDO_LIBERACAO;
  if (PERFIS_SOLICITANTES.includes(perfil)) return "/";
  return "/operacao";
}

/** O perfil pode abrir o caminho? Vale para o item e para as sub-rotas dele. */
export function perfilPodeAcessar(perfil: Perfil | null, caminho: string): boolean {
  if (perfil === null) return false;
  const itemMaisEspecifico = GRUPOS_DE_NAVEGACAO.flatMap((grupo) => grupo.itens)
    .filter((item) => caminho === item.caminho || caminho.startsWith(`${item.caminho}/`))
    .sort((primeiro, segundo) => segundo.caminho.length - primeiro.caminho.length)[0];

  const caminhoDeSolicitacao = caminho.startsWith("/solicitacoes/");
  if (caminhoDeSolicitacao) return PERFIS_SOLICITANTES.includes(perfil);
  if (!itemMaisEspecifico) return false;
  return itemMaisEspecifico.perfis.includes(perfil);
}
