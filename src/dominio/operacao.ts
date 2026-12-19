import { z } from "zod";

import {
  EXTENSAO_DO_EXCEL,
  FUSO_HORARIO_DO_SISTEMA,
  PASTA_DOS_ARQUIVOS_DE_EXECUCAO,
} from "./constantes";
import type { AparenciaDoStatus } from "./status";

/**
 * Telas da operação (T11). As regras (o que pode ser processado, cancelado,
 * fechado ou desfeito) vêm do banco, pelas flags das views; aqui ficam os
 * tipos e as montagens puras que a tela precisa.
 */

// -------------------------------------------------------------------- linhas

/** Linha que a operação pode processar (view linha_disponivel_da_operacao). */
export interface LinhaDisponivel {
  id: string;
  solicitacaoId: string;
  solicitacaoNumero: string;
  solicitacaoTitulo: string;
  solicitacaoEnviadaEm: string;
  solicitanteNome: string;
  linha: number;
  produtoCodigo: number;
  produtoDescricao: string;
  produtoLaboratorio: string | null;
  produtoComprador: string | null;
  produtoTributacao: string | null;
  produtoTipoDeConservacao: string | null;
  origemCd: string;
  origemNome: string;
  destinoCd: string;
  destinoNome: string;
  quantidadeSolicitada: number;
  cmvUnitario: number | null;
  valor: number | null;
  possuiCmv: boolean;
}

/** O mínimo para processar uma linha na tela (fila e Lake usam a mesma janela). */
export interface LinhaParaProcessar {
  id: string;
  linha: number;
  solicitacaoNumero: string | null;
  produtoCodigo: number;
  produtoDescricao: string;
  quantidadeSolicitada: number;
}

export interface TotaisDasLinhas {
  quantidadeDeLinhas: number;
  valorTotal: number;
  quantidadeSemCmv: number;
}

export function calcularTotaisDasLinhas(
  linhas: readonly Pick<LinhaDisponivel, "valor" | "possuiCmv">[],
): TotaisDasLinhas {
  return {
    quantidadeDeLinhas: linhas.length,
    valorTotal: linhas.reduce((soma, linha) => soma + (linha.valor ?? 0), 0),
    quantidadeSemCmv: linhas.filter((linha) => !linha.possuiCmv).length,
  };
}

// ----------------------------------------------------------------- indicadores

export interface IndicadoresDaOperacao {
  linhasPendentes: number;
  valorPendente: number;
  lotesAbertos: number;
  lotesImportados: number;
  maisAntiga: { numero: string | null; diasEmAberto: number } | null;
}

// ------------------------------------------------------- processar na tela

export const RESULTADOS_DA_TELA = ["transferido", "parcial", "nao_realizado"] as const;
export type ResultadoDaTela = (typeof RESULTADOS_DA_TELA)[number];

export const ROTULO_DO_RESULTADO_DA_TELA: Record<ResultadoDaTela, string> = {
  transferido: "Transferido",
  parcial: "Parcial",
  nao_realizado: "Não realizado",
};

/** Parcial e não realizado pedem motivo (o banco também exige). */
export function resultadoExigeMotivo(resultado: ResultadoDaTela): boolean {
  return resultado !== "transferido";
}

/** Linha enviada a simular_execucao / registrar_execucao. */
export interface ItemDaExecucao {
  itemId: string;
  /** Da tela, número; do Excel, o texto da célula (o banco valida). */
  quantidadeExecutada: number | string;
  motivo: string | null;
  /** "AAAA-MM-DD". */
  executadoEm: string;
}

export interface DecisaoDaTela {
  resultado: ResultadoDaTela;
  motivo: string;
  executadoEm: string;
  /** Só no parcial: quantidade executada por id da linha. */
  quantidadesDoParcial: Readonly<Record<string, number | null>>;
}

/**
 * Converte a decisão da tela em itens da execução. Quantidade inválida no
 * parcial vai como -1: o banco recusa a linha e a prévia mostra o erro (a
 * validação mora no banco, não aqui).
 */
