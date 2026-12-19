import Papa from "papaparse";

import { SEPARADOR_DO_CSV } from "@/dominio/constantes";
import type { LinhaLidaDoArquivo } from "@/dominio/importacao-de-linhas";
import {
  converterCodigoDoProdutoDigitado,
  converterQuantidadeDigitada,
} from "@/dominio/solicitacao";

/** Colunas do CSV de linhas (PRD US05). Origem e destino: código ou sigla do CD. */
export const COLUNAS_DO_CSV_DE_LINHAS = ["produto", "origem", "destino", "quantidade"] as const;
type ColunaDoCsvDeLinhas = (typeof COLUNAS_DO_CSV_DE_LINHAS)[number];

export const NOME_DO_MODELO_DO_CSV_DE_LINHAS = "modelo-linhas-da-solicitacao.csv";

// BOM: o Excel só abre UTF-8 com acentos certos quando o arquivo começa com ele.
const MARCA_DE_UTF8 = "\uFEFF";
const PRIMEIRA_LINHA_DE_DADOS = 2;

export type ValoresDaLinhaDoCsv = Record<ColunaDoCsvDeLinhas, string>;

/** numeroDaLinha conta o cabeçalho como 1; item é null quando há erro de formato. */
export interface LinhaDoCsvDeLinhas extends LinhaLidaDoArquivo {
  valores: ValoresDaLinhaDoCsv;
}

export interface ResultadoDoCsvDeLinhas {
  colunasAusentes: string[];
  linhas: LinhaDoCsvDeLinhas[];
}

/** Arquivo modelo: só o cabeçalho, no formato que o importador lê. */
export function gerarModeloDoCsvDeLinhas(): string {
  return MARCA_DE_UTF8 + COLUNAS_DO_CSV_DE_LINHAS.join(SEPARADOR_DO_CSV) + "\r\n";
}

/** "Quantidade " / "QUANTIDADE" / cabeçalho com BOM → nome da coluna. */
export function normalizarNomeDaColuna(nome: string): string {
  return nome
    .replace(MARCA_DE_UTF8, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/** Valida o formato de uma linha (CSV ou colada do Excel). O banco valida o resto. */
export function validarValoresDaLinha(
  valores: ValoresDaLinhaDoCsv,
  numeroDaLinha: number,
): LinhaDoCsvDeLinhas {
  const erros: string[] = [];
  const produtoCodigo = converterCodigoDoProdutoDigitado(valores.produto);
  const quantidadeSolicitada = converterQuantidadeDigitada(valores.quantidade);
  const origem = valores.origem.trim().toUpperCase();
  const destino = valores.destino.trim().toUpperCase();

  if (produtoCodigo === null) erros.push("Código de produto inválido.");
  if (origem === "") erros.push("Informe a origem.");
  if (destino === "") erros.push("Informe o destino.");
  if (origem !== "" && origem === destino) erros.push("A origem deve ser diferente do destino.");
  if (quantidadeSolicitada === null) {
    erros.push("A quantidade deve ser um número inteiro maior que zero.");
  }

  if (erros.length > 0 || produtoCodigo === null || quantidadeSolicitada === null) {
    return { numeroDaLinha, valores, item: null, erros };
  }
  return {
    numeroDaLinha,
    valores,
    item: { produtoCodigo, origem, destino, quantidadeSolicitada },
    erros: [],
  };
}

/** Lê o texto do CSV (`;`) e valida o formato de cada linha. O banco valida o resto. */
export function lerCsvDeLinhas(texto: string): ResultadoDoCsvDeLinhas {
  // Linhas em branco são descartadas depois, para a numeração seguir o arquivo.
  const { data: linhasDoArquivo } = Papa.parse<string[]>(texto, { delimiter: SEPARADOR_DO_CSV });
  const [cabecalho = [], ...linhasDeDados] = linhasDoArquivo;
  const colunas = cabecalho.map(normalizarNomeDaColuna);
  const colunasAusentes = COLUNAS_DO_CSV_DE_LINHAS.filter((coluna) => !colunas.includes(coluna));
  if (colunasAusentes.length > 0) return { colunasAusentes, linhas: [] };

  const linhas = linhasDeDados.flatMap((valoresDoArquivo, indice) => {
    const estaEmBranco = valoresDoArquivo.every((valor) => valor.trim() === "");
    if (estaEmBranco) return [];
    const valores = Object.fromEntries(
      COLUNAS_DO_CSV_DE_LINHAS.map((coluna) => [
        coluna,
        (valoresDoArquivo[colunas.indexOf(coluna)] ?? "").trim(),
      ]),
    ) as ValoresDaLinhaDoCsv;
    return [validarValoresDaLinha(valores, indice + PRIMEIRA_LINHA_DE_DADOS)];
  });
  return { colunasAusentes: [], linhas };
}
