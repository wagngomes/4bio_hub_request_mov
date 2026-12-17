import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { DIAS_DA_JANELA_DE_CONCLUIDAS } from "@/dominio/constantes";
import { calcularInicioDaJanelaDeConcluidas } from "@/dominio/solicitacao";
import {
  listarLinhasDaSolicitacao,
  listarSolicitacoes,
  obterIndicadoresDoInicio,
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

export function useIndicadoresDoInicio() {
  return useQuery({
    queryKey: [...CHAVE_DAS_SOLICITACOES, "indicadores"],
    queryFn: () =>
      obterIndicadoresDoInicio(
        calcularInicioDaJanelaDeConcluidas(new Date(), DIAS_DA_JANELA_DE_CONCLUIDAS),
      ),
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