export function montarItensDaExecucao(
  linhas: readonly LinhaParaProcessar[],
  decisao: DecisaoDaTela,
): ItemDaExecucao[] {
  const QUANTIDADE_RECUSADA_PELO_BANCO = -1;
  const motivo = resultadoExigeMotivo(decisao.resultado) ? decisao.motivo.trim() : null;
  return linhas.map((linha) => {
    let quantidadeExecutada: number;
    if (decisao.resultado === "transferido") quantidadeExecutada = linha.quantidadeSolicitada;
    else if (decisao.resultado === "nao_realizado") quantidadeExecutada = 0;
    else
      quantidadeExecutada =
        decisao.quantidadesDoParcial[linha.id] ?? QUANTIDADE_RECUSADA_PELO_BANCO;
    return { itemId: linha.id, quantidadeExecutada, motivo, executadoEm: decisao.executadoEm };
  });
}

export interface ErroDaExecucao {
  /** Posição 1..n do item enviado, ou null para o envio todo. */
  indice: number | null;
  codigo: string;
  mensagem: string;
}

export interface ResumoDosResultados {
  transferidas: number;
  parciais: number;
  naoRealizadas: number;
}

export interface PreviaDaExecucao {
  ok: boolean;
  erros: ErroDaExecucao[];
  resumo: ResumoDosResultados;
}

const formatadorDaDataDoSistema = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO_HORARIO_DO_SISTEMA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Data de hoje em Brasília, "AAAA-MM-DD" (valor inicial do campo de data). */
export function calcularDataDeHojeNoSistema(agora: Date = new Date()): string {
  return formatadorDaDataDoSistema.format(agora);
}

export const esquemaDaDecisaoDaTela = z
  .object({
    resultado: z.enum(RESULTADOS_DA_TELA),
    motivo: z.string(),
    executadoEm: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
  })
  .refine((dados) => !resultadoExigeMotivo(dados.resultado) || dados.motivo.trim() !== "", {
    message: "Informe o motivo.",
    path: ["motivo"],
  });
export type DadosDaDecisaoDaTela = z.infer<typeof esquemaDaDecisaoDaTela>;

// ------------------------------------------------------------------- lotes

export const CHAVES_DOS_FILTROS_DOS_LOTES = [
  "conservacao",
  "tributacao",
  "fornecedor",
  "comprador",
] as const;
export type ChaveDoFiltroDosLotes = (typeof CHAVES_DOS_FILTROS_DOS_LOTES)[number];
export type FiltrosDosLotes = Record<ChaveDoFiltroDosLotes, readonly string[]>;

export const ROTULO_DO_FILTRO_DOS_LOTES: Record<ChaveDoFiltroDosLotes, string> = {
  conservacao: "Conservação",
  tributacao: "Tributação",
  fornecedor: "Fornecedor",
  comprador: "Comprador",
};

export const FILTROS_DOS_LOTES_VAZIOS: FiltrosDosLotes = {
  conservacao: [],
  tributacao: [],
  fornecedor: [],
  comprador: [],
};

/** Campo da linha que cada filtro olha (fornecedor = laboratório, como no banco). */
const CAMPO_DO_FILTRO: Record<ChaveDoFiltroDosLotes, keyof LinhaDisponivel> = {
  conservacao: "produtoTipoDeConservacao",
  tributacao: "produtoTributacao",
  fornecedor: "produtoLaboratorio",
  comprador: "produtoComprador",
};

/** Opções de cada filtro: os valores que existem nas linhas da rota. */
export function calcularOpcoesDosFiltros(
  linhas: readonly LinhaDisponivel[],
): Record<ChaveDoFiltroDosLotes, string[]> {
  const opcoes = {} as Record<ChaveDoFiltroDosLotes, string[]>;
  for (const chave of CHAVES_DOS_FILTROS_DOS_LOTES) {
    const valores = new Set<string>();
    for (const linha of linhas) {
      const valor = linha[CAMPO_DO_FILTRO[chave]];
      if (typeof valor === "string" && valor.trim() !== "") valores.add(valor);
    }
    opcoes[chave] = [...valores].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }
  return opcoes;
}

/** Só as chaves com valores; sem nenhum, null (sem filtro). */
export function converterFiltrosParaOBanco(
  filtros: FiltrosDosLotes,
): Partial<Record<ChaveDoFiltroDosLotes, string[]>> | null {
  const usados = Object.fromEntries(
    CHAVES_DOS_FILTROS_DOS_LOTES.filter((chave) => filtros[chave].length > 0).map((chave) => [
      chave,
      [...filtros[chave]],
    ]),
  );
  return Object.keys(usados).length > 0 ? usados : null;
}

