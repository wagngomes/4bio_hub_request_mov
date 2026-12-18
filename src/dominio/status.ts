/** Espelho dos enums do banco (0001_base.sql). */
export const STATUS_DA_SOLICITACAO = [
  "rascunho",
  "enviada",
  "em_execucao",
  "concluida",
  "concluida_com_pendencias",
  "inativa",
] as const;
export type StatusDaSolicitacao = (typeof STATUS_DA_SOLICITACAO)[number];

export const STATUS_DA_LINHA = [
  "pendente",
  "em_processamento",
  "transferido",
  "transferido_parcial",
  "nao_realizado",
] as const;
export type StatusDaLinha = (typeof STATUS_DA_LINHA)[number];

/** Tom visual do status: cada um é um token --status-* em styles.css. */
export type TomDoStatus =
  | "neutro"
  | "inativo"
  | "enviado"
  | "andamento"
  | "sucesso"
  | "pendencia"
  | "falha"
  | "conferencia";

export interface AparenciaDoStatus {
  rotulo: string;
  tom: TomDoStatus;
}

export const APARENCIA_DO_STATUS_DA_SOLICITACAO: Record<StatusDaSolicitacao, AparenciaDoStatus> = {
  rascunho: { rotulo: "Rascunho", tom: "neutro" },
  enviada: { rotulo: "Enviada", tom: "enviado" },
  em_execucao: { rotulo: "Em execução", tom: "andamento" },
  concluida: { rotulo: "Concluída", tom: "sucesso" },
  concluida_com_pendencias: { rotulo: "Com pendências", tom: "pendencia" },
  inativa: { rotulo: "Inativa", tom: "inativo" },
};

export const APARENCIA_DO_STATUS_DA_LINHA: Record<StatusDaLinha, AparenciaDoStatus> = {
  pendente: { rotulo: "Pendente", tom: "neutro" },
  em_processamento: { rotulo: "Em processamento", tom: "andamento" },
  transferido: { rotulo: "Transferido", tom: "sucesso" },
  transferido_parcial: { rotulo: "Parcial", tom: "pendencia" },
  nao_realizado: { rotulo: "Não realizado", tom: "falha" },
};

/** Rótulo do status da linha vindo do banco (texto); null se desconhecido. */
export function nomearStatusDaLinha(valor: string | null | undefined): string | null {
  const status = STATUS_DA_LINHA.find((item) => item === valor);
  return status ? APARENCIA_DO_STATUS_DA_LINHA[status].rotulo : null;
}

export const APARENCIA_DA_CONFERENCIA: AparenciaDoStatus = {
  rotulo: "Em conferência",
  tom: "conferencia",
};
