import { keepPreviousData, useQuery } from "@tanstack/react-query";

import {
  listarLinhasDaSolicitacao,
  listarSolicitacoes,
  type FiltrosDoInicio,
} from "@/infraestrutura/repositorios/repositorio-de-solicitacoes";

export const CHAVE_DAS_SOLICITACOES = ["solicitacoes"] as const;

export function useSolicitacoes(filtros: FiltrosDoInicio) {
  return useQuery({
    queryKey: [...CHAVE_DAS_SOLICITACOES, "lista", filtros],
    queryFn: () => listarSolicitacoes(filtros),
    placeholderData: keepPreviousData,
  });
}

/** Linhas da solicitação aberta no painel (null = painel fechado). */
export function useLinhasDaSolicitacao(idDaSolicitacao: string | null) {
  return useQuery({
    queryKey: [...CHAVE_DAS_SOLICITACOES, "linhas", idDaSolicitacao],
    queryFn: () => listarLinhasDaSolicitacao(idDaSolicitacao ?? ""),
    enabled: idDaSolicitacao !== null,
  });
}
