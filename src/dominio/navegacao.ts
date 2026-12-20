import {
  PERFIS,
  PERFIS_DA_OPERACAO,
  PERFIS_DE_ADMINISTRACAO,
  PERFIS_SOLICITANTES,
  type Perfil,
} from "./perfil";
import { calcularUsuarioEstaLiberado, type UsuarioAtual } from "./usuario";

/** Nome do ícone; a interface traduz para o componente lucide. */
export type IconeDeNavegacao =
  | "portal"
  | "painel"
  | "inicio"
  | "nova-solicitacao"
  | "operacao"
  | "lake"
  | "lotes"
  | "admin"
  | "relatorios";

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
/** Tela inicial (endereço principal): cards das áreas. Todos os perfis abrem. */
export const CAMINHO_DO_PORTAL = "/";
/** Lista de solicitações do solicitante (planejamento, comercial e admin). */
export const CAMINHO_DO_INICIO = "/inicio";
/** Criar solicitação é só dos solicitantes; abrir uma, de qualquer perfil que a veja (RLS). */
const CAMINHO_DA_NOVA_SOLICITACAO = "/solicitacoes/nova";

export const GRUPOS_DE_NAVEGACAO: readonly GrupoDeNavegacao[] = [
  {
    titulo: "Visão geral",
    itens: [
      { rotulo: "Portal", caminho: CAMINHO_DO_PORTAL, icone: "portal", perfis: PERFIS },
      // Todos os perfis: cada um vê os números que o RLS deixa ler.
      { rotulo: "Dashboard", caminho: "/painel", icone: "painel", perfis: PERFIS },
    ],
  },
  {
    titulo: "Solicitações",
    itens: [
      {
        rotulo: "Início",
        caminho: CAMINHO_DO_INICIO,
        icone: "inicio",
        perfis: PERFIS_SOLICITANTES,
      },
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
      {
        rotulo: "Relatórios",
        caminho: "/relatorios",
        icone: "relatorios",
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

/** Para onde o usuário vai depois de entrar (e quando abre o que não é do perfil). */
export function calcularCaminhoInicialDoPerfil(perfil: Perfil | null): string {
  if (perfil === null) return CAMINHO_DE_AGUARDANDO_LIBERACAO;
  return CAMINHO_DO_PORTAL;
}

function encontrarItemMaisEspecifico(caminho: string): ItemDeNavegacao | undefined {
  return GRUPOS_DE_NAVEGACAO.flatMap((grupo) => grupo.itens)
    .filter((item) => caminho === item.caminho || caminho.startsWith(`${item.caminho}/`))
    .sort((primeiro, segundo) => segundo.caminho.length - primeiro.caminho.length)[0];
}

/** O perfil pode abrir o caminho? Vale para o item e para as sub-rotas dele. */
export function perfilPodeAcessar(perfil: Perfil | null, caminho: string): boolean {
  if (perfil === null) return false;
  if (caminho === CAMINHO_DA_NOVA_SOLICITACAO) return PERFIS_SOLICITANTES.includes(perfil);
  // Página de uma solicitação: o banco decide se ela aparece (RLS).
  if (caminho.startsWith("/solicitacoes/")) return true;
  const itemMaisEspecifico = encontrarItemMaisEspecifico(caminho);
  if (!itemMaisEspecifico) return false;
  return itemMaisEspecifico.perfis.includes(perfil);
}

/** Título do cabeçalho: o rótulo do item de navegação do caminho. */
export function calcularTituloDoCaminho(caminho: string): string | undefined {
  return encontrarItemMaisEspecifico(caminho)?.rotulo;
}

/** Para onde mandar quem acabou de entrar (ou abriu o login já logado). */
export function calcularCaminhoInicialDoUsuario(usuario: UsuarioAtual | null): string {
  if (usuario === null) return CAMINHO_DE_LOGIN;
  if (!calcularUsuarioEstaLiberado(usuario)) return CAMINHO_DE_AGUARDANDO_LIBERACAO;
  return calcularCaminhoInicialDoPerfil(usuario.perfil);
}

/**
 * Guarda da área logada. Devolve para onde redirecionar, ou null se o
 * usuário pode abrir o caminho. O caminho inicial de cada perfil é sempre
 * acessível por ele, então não há laço de redirecionamento.
 */
export function calcularRedirecionamentoDaAreaLogada(
  usuario: UsuarioAtual | null,
  caminho: string,
): string | null {
  if (usuario === null || !calcularUsuarioEstaLiberado(usuario)) {
    return calcularCaminhoInicialDoUsuario(usuario);
  }
  if (perfilPodeAcessar(usuario.perfil, caminho)) return null;
  return calcularCaminhoInicialDoPerfil(usuario.perfil);
}

/**
 * Destino guardado no login (?destino=/x). Só caminhos internos: evita
 * redirecionar para outro site ("//site", "https://...", "/\\site").
 */
export function calcularDestinoSeguro(destino: unknown): string | undefined {
  if (typeof destino !== "string") return undefined;
  const caminhoInterno = /^\/(?![/\\])/;
  if (!caminhoInterno.test(destino)) return undefined;
  return destino;
}
