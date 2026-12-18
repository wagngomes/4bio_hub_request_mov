import { z } from "zod";

import { LIMITE_DE_LINHAS_POR_SOLICITACAO } from "./constantes";
import type { SituacaoDoProduto } from "./produto";
import type { StatusDaLinha, StatusDaSolicitacao } from "./status";

/** Solicitação como a view solicitacao_resumo a descreve. */
export interface ResumoDaSolicitacao {
  id: string;
  /** null enquanto é rascunho: o número nasce no envio. */
  numero: string | null;
  titulo: string;
  observacao: string | null;
  status: StatusDaSolicitacao;
  criadoPor: string;
  criadoPorNome: string;
  criadaEm: string;
  enviadaEm: string | null;
  concluidaEm: string | null;
  inativadaEm: string | null;
  motivoDaInativacao: string | null;
  quantidadeDeLinhas: number;
  quantidadeDeLinhasFinalizadas: number;
  valorTotal: number;
  /** Só enviadas e em execução; nas demais, null. */
  diasEmAberto: number | null;
  /** Aceita incluir, alterar ou remover linhas e editar o cabeçalho (regra do banco). */
  aceitaAlteracao: boolean;
  /** Pode ser inativada agora (regra do banco). */
  podeSerInativada: boolean;
}

/** Linha da solicitação (view solicitacao_item_detalhado). */
export interface LinhaDaSolicitacao {
  id: string;
  linha: number;
  produtoCodigo: number;
  produtoDescricao: string;
  produtoLaboratorio: string | null;
  produtoComprador: string | null;
  produtoTributacao: string | null;
  produtoSituacao: SituacaoDoProduto;
  produtoEstaRefrigerado: boolean;
  origemCd: string;
  destinoCd: string;
  quantidadeSolicitada: number;
  quantidadeExecutada: number | null;
  cmvUnitario: number;
  valor: number;
  status: StatusDaLinha;
  motivo: string | null;
  estaEmConferencia: boolean;
  /** Pendente e fora de lote: o solicitante ainda pode alterar ou remover. */
  podeSerEditada: boolean;
  loteNumero: string | null;
  execucaoNumero: string | null;
}

export const TEXTO_DO_NUMERO_DO_RASCUNHO = "Rascunho";

export function formatarNumeroDaSolicitacao(numero: string | null): string {
  return numero ?? TEXTO_DO_NUMERO_DO_RASCUNHO;
}

// --------------------------------------------------------- edição da solicitação

/** Linha enviada para salvar_itens / simular_itens. Origem e destino: código ou sigla. */
export interface ItemParaSalvar {
  /** Presente quando a linha já existe (edição). */
  id?: string;
  produtoCodigo: number;
  origem: string;
  destino: string;
  quantidadeSolicitada: number;
  confirmarProdutoInativo: boolean;
}

/** Erro devolvido pelo banco para uma linha (indice 1..n) ou para o envio todo (null). */
export interface ErroDoItem {
  indice: number | null;
  codigo: string;
  mensagem: string;
}

export interface ResultadoDaGravacaoDeItens {
  ok: boolean;
  ids: string[];
  erros: ErroDoItem[];
}

export const CODIGO_DE_ERRO_DO_PRODUTO_INATIVO = "SOL_PRODUTO_INATIVO";

/** Quantas linhas ainda cabem (nunca negativo). */
export function calcularLinhasRestantes(quantidadeDeLinhas: number): number {
  return Math.max(0, LIMITE_DE_LINHAS_POR_SOLICITACAO - quantidadeDeLinhas);
}

/** "12/30". */
export function formatarContadorDeLinhas(quantidadeDeLinhas: number): string {
  return `${quantidadeDeLinhas}/${LIMITE_DE_LINHAS_POR_SOLICITACAO}`;
}

/** Texto digitado → inteiro maior que zero, ou null se não for. */
export function converterQuantidadeDigitada(texto: string): number | null {
  const limpo = texto.trim();
  if (!/^\d{1,9}$/.test(limpo)) return null;
  const quantidade = Number(limpo);
  return quantidade > 0 ? quantidade : null;
}

/** Texto digitado → código de produto (inteiro positivo), ou null. */
export function converterCodigoDoProdutoDigitado(texto: string): number | null {
  return converterQuantidadeDigitada(texto);
}

/**
 * Por que a linha está travada (texto do cadeado), ou null se pode ser alterada.
 * As travas vêm do banco (aceitaAlteracao, podeSerEditada); aqui só a explicação.
 */
export function explicarTravaDaLinha(
  linha: Pick<LinhaDaSolicitacao, "podeSerEditada" | "loteNumero" | "status">,
  solicitacao: Pick<ResumoDaSolicitacao, "aceitaAlteracao">,
): string | null {
  if (!solicitacao.aceitaAlteracao) return "A solicitação não aceita mais alterações.";
  if (linha.podeSerEditada) return null;
  if (linha.loteNumero !== null && linha.status === "em_processamento") {
    return `Está no lote ${linha.loteNumero}: a operação já está processando.`;
  }
  return "A operação já deu o resultado desta linha.";
}

export const esquemaDoCabecalhoDaSolicitacao = z.object({
  titulo: z.string().trim().min(1, "Informe o título da solicitação."),
  observacao: z.string().trim(),
});
export type CabecalhoDaSolicitacao = z.infer<typeof esquemaDoCabecalhoDaSolicitacao>;

export const esquemaDaInativacao = z.object({
  motivo: z.string().trim().min(1, "Informe o motivo da inativação."),
});
export type DadosDaInativacao = z.infer<typeof esquemaDaInativacao>;

// ------------------------------------------------------------- abas do Início

export const ABAS_DO_INICIO = [
  "todas",
  "rascunhos",
  "enviadas",
  "em-execucao",
  "concluidas",
  "inativas",
] as const;
export type AbaDoInicio = (typeof ABAS_DO_INICIO)[number];
export const ABA_INICIAL_DO_INICIO: AbaDoInicio = "todas";

/** Status de cada aba. "Todas" esconde as inativas (PRD, aceite da T7). */
export const STATUS_DA_ABA_DO_INICIO: Record<AbaDoInicio, readonly StatusDaSolicitacao[]> = {
  todas: ["rascunho", "enviada", "em_execucao", "concluida", "concluida_com_pendencias"],
  rascunhos: ["rascunho"],
  enviadas: ["enviada"],
  "em-execucao": ["em_execucao"],
  concluidas: ["concluida", "concluida_com_pendencias"],
  inativas: ["inativa"],
};

export const ROTULO_DA_ABA_DO_INICIO: Record<AbaDoInicio, string> = {
  todas: "Todas",
  rascunhos: "Rascunhos",
  enviadas: "Enviadas",
  "em-execucao": "Em execução",
  concluidas: "Concluídas",
  inativas: "Inativas",
};

export function calcularAbaDoInicio(valor: unknown): AbaDoInicio {
  return ABAS_DO_INICIO.find((aba) => aba === valor) ?? ABA_INICIAL_DO_INICIO;
}

// ----------------------------------------------------------------- indicadores

export interface IndicadoresDoInicio {
  enviadas: number;
  emExecucao: number;
  concluidasNaJanela: number;
  maisAntigaEmAberto: { numero: string | null; diasEmAberto: number } | null;
}

/** Início da janela de "concluídas nos últimos N dias". */
export function calcularInicioDaJanelaDeConcluidas(agora: Date, diasDaJanela: number): Date {
  const MILISSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;
  return new Date(agora.getTime() - diasDaJanela * MILISSEGUNDOS_POR_DIA);
}