export interface LinhaDoLoteSimulado {
  itemId: string;
  solicitacaoNumero: string;
  linha: number;
  produtoCodigo: number;
  produtoDescricao: string;
  quantidadeSolicitada: number;
  valor: number | null;
}

export interface LoteSimulado {
  indice: number;
  valorTotal: number;
  quantidadeDeLinhas: number;
  estaAcimaDoTeto: boolean;
  linhas: LinhaDoLoteSimulado[];
}

export interface AvisoDosLotes {
  codigo: string;
  mensagem: string;
}

export interface SimulacaoDeLotes {
  lotes: LoteSimulado[];
  semCmv: LinhaDoLoteSimulado[];
  avisos: AvisoDosLotes[];
  valorTotal: number;
  quantidadeDeLinhas: number;
}

export interface PedidoDeLotes {
  origem: string;
  destino: string;
  filtros: FiltrosDosLotes;
  teto: number;
}

export interface LotesCriados {
  lotes: { id: string; numero: string; valorTotal: number; quantidadeDeLinhas: number }[];
  avisos: AvisoDosLotes[];
}

export const STATUS_DO_LOTE = ["aberto", "importado", "fechado", "cancelado"] as const;
export type StatusDoLote = (typeof STATUS_DO_LOTE)[number];

export const APARENCIA_DO_STATUS_DO_LOTE: Record<StatusDoLote, AparenciaDoStatus> = {
  aberto: { rotulo: "Aberto", tom: "andamento" },
  importado: { rotulo: "Em conferência", tom: "conferencia" },
  fechado: { rotulo: "Fechado", tom: "sucesso" },
  cancelado: { rotulo: "Cancelado", tom: "inativo" },
};

export const ABAS_DOS_LOTES = ["abertos", "importados", "fechados", "cancelados"] as const;
export type AbaDosLotes = (typeof ABAS_DOS_LOTES)[number];

export const STATUS_DA_ABA_DOS_LOTES: Record<AbaDosLotes, StatusDoLote> = {
  abertos: "aberto",
  importados: "importado",
  fechados: "fechado",
  cancelados: "cancelado",
};

export const ROTULO_DA_ABA_DOS_LOTES: Record<AbaDosLotes, string> = {
  abertos: "Abertos",
  importados: "Em conferência",
  fechados: "Fechados",
  cancelados: "Cancelados",
};

/** Lote como a view lote_resumo o descreve. */
export interface ResumoDoLote {
  id: string;
  numero: string;
  origemCd: string;
  origemNome: string;
  destinoCd: string;
  destinoNome: string;
  filtros: { [chave in ChaveDoFiltroDosLotes]?: string[] | undefined } | null;
  tetoValor: number;
  valorTotal: number;
  quantidadeDeLinhas: number;
  quantidadeDeLinhasComResultado: number;
  status: StatusDoLote;
  criadoPorNome: string;
  criadoEm: string;
  fechadoEm: string | null;
  canceladoEm: string | null;
  podeSerCancelado: boolean;
  podeSerFechado: boolean;
}

/** "Conservação: REFRIGERADO · Fornecedor: X, Y"; sem filtro → null. */
export function descreverFiltrosDoLote(filtros: ResumoDoLote["filtros"]): string | null {
  if (!filtros) return null;
  const partes = CHAVES_DOS_FILTROS_DOS_LOTES.flatMap((chave) => {
    const valores = filtros[chave];
    return valores && valores.length > 0
      ? [`${ROTULO_DO_FILTRO_DOS_LOTES[chave]}: ${valores.join(", ")}`]
      : [];
  });
  return partes.length > 0 ? partes.join(" · ") : null;
}

export const STATUS_DA_EXECUCAO = ["em_conferencia", "fechada", "estornada"] as const;
export type StatusDaExecucao = (typeof STATUS_DA_EXECUCAO)[number];

export const APARENCIA_DO_STATUS_DA_EXECUCAO: Record<StatusDaExecucao, AparenciaDoStatus> = {
  em_conferencia: { rotulo: "Em conferência", tom: "conferencia" },
  fechada: { rotulo: "Fechada", tom: "sucesso" },
  estornada: { rotulo: "Desfeita", tom: "inativo" },
};

