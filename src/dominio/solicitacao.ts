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
}

/** Linha da solicitação (view solicitacao_item_detalhado). */
export interface LinhaDaSolicitacao {
  id: string;
  linha: number;
  produtoCodigo: number;
  produtoDescricao: string;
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
  loteNumero: string | null;
}

export const TEXTO_DO_NUMERO_DO_RASCUNHO = "Rascunho";

export function formatarNumeroDaSolicitacao(numero: string | null): string {
  return numero ?? TEXTO_DO_NUMERO_DO_RASCUNHO;
}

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
