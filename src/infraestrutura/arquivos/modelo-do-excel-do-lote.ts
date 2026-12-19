/**
 * Modelo da planilha do lote (T12), sem o exceljs: usado pelo Excel do lote e
 * pela colagem do retorno, que lê as mesmas colunas copiadas da planilha.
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
  /** Retorno já preenchido (planilha gerada a partir da colagem). Sem ele, vem o padrão. */
  retorno?: RetornoDaLinhaDoLote;
}

/** O que a operação preenche, como texto (o banco valida). */
export interface RetornoDaLinhaDoLote {
  quantidadeExecutada: string;
  motivo: string;
  /** "AAAA-MM-DD" (ou o texto que veio, se não for data). */
  executadoEm: string;
}

export const NOME_DA_PLANILHA_DO_LOTE = "Lote";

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

/** Posição (1..n) da coluna no modelo exportado. */
export function calcularPosicaoDaColunaDoLote(chave: ChaveDaColunaDoLote): number {
  return COLUNAS_DO_EXCEL_DO_LOTE.findIndex((coluna) => coluna.chave === chave) + 1;
}

export function completarComZero(numero: number): string {
  return String(numero).padStart(2, "0");
}

/**
 * Data em texto → "AAAA-MM-DD". Aceita "DD/MM/AAAA" e "AAAA-MM-DD"; o que não
 * reconhecer volta como veio, e o banco aponta "data inválida" na linha.
 */
export function converterDataEmTexto(texto: string): string {
  const limpo = texto.trim();
  const brasileira = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(limpo);
  if (!brasileira) return limpo;
  const [, dia, mes, ano] = brasileira;
  return `${ano}-${completarComZero(Number(mes))}-${completarComZero(Number(dia))}`;
}