/** Execução como a view execucao_resumo a descreve. */
export interface ResumoDaExecucao {
  id: string;
  numero: string;
  loteId: string | null;
  loteNumero: string | null;
  origem: "excel" | "tela";
  status: StatusDaExecucao;
  arquivoNome: string | null;
  arquivoCaminho: string | null;
  quantidadeDeLinhas: number;
  resumo: ResumoDosResultados;
  criadoPorNome: string;
  criadoEm: string;
  fechadaEm: string | null;
  estornadaEm: string | null;
  motivoDoEstorno: string | null;
  podeSerDesfeita: boolean;
}

/**
 * Caminho do arquivo da importação no Storage: execucoes/AAAA/MM/{id}.xlsx
 * (mês de Brasília). O banco exige a pasta execucoes/.
 */
export function montarCaminhoDoArquivoDaExecucao(
  idDaExecucao: string,
  agora: Date = new Date(),
): string {
  const [ano, mes] = calcularDataDeHojeNoSistema(agora).split("-");
  return `${PASTA_DOS_ARQUIVOS_DE_EXECUCAO}/${ano}/${mes}/${idDaExecucao}${EXTENSAO_DO_EXCEL}`;
}

/** "LOT-2026-0001.xlsx". */
export function montarNomeDoExcelDoLote(numeroDoLote: string): string {
  return `${numeroDoLote}${EXTENSAO_DO_EXCEL}`;
}

/** "LOT-2026-0001-colado.xlsx": planilha gerada com o retorno colado na tela. */
export function montarNomeDoRetornoColado(numeroDoLote: string): string {
  return `${numeroDoLote}-colado${EXTENSAO_DO_EXCEL}`;
}

/**
 * Para onde vai o retorno da planilha (exportar → preencher → enviar ou colar).
 * Lote: execução 'excel', em conferência até o fechamento, com o arquivo guardado.
 * Fila: execução 'tela' (linhas pendentes fora de lote), definitiva na hora.
 */
export type DestinoDoRetorno =
  | { tipo: "lote"; idDoLote: string; numeroDoLote: string }
  | { tipo: "fila"; idDaSolicitacao: string | null; numeroDaSolicitacao: string | null };

/** Prefixo dos arquivos da fila sem solicitação escolhida: "fila-2026-12-19.xlsx". */
const PREFIXO_DO_EXCEL_DA_FILA = "fila";

/** Nome do Excel exportado: o do lote, ou "SOL-2026-0007-2026-12-19.xlsx" / "fila-2026-12-19.xlsx". */
export function montarNomeDoExcelDoDestino(destino: DestinoDoRetorno, dataDeHoje: string): string {
  if (destino.tipo === "lote") return montarNomeDoExcelDoLote(destino.numeroDoLote);
  const prefixo = destino.numeroDaSolicitacao ?? PREFIXO_DO_EXCEL_DA_FILA;
  return `${prefixo}-${dataDeHoje}${EXTENSAO_DO_EXCEL}`;
}

/** O que preenche a coluna "lote" da planilha (vazia na fila). */
export function calcularLoteDaPlanilha(destino: DestinoDoRetorno): string {
  return destino.tipo === "lote" ? destino.numeroDoLote : "";
}

/** Mensagem depois de gravar o retorno. */
export function descreverRetornoGravado(destino: DestinoDoRetorno, numero: string): string {
  return destino.tipo === "lote"
    ? `Importação ${numero} gravada. As linhas ficam em conferência até o fechamento.`
    : `Execução ${numero} gravada. O resultado já vale e o e-mail de retorno sai agora.`;
}

/**
 * Só lote aberto recebe o Excel (mostra os botões de exportar e importar).
 * O banco revalida na importação (EXE_LOTE_NAO_ACEITA_IMPORTACAO).
 */
export function loteAceitaImportacao(status: StatusDoLote): boolean {
  return status === "aberto";
}

export const esquemaDoDesfazer = z.object({
  motivo: z.string().trim().min(1, "Informe o motivo para desfazer."),
});
export type DadosDoDesfazer = z.infer<typeof esquemaDoDesfazer>;
