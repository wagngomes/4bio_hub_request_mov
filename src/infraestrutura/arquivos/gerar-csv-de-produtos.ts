import Papa from "papaparse";

import { SEPARADOR_DO_CSV } from "@/dominio/constantes";
import type { Produto } from "@/dominio/produto";
import { DEFINICOES_DAS_COLUNAS_DE_PRODUTO } from "./normalizar-produto";

// BOM: o Excel só abre UTF-8 com acentos certos quando o arquivo começa com ele.
const MARCA_DE_UTF8 = "\uFEFF";
const formatoDeNumeroBrasileiro = new Intl.NumberFormat("pt-BR", {
  useGrouping: false,
  maximumFractionDigits: 6,
});

function formatarValorDaCelula(valor: Produto[keyof Produto]): string {
  if (valor === null) return "";
  if (typeof valor === "boolean") return valor ? "S" : "N";
  if (typeof valor === "number") return formatoDeNumeroBrasileiro.format(valor);
  return valor;
}

/**
 * CSV no formato do importador (";" e números com vírgula), com o cabeçalho
 * já normalizado: o arquivo exportado pode ser importado de volta.
 */
export function gerarCsvDeProdutos(produtos: readonly Produto[]): string {
  const cabecalho = DEFINICOES_DAS_COLUNAS_DE_PRODUTO.map((definicao) => definicao.coluna);
  const linhas = produtos.map((produto) =>
    DEFINICOES_DAS_COLUNAS_DE_PRODUTO.map((definicao) =>
      formatarValorDaCelula(produto[definicao.campo]),
    ),
  );
  return MARCA_DE_UTF8 + Papa.unparse([cabecalho, ...linhas], { delimiter: SEPARADOR_DO_CSV });
}
