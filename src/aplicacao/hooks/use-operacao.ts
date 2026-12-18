import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { TIPO_DO_EXCEL } from "@/dominio/constantes";
import {
  calcularDataDeHojeNoSistema,
  montarCaminhoDoArquivoDaExecucao,
  montarNomeDoExcelDoLote,
  type ItemDaExecucao,
  type PedidoDeLotes,
  type PreviaDaExecucao,
  type ResumoDoLote,
} from "@/dominio/operacao";
import { abrirEnderecoDeDownload, baixarArquivo } from "@/infraestrutura/arquivos/baixar-arquivo";
import type { ItemDoArquivoDoLote } from "@/infraestrutura/arquivos/excel-do-lote";
import { ErroDeFormato } from "@/infraestrutura/arquivos/formatos-brasileiros";
import { ErroDeNegocio } from "@/infraestrutura/repositorios/erros";
import { pedirEnvioImediatoDosEmails } from "@/infraestrutura/repositorios/repositorio-de-emails";
import {
  cancelarLote,
  criarLotes,
  desfazerExecucao,
  fecharLote,
  listarExecucoesDoLote,
  listarLinhasDoExcelDoLote,
  obterLinkDoArquivoDaExecucao,
  obterLote,
  registrarImportacaoDoLote,
  simularImportacaoDoLote,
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

/** Lote, linhas e execuções do lote aberto no painel (null = painel fechado). */
export function useDetalheDoLote(idDoLote: string | null) {
  const lote = useQuery({
    queryKey: [...CHAVE_DA_OPERACAO, "lote", idDoLote],
    queryFn: () => obterLote(idDoLote ?? ""),
    enabled: idDoLote !== null,
  });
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
  return { lote, linhas, execucoes };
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

/** Resultado definitivo na hora: o e-mail de retorno sai sem segurar a tela. */
export function useRegistrarExecucaoNaTela() {
  return useMutacaoDaOperacao(async (itens: readonly ItemDaExecucao[]) => {
    const { numero, idsDosEmails } = await registrarExecucaoNaTela(itens);
    void pedirEnvioImediatoDosEmails(idsDosEmails);
    return numero;
  });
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

// ------------------------------------------------------------ Excel do lote

// O exceljs é grande: só carrega quando alguém exporta ou importa.
const carregarExcelDoLote = () => import("@/infraestrutura/arquivos/excel-do-lote");

/** Baixa o Excel com as linhas do lote que ainda esperam resultado. */
export function useExportarExcelDoLote() {
  return useMutation({
    mutationFn: async (lote: ResumoDoLote) => {
      const [linhas, { gerarExcelDoLote }] = await Promise.all([
        listarLinhasDoExcelDoLote(lote.id),
        carregarExcelDoLote(),
      ]);
      if (linhas.length === 0) {
        throw new ErroDeNegocio(
          "LOTE_SEM_LINHAS_PENDENTES",
          "Todas as linhas deste lote já têm resultado.",
        );
      }
      const conteudo = await gerarExcelDoLote(lote.numero, linhas, calcularDataDeHojeNoSistema());
      baixarArquivo(conteudo, montarNomeDoExcelDoLote(lote.numero), TIPO_DO_EXCEL);
    },
  });
}

export interface RetornoLido {
  arquivo: File;
  itens: ItemDoArquivoDoLote[];
  previa: PreviaDaExecucao;
}

/** Lê o arquivo no navegador e pede a prévia ao banco (nada é gravado). */
export function useLerRetornoDoLote(idDoLote: string) {
  return useMutation({
    mutationFn: async (arquivo: File): Promise<RetornoLido> => {
      const { lerExcelDoLote } = await carregarExcelDoLote();
      let itens: ItemDoArquivoDoLote[];
      try {
        itens = await lerExcelDoLote(await arquivo.arrayBuffer());
      } catch (erro) {
        if (erro instanceof ErroDeFormato) {
          throw new ErroDeNegocio("EXE_ARQUIVO_FORA_DO_MODELO", erro.message);
        }
        throw erro;
      }
      return { arquivo, itens, previa: await simularImportacaoDoLote(idDoLote, itens) };
    },
  });
}

/** Confirma a prévia: guarda o arquivo original e grava o resultado. */
export function useConfirmarImportacaoDoLote(idDoLote: string) {
  return useMutacaoDaOperacao(({ arquivo, itens }: Pick<RetornoLido, "arquivo" | "itens">) => {
    const idDaExecucao = crypto.randomUUID();
    return registrarImportacaoDoLote({
      idDoLote,
      idDaExecucao,
      arquivo,
      caminhoDoArquivo: montarCaminhoDoArquivoDaExecucao(idDaExecucao),
      itens,
    });
  });
}

export function useDesfazerExecucao() {
  return useMutacaoDaOperacao(
    ({ idDaExecucao, motivo }: { idDaExecucao: string; motivo: string }) =>
      desfazerExecucao(idDaExecucao, motivo),
  );
}

export function useBaixarArquivoDaExecucao() {
  return useMutation({
    mutationFn: async ({ caminho, nome }: { caminho: string; nome: string }) =>
      abrirEnderecoDeDownload(await obterLinkDoArquivoDaExecucao(caminho), nome),
  });
}
