import { z } from "zod";

import type { Perfil } from "./perfil";

/** Abas da tela /admin (a aba ativa fica na URL: ?aba=...). */
export const ABAS_DA_ADMINISTRACAO = [
  "usuarios",
  "notificacoes",
  "emails_por_cd",
  "cds",
  "rotas",
  "produtos",
  "emails",
  "configuracoes",
] as const;
export type AbaDaAdministracao = (typeof ABAS_DA_ADMINISTRACAO)[number];
export const ABA_INICIAL_DA_ADMINISTRACAO: AbaDaAdministracao = "usuarios";

export const ROTULO_DA_ABA: Record<AbaDaAdministracao, string> = {
  usuarios: "Usuários",
  notificacoes: "Notificações",
  emails_por_cd: "E-mails por CD",
  cds: "CDs",
  rotas: "Rotas entre CDs",
  produtos: "Produtos",
  emails: "E-mails com erro",
  configuracoes: "Configurações",
};

export function calcularAbaDaAdministracao(valor: unknown): AbaDaAdministracao {
  return ABAS_DA_ADMINISTRACAO.find((aba) => aba === valor) ?? ABA_INICIAL_DA_ADMINISTRACAO;
}

// --------------------------------------------------------------------- usuários

/** Usuário como o admin o vê na lista. */
export interface UsuarioDaAdministracao {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil | null;
  estaAtivo: boolean;
  criadoEm: string;
}

/**
 * Por que o admin não pode mexer neste usuário (ou null se pode). As mesmas
 * travas valem no banco (validar_protecao_de_administradores); aqui elas só
 * desabilitam os controles e explicam o motivo no tooltip.
 */
export function calcularTravaDoUsuario(
  alvo: UsuarioDaAdministracao,
  idDoUsuarioAtual: string,
  quantidadeDeAdminsAtivos: number,
): string | null {
  if (alvo.id === idDoUsuarioAtual) {
    return "Você não pode alterar o próprio perfil nem desativar a si mesmo.";
  }
  const eUltimoAdminAtivo =
    alvo.perfil === "admin" && alvo.estaAtivo && quantidadeDeAdminsAtivos <= 1;
  if (eUltimoAdminAtivo) return "O sistema precisa de pelo menos um admin ativo.";
  return null;
}

export function contarAdminsAtivos(usuarios: readonly UsuarioDaAdministracao[]): number {
  return usuarios.filter((usuario) => usuario.perfil === "admin" && usuario.estaAtivo).length;
}

// ---------------------------------------------------------------- notificações

/** Espelho do check de config_notificacao.evento. */
export const EVENTOS_DE_NOTIFICACAO = [
  "solicitacao_enviada",
  "solicitacao_inativada",
  "solicitacao_concluida",
  "linha_nao_realizada",
] as const;
export type EventoDeNotificacao = (typeof EVENTOS_DE_NOTIFICACAO)[number];

export const DESCRICAO_DO_EVENTO: Record<EventoDeNotificacao, { titulo: string; quando: string }> =
  {
    solicitacao_enviada: {
      titulo: "Solicitação enviada",
      quando: "Quando um solicitante envia uma solicitação para a operação.",
    },
    solicitacao_inativada: {
      titulo: "Solicitação inativada",
      quando: "Quando uma solicitação é inativada, com o motivo.",
    },
    solicitacao_concluida: {
      titulo: "Solicitação concluída",
      quando: "Quando todas as linhas de uma solicitação têm resultado.",
    },
    linha_nao_realizada: {
      titulo: "Linha não realizada",
      quando: "Quando a operação marca uma linha como não realizada.",
    },
  };

/** O evento ligado ou desligado. Quem recebe vem dos CDs (NotificacaoDoCd). */
export interface ConfiguracaoDeNotificacao {
  evento: EventoDeNotificacao;
  estaAtivo: boolean;
}

/**
 * E-mails de um CD (0012). Recebem os avisos das solicitações em que o CD é
 * origem (emailsComoOrigem) ou destino (emailsComoDestino) de alguma linha.
 */
export interface NotificacaoDoCd {
  cdCodigo: string;
  emailsComoOrigem: string[];
  emailsComoDestino: string[];
}

export function criarNotificacaoVaziaDoCd(cdCodigo: string): NotificacaoDoCd {
  return { cdCodigo, emailsComoOrigem: [], emailsComoDestino: [] };
}

export function calcularNotificacaoDoCdFoiAlterada(
  salva: NotificacaoDoCd,
  atual: NotificacaoDoCd,
): boolean {
  return (
    salva.emailsComoOrigem.join() !== atual.emailsComoOrigem.join() ||
    salva.emailsComoDestino.join() !== atual.emailsComoDestino.join()
  );
}

// ------------------------------------------------------------------ listas

const FORMATO_DE_EMAIL = z.email();
const FORMATO_DE_DOMINIO = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;

/** Texto digitado → itens (separa por vírgula, ponto e vírgula, espaço ou quebra de linha). */
export function separarItensDaLista(texto: string): string[] {
  return texto
    .split(/[\s,;]+/)
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0);
}

export function calcularEmailEValido(email: string): boolean {
  return FORMATO_DE_EMAIL.safeParse(email).success;
}

/** Domínio sem "@" (mesma regra de salvar_config_app). */
export function calcularDominioEValido(dominio: string): boolean {
  return FORMATO_DE_DOMINIO.test(dominio);
}

/** Acrescenta itens novos, sem repetir, mantendo a ordem. */
export function acrescentarNaLista(
  lista: readonly string[],
  novosItens: readonly string[],
): string[] {
  return [...new Set([...lista, ...novosItens])];
}

// ------------------------------------------------------------------------ CDs

export interface CentroDeDistribuicao {
  codigo: string;
  sigla: string | null;
  nome: string;
  uf: string;
  estaAtivo: boolean;
}

export const esquemaDoCd = z.object({
  codigo: z.string().trim().toUpperCase().min(1, "Informe o código do CD."),
  sigla: z.string().trim().toUpperCase(),
  nome: z.string().trim().min(1, "Informe o nome do CD."),
  uf: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "Informe a UF com 2 letras."),
  estaAtivo: z.boolean(),
});
export type DadosDoCd = z.infer<typeof esquemaDoCd>;

/** Sempre código + nome: há nomes repetidos (ex.: "SP Varejo" = 1 e 76). */
export function formatarNomeDoCd(cd: Pick<CentroDeDistribuicao, "codigo" | "nome">): string {
  return `${cd.codigo} · ${cd.nome}`;
}

// -------------------------------------------------------------- configurações

export interface ConfiguracaoDoAplicativo {
  dominiosPermitidos: string[];
  emailsAdminIniciais: string[];
}
