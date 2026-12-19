import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { TIPO_DO_EXCEL } from "@/dominio/constantes";
import {
  calcularDataDeHojeNoSistema,
  montarCaminhoDoArquivoDaExecucao,
  calcularLoteDaPlanilha,
  montarNomeDoExcelDoDestino,
  montarNomeDoRetornoColado,
  type DestinoDoRetorno,
  type ItemDaExecucao,
  type PedidoDeLotes,
  type PreviaDaExecucao,
  type ResumoDoLote,
} from "@/dominio/operacao";
import { abrirEnderecoDeDownload, baixarArquivo } from "@/infraestrutura/arquivos/baixar-arquivo";
import type { ItemDoArquivoDoLote } from "@/infraestrutura/arquivos/excel-do-lote";
import type { LinhaDoExcelDoLote } from "@/infraestrutura/arquivos/modelo-do-excel-do-lote";
import { ErroDeFormato } from "@/infraestrutura/arquivos/formatos-brasileiros";
import { ErroDeNegocio } from "@/infraestrutura/repositorios/erros";
import { pedirEnvioImediatoDosEmails } from "@/infraestrutura/repositorios/repositorio-de-emails";
import {
  cancelarLote,
  criarLotes,
  desfazerExecucao,
  fecharLote,
  listarExecucoesDoLote,
  listarLinhasDaFilaParaOExcel,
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
async function registrarNaTelaEPedirOsEmails(itens: readonly ItemDaExecucao[]): Promise<string> {
  const { numero, idsDosEmails } = await registrarExecucaoNaTela(itens);
  void pedirEnvioImediatoDosEmails(idsDosEmails);
  return numero;
}

export function useRegistrarExecucaoNaTela() {
  return useMutacaoDaOperacao(registrarNaTelaEPedirOsEmails);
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

// ------------------------------------------------- Excel do lote e da fila

// O exceljs é grande: só carrega quando alguém exporta ou importa.
const carregarExcelDoLote = () => import("@/infraestrutura/arquivos/excel-do-lote");

/** Linhas que a planilha do destino traz: as do lote sem resultado, ou as pendentes da fila. */
function listarLinhasDoDestino(destino: DestinoDoRetorno): Promise<LinhaDoExcelDoLote[]> {
  return destino.tipo === "lote"
    ? listarLinhasDoExcelDoLote(destino.idDoLote)
    : listarLinhasDaFilaParaOExcel(destino.idDaSolicitacao);
}

/** A mesma validação do banco nos dois: 'excel' com o lote, ou 'tela' sem lote. */
export function simularRetornoDoDestino(
  destino: DestinoDoRetorno,
  itens: readonly ItemDaExecucao[],
): Promise<PreviaDaExecucao> {
  return destino.tipo === "lote"
    ? simularImportacaoDoLote(destino.idDoLote, itens)
    : simularExecucaoNaTela(itens);
}

/** Baixa o Excel com as linhas que ainda esperam resultado (do lote ou da fila). */
export function useExportarExcelDoRetorno() {
  return useMutation({
    mutationFn: async (destino: DestinoDoRetorno) => {
      const [linhas, { gerarExcelDoLote }] = await Promise.all([
        listarLinhasDoDestino(destino),
        carregarExcelDoLote(),
      ]);
      if (linhas.length === 0) {
        throw destino.tipo === "lote"
          ? new ErroDeNegocio(
              "LOTE_SEM_LINHAS_PENDENTES",
              "Todas as linhas deste lote já têm resultado.",
            )
          : new ErroDeNegocio(
              "FILA_SEM_LINHAS_PENDENTES",
              "Não há linhas pendentes fora de lote para exportar.",
            );
      }
      const hoje = calcularDataDeHojeNoSistema();
      const conteudo = await gerarExcelDoLote(calcularLoteDaPlanilha(destino), linhas, hoje);
      baixarArquivo(conteudo, montarNomeDoExcelDoDestino(destino, hoje), TIPO_DO_EXCEL);
    },
  });
}

export interface RetornoLido {
  arquivo: File;
  itens: ItemDoArquivoDoLote[];
  previa: PreviaDaExecucao;
}

/** Lê o arquivo no navegador e pede a prévia ao banco (nada é gravado). */
export function useLerRetorno(destino: DestinoDoRetorno) {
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
      return { arquivo, itens, previa: await simularRetornoDoDestino(destino, itens) };
    },
  });
}

/**
 * Grava o retorno. Lote: guarda o arquivo e registra a importação (em
 * conferência). Fila: registra pela tela (definitivo) e pede o e-mail na hora.
 */
async function gravarRetornoNoDestino(
  destino: DestinoDoRetorno,
  itens: readonly ItemDaExecucao[],
  obterArquivo: () => Promise<File>,
): Promise<string> {
  if (destino.tipo === "fila") return registrarNaTelaEPedirOsEmails(itens);
  const idDaExecucao = crypto.randomUUID();
  return registrarImportacaoDoLote({
    idDoLote: destino.idDoLote,
    idDaExecucao,
    arquivo: await obterArquivo(),
    caminhoDoArquivo: montarCaminhoDoArquivoDaExecucao(idDaExecucao),
    itens,
  });
}

/** Confirma a prévia do arquivo enviado. */
export function useConfirmarRetornoDoArquivo(destino: DestinoDoRetorno) {
  return useMutacaoDaOperacao(({ arquivo, itens }: Pick<RetornoLido, "arquivo" | "itens">) =>
    gravarRetornoNoDestino(destino, itens, () => Promise.resolve(arquivo)),
  );
}

/** Linhas que ainda esperam resultado no destino (as que a planilha exportada traz). */
export function useLinhasPendentesDoDestino(destino: DestinoDoRetorno) {
  return useQuery({
    queryKey: [...CHAVE_DA_OPERACAO, "pendentes-da-planilha", destino],
    queryFn: () => listarLinhasDoDestino(destino),
  });
}

export interface RetornoColado {
  /** Linhas do destino com o que foi colado, na ordem dos itens. */
  linhas: readonly LinhaDoExcelDoLote[];
  itens: readonly ItemDaExecucao[];
}

/**
 * Confirma o retorno colado. No lote, a planilha montada com o que foi colado
 * vira o "arquivo original" da execução, como no upload (a fila não guarda arquivo).
 */
export function useConfirmarRetornoColado(destino: DestinoDoRetorno) {
  return useMutacaoDaOperacao(({ linhas, itens }: RetornoColado) =>
    gravarRetornoNoDestino(destino, itens, async () => {
      const { gerarExcelDoLote } = await carregarExcelDoLote();
      const lote = calcularLoteDaPlanilha(destino);
      const conteudo = await gerarExcelDoLote(lote, linhas, calcularDataDeHojeNoSistema());
      return new File([conteudo], montarNomeDoRetornoColado(lote), { type: TIPO_DO_EXCEL });
    }),
  );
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
