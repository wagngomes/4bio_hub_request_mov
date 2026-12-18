import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { ItemDaExecucao, PedidoDeLotes } from "@/dominio/operacao";
import { pedirEnvioImediatoDosEmails } from "@/infraestrutura/repositorios/repositorio-de-emails";
import {
  cancelarLote,
  criarLotes,
  fecharLote,
  listarExecucoesDoLote,
  listarLinhasDisponiveisDaRota,
  listarLotes,
  listarSolicitacoesDaFila,
  obterIndicadoresDaOperacao,
  registrarExecucaoNaTela,
  simularExecucaoNaTela,
  simularLotes,
  type FiltrosDaFila,
  type FiltrosDosLotesDaLista,
} from "@/infraestrutura/repositorios/repositorio-de-operacao";
import { listarLinhasDoLote } from "@/infraestrutura/repositorios/repositorio-de-solicitacoes";
import { CHAVE_DAS_SOLICITACOES } from "./use-solicitacoes";

export const CHAVE_DA_OPERACAO = ["operacao"] as const;

// ------------------------------------------------------------------ leitura

export function useIndicadoresDaOperacao() {
  return useQuery({
    queryKey: [...CHAVE_DA_OPERACAO, "indicadores"],
    queryFn: obterIndicadoresDaOperacao,
  });
}

/** As linhas das solicitações vêm de useLinhasDaSolicitacao (chave das solicitações). */
export function useSolicitacoesDaFila(filtros: FiltrosDaFila) {
  return useQuery({
    queryKey: [...CHAVE_DA_OPERACAO, "fila", filtros],
    queryFn: () => listarSolicitacoesDaFila(filtros),
    placeholderData: keepPreviousData,
  });
}

/** Linhas da rota escolhida no Lake (sem rota, não consulta). */
export function useLinhasDisponiveisDaRota(origem: string | null, destino: string | null) {
  return useQuery({
    queryKey: [...CHAVE_DA_OPERACAO, "lake", origem, destino],
    queryFn: () => listarLinhasDisponiveisDaRota(origem ?? "", destino ?? ""),
    enabled: origem !== null && destino !== null && origem !== destino,
  });
}

export function useLotes(filtros: FiltrosDosLotesDaLista) {
  return useQuery({
    queryKey: [...CHAVE_DA_OPERACAO, "lotes", filtros],
    queryFn: () => listarLotes(filtros),
    placeholderData: keepPreviousData,
  });
}

/** Linhas e execuções do lote aberto no painel (null = painel fechado). */
export function useDetalheDoLote(idDoLote: string | null) {
  const linhas = useQuery({
    queryKey: [...CHAVE_DA_OPERACAO, "lote", idDoLote, "linhas"],
    queryFn: () => listarLinhasDoLote(idDoLote ?? ""),
    enabled: idDoLote !== null,
  });
  const execucoes = useQuery({
    queryKey: [...CHAVE_DA_OPERACAO, "lote", idDoLote, "execucoes"],
    queryFn: () => listarExecucoesDoLote(idDoLote ?? ""),
    enabled: idDoLote !== null,
  });
  return { linhas, execucoes };
}

// ------------------------------------------------------------------ escrita

/** Toda escrita da operação muda também o que o solicitante vê. */
function useMutacaoDaOperacao<Dados, Resultado>(executar: (dados: Dados) => Promise<Resultado>) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: executar,
    onSettled: () =>
      Promise.all([
        clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DA_OPERACAO }),
        clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DAS_SOLICITACOES }),
      ]),
  });
}

/** Só valida: não grava, então não recarrega nada. */
export function useSimularExecucaoNaTela() {
  return useMutation({ mutationFn: simularExecucaoNaTela });
}

export function useRegistrarExecucaoNaTela() {
  return useMutacaoDaOperacao((itens: readonly ItemDaExecucao[]) => registrarExecucaoNaTela(itens));
}

export function useSimularLotes() {
  return useMutation({ mutationFn: (pedido: PedidoDeLotes) => simularLotes(pedido) });
}

export function useCriarLotes() {
  return useMutacaoDaOperacao(criarLotes);
}

export function useCancelarLote() {
  return useMutacaoDaOperacao(cancelarLote);
}

/** Fecha o lote e pede o envio na hora dos e-mails de retorno (sem segurar a tela). */
export function useFecharLote() {
  return useMutacaoDaOperacao(async (idDoLote: string) => {
    const idsDosEmails = await fecharLote(idDoLote);
    void pedirEnvioImediatoDosEmails(idsDosEmails);
    return idsDosEmails;
  });
}
