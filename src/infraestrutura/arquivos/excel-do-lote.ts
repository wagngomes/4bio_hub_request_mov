import ExcelJS from "exceljs";

import type { ItemDaExecucao } from "@/dominio/operacao";
import { ErroDeFormato } from "./formatos-brasileiros";

/**
 * Excel do lote (T12). Exporta as linhas com as colunas travadas, menos as que a
 * operação preenche (quantidade executada, motivo e data). O id da linha fica
 * numa coluna oculta: é ele que liga o retorno à linha.
 *
 * Na leitura, o que vem do arquivo vai como texto para o banco: quem valida
 * quantidade, motivo e data é simular_execucao (uma regra em um lugar só).
 */

/** Linha do lote como vai para a planilha. */
export interface LinhaDoExcelDoLote {
  id: string;
  solicitacaoNumero: string;
  linha: number;
  produtoCodigo: number;
  produtoDescricao: string;
  origem: string;
  destino: string;
  quantidadeSolicitada: number;
}

export const NOME_DA_PLANILHA_DO_LOTE = "Lote";
const FORMATO_DA_DATA_NO_EXCEL = "dd/mm/yyyy";
const LINHA_DO_CABECALHO = 1;

interface ColunaDoExcel {
  chave: string;
  largura: number;
  estaOculta?: boolean;
  /** Preenchida pela operação: fica destravada. */
  eEditavel?: boolean;
}

export const COLUNAS_DO_EXCEL_DO_LOTE = [
  { chave: "id_da_linha", largura: 38, estaOculta: true },
  { chave: "lote", largura: 16 },
  { chave: "solicitacao", largura: 16 },
  { chave: "linha", largura: 8 },
  { chave: "produto", largura: 12 },
  { chave: "descricao", largura: 48 },
  { chave: "origem", largura: 24 },
  { chave: "destino", largura: 24 },
  { chave: "quantidade_solicitada", largura: 14 },
  { chave: "quantidade_executada", largura: 14, eEditavel: true },
  { chave: "motivo", largura: 36, eEditavel: true },
  { chave: "executado_em", largura: 14, eEditavel: true },
] as const satisfies readonly ColunaDoExcel[];

export type ChaveDaColunaDoLote = (typeof COLUNAS_DO_EXCEL_DO_LOTE)[number]["chave"];
type ChaveDaColuna = ChaveDaColunaDoLote;

/** Posição (1..n) da coluna no modelo exportado. */
export function calcularPosicaoDaColunaDoLote(chave: ChaveDaColunaDoLote): number {
  return COLUNAS_DO_EXCEL_DO_LOTE.findIndex((coluna) => coluna.chave === chave) + 1;
}

/** "AAAA-MM-DD" → Date à meia-noite UTC (o Excel guarda a data sem fuso). */
function converterDataDoBancoParaOExcel(data: string): Date {
  return new Date(`${data}T00:00:00Z`);
}

/**
 * Gera a planilha do lote. A quantidade executada já vem com a solicitada e a
 * data com hoje: a operação só muda o que não foi como pedido.
 */
export async function gerarExcelDoLote(
  numeroDoLote: string,
  linhas: readonly LinhaDoExcelDoLote[],
  dataDeHoje: string,
): Promise<ArrayBuffer> {
  const pasta = new ExcelJS.Workbook();
  const planilha = pasta.addWorksheet(NOME_DA_PLANILHA_DO_LOTE, {
    views: [{ state: "frozen", ySplit: LINHA_DO_CABECALHO }],
  });
  planilha.columns = COLUNAS_DO_EXCEL_DO_LOTE.map((coluna) => ({
    header: coluna.chave,
    key: coluna.chave,
    width: coluna.largura,
    hidden: "estaOculta" in coluna && coluna.estaOculta,
  }));
  planilha.getRow(LINHA_DO_CABECALHO).font = { bold: true };

  for (const linha of linhas) {
    const valores: Record<ChaveDaColuna, string | number | Date> = {
      id_da_linha: linha.id,
      lote: numeroDoLote,
      solicitacao: linha.solicitacaoNumero,
      linha: linha.linha,
      produto: linha.produtoCodigo,
      descricao: linha.produtoDescricao,
      origem: linha.origem,
      destino: linha.destino,
      quantidade_solicitada: linha.quantidadeSolicitada,
      quantidade_executada: linha.quantidadeSolicitada,
      motivo: "",
      executado_em: converterDataDoBancoParaOExcel(dataDeHoje),
    };
    const linhaDaPlanilha = planilha.addRow(valores);
    COLUNAS_DO_EXCEL_DO_LOTE.forEach((coluna, posicao) => {
      if ("eEditavel" in coluna && coluna.eEditavel) {
        linhaDaPlanilha.getCell(posicao + 1).protection = { locked: false };
      }
    });
    linhaDaPlanilha.getCell(calcularPosicaoDaColunaDoLote("executado_em")).numFmt =
      FORMATO_DA_DATA_NO_EXCEL;
  }

  // Sem senha: a trava evita engano, não é segurança (o banco valida tudo).
  await planilha.protect("", {
    selectLockedCells: true,
    selectUnlockedCells: true,
    formatColumns: true,
    autoFilter: true,
    sort: true,
  });
  return pasta.xlsx.writeBuffer() as Promise<ArrayBuffer>;
}

