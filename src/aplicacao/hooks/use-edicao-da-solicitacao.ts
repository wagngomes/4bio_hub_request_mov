import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { TEMPO_DE_VALIDADE_DO_PRODUTO_EM_CACHE_EM_MS } from "@/dominio/constantes";
import type { CabecalhoDaSolicitacao, ItemParaSalvar } from "@/dominio/solicitacao";
import {
  listarProdutosPorCodigos,
  obterProdutoPorCodigo,
} from "@/infraestrutura/repositorios/repositorio-de-produtos";
import {
  atualizarSolicitacao,
  criarSolicitacao,
  enviarSolicitacao,
  inativarSolicitacao,
  listarHistoricoDaSolicitacao,
  obterSolicitacao,
  removerItem,
  salvarItens,
  simularItens,
} from "@/infraestrutura/repositorios/repositorio-de-solicitacoes";
import { pedirEnvioImediatoDosEmails } from "@/infraestrutura/repositorios/repositorio-de-emails";
import { CHAVE_DAS_SOLICITACOES } from "./use-solicitacoes";

const CHAVE_DOS_PRODUTOS_POR_CODIGO = ["produtos", "por-codigo"] as const;

// ------------------------------------------------------------------ leitura

export function useSolicitacao(id: string) {
  return useQuery({
    queryKey: [...CHAVE_DAS_SOLICITACOES, "detalhe", id],
    queryFn: () => obterSolicitacao(id),
  });
}

export function useHistoricoDaSolicitacao(id: string, estaHabilitado: boolean) {
  return useQuery({
    queryKey: [...CHAVE_DAS_SOLICITACOES, "historico", id],
    queryFn: () => listarHistoricoDaSolicitacao(id),
    enabled: estaHabilitado,
  });
}

/** Busca sob demanda (Enter no código do produto), com cache curto. */
export function useBuscarProduto() {
  const clienteDeConsultas = useQueryClient();
  return (codigo: number) =>
    clienteDeConsultas.fetchQuery({
      queryKey: [...CHAVE_DOS_PRODUTOS_POR_CODIGO, codigo],
      queryFn: () => obterProdutoPorCodigo(codigo),
      staleTime: TEMPO_DE_VALIDADE_DO_PRODUTO_EM_CACHE_EM_MS,
    });
}

/** Produtos das linhas do CSV, para a prévia mostrar a descrição. */
export function useProdutosPorCodigos(codigos: readonly number[]) {
  const codigosOrdenados = [...new Set(codigos)].sort((a, b) => a - b);
  return useQuery({
    queryKey: [...CHAVE_DOS_PRODUTOS_POR_CODIGO, "lista", codigosOrdenados],
    queryFn: () => listarProdutosPorCodigos(codigosOrdenados),
    enabled: codigosOrdenados.length > 0,
    staleTime: TEMPO_DE_VALIDADE_DO_PRODUTO_EM_CACHE_EM_MS,
  });
}

// ------------------------------------------------------------------ escrita

/** Toda escrita recarrega as consultas de solicitações (lista, detalhe, linhas). */
function useMutacaoDaSolicitacao<Dados, Resultado>(executar: (dados: Dados) => Promise<Resultado>) {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: executar,
    onSettled: () => clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DAS_SOLICITACOES }),
  });
}

export function useCriarSolicitacao() {
  return useMutacaoDaSolicitacao(criarSolicitacao);
}

export function useAtualizarSolicitacao(id: string) {
  return useMutacaoDaSolicitacao((cabecalho: CabecalhoDaSolicitacao) =>
    atualizarSolicitacao(id, cabecalho),
  );
}

export function useSalvarItens(id: string) {
  return useMutacaoDaSolicitacao((itens: readonly ItemParaSalvar[]) => salvarItens(id, itens));
}

/** Só valida: não grava, então não recarrega nada. */
export function useSimularItens(id: string) {
  return useMutation({
    mutationFn: (itens: readonly ItemParaSalvar[]) => simularItens(id, itens),
  });
}

export function useRemoverItem() {
  return useMutacaoDaSolicitacao(removerItem);
}

// O e-mail sai na hora, sem segurar a tela: se falhar, a fila tenta de novo.

export function useEnviarSolicitacao(id: string) {
  return useMutacaoDaSolicitacao(async () => {
    const { numero, idDoEmail } = await enviarSolicitacao(id);
    void pedirEnvioImediatoDosEmails([idDoEmail]);
    return numero;
  });
}

export function useInativarSolicitacao(id: string) {
  return useMutacaoDaSolicitacao(async (motivo: string) => {
    const idDoEmail = await inativarSolicitacao(id, motivo);
    void pedirEnvioImediatoDosEmails([idDoEmail]);
  });
}