// ------------------------------------------------------------------ leitura

const DIAS_ENTRE_1899_E_1970 = 25569;
const MILISSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

function completarComZero(numero: number): string {
  return String(numero).padStart(2, "0");
}

/**
 * Data da célula → "AAAA-MM-DD". Aceita data do Excel, número serial,
 * "DD/MM/AAAA" e "AAAA-MM-DD". O que não reconhecer volta como veio, e o
 * banco aponta "data inválida" na linha.
 */
export function converterDataDaCelula(valor: ExcelJS.CellValue): string {
  if (valor instanceof Date) {
    return `${valor.getUTCFullYear()}-${completarComZero(valor.getUTCMonth() + 1)}-${completarComZero(valor.getUTCDate())}`;
  }
  if (typeof valor === "number") {
    return converterDataDaCelula(
      new Date((valor - DIAS_ENTRE_1899_E_1970) * MILISSEGUNDOS_POR_DIA),
    );
  }
  const texto = converterTextoDaCelula(valor);
  const brasileira = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(texto);
  if (brasileira) {
    const [, dia, mes, ano] = brasileira;
    return `${ano}-${completarComZero(Number(mes))}-${completarComZero(Number(dia))}`;
  }
  return texto;
}

/** Texto da célula, qualquer que seja o tipo (fórmula, rich text, hyperlink). */
export function converterTextoDaCelula(valor: ExcelJS.CellValue): string {
  if (valor === null || valor === undefined) return "";
  if (typeof valor === "object") {
    if (valor instanceof Date) return valor.toISOString();
    if ("result" in valor) return converterTextoDaCelula(valor.result as ExcelJS.CellValue);
    if ("richText" in valor)
      return valor.richText
        .map((parte) => parte.text)
        .join("")
        .trim();
    if ("text" in valor) return String(valor.text).trim();
    return "";
  }
  return String(valor).trim();
}

/** Item lido do arquivo, com a linha da planilha (para a prévia apontar o erro). */
export interface ItemDoArquivoDoLote extends ItemDaExecucao {
  linhaDoArquivo: number;
}

/**
 * Lê o retorno do lote: uma linha por id_da_linha preenchido. Erro de formato
 * só quando o arquivo não segue o modelo (sem a planilha ou sem as colunas).
 */
export async function lerExcelDoLote(conteudo: ArrayBuffer): Promise<ItemDoArquivoDoLote[]> {
  const pasta = new ExcelJS.Workbook();
  try {
    await pasta.xlsx.load(conteudo);
  } catch {
    throw new ErroDeFormato("O arquivo não é um Excel (.xlsx) válido.");
  }
  const planilha = pasta.getWorksheet(NOME_DA_PLANILHA_DO_LOTE) ?? pasta.worksheets[0];
  if (!planilha) throw new ErroDeFormato("O arquivo não tem planilha.");

  const posicaoDaColuna = new Map<string, number>();
  planilha.getRow(LINHA_DO_CABECALHO).eachCell((celula, posicao) => {
    posicaoDaColuna.set(converterTextoDaCelula(celula.value), posicao);
  });
  const colunasObrigatorias: ChaveDaColuna[] = [
    "id_da_linha",
    "quantidade_executada",
    "motivo",
    "executado_em",
  ];
  const ausentes = colunasObrigatorias.filter((chave) => !posicaoDaColuna.has(chave));
  if (ausentes.length > 0) {
    throw new ErroDeFormato(
      `O arquivo não segue o modelo do lote: faltam as colunas ${ausentes.join(", ")}. Exporte o Excel do lote de novo.`,
    );
  }

  const valorDa = (linha: ExcelJS.Row, chave: ChaveDaColuna) =>
    linha.getCell(posicaoDaColuna.get(chave) ?? 0).value;

  const itens: ItemDoArquivoDoLote[] = [];
  planilha.eachRow((linha, numeroDaLinha) => {
    if (numeroDaLinha === LINHA_DO_CABECALHO) return;
    const itemId = converterTextoDaCelula(valorDa(linha, "id_da_linha"));
    if (itemId === "") return;
    const motivo = converterTextoDaCelula(valorDa(linha, "motivo"));
    itens.push({
      itemId,
      quantidadeExecutada: converterTextoDaCelula(valorDa(linha, "quantidade_executada")),
      motivo: motivo === "" ? null : motivo,
      executadoEm: converterDataDaCelula(valorDa(linha, "executado_em")),
      linhaDoArquivo: numeroDaLinha,
    });
  });
  return itens;
}
