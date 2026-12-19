import Papa from "papaparse";

import {
  COLUNAS_DO_CSV_DE_LINHAS,
  normalizarNomeDaColuna,
  type ValoresDaLinhaDoCsv,
} from "./csv-de-linhas";

/** O Excel copia as células separadas por tabulação e as linhas por quebra de linha. */
export const SEPARADOR_DO_EXCEL = "\t";

// "1.000" (quantidade formatada no Excel) → "1000". Só milhar com ponto, nunca decimal.
const NUMERO_COM_MILHAR = /^\d{1,3}(\.\d{3})+$/;

export function removerSeparadorDeMilhar(texto: string): string {
  const limpo = texto.trim();
  return NUMERO_COM_MILHAR.test(limpo) ? limpo.replaceAll(".", "") : limpo;
}

/**
 * Lê as células coladas do Excel. Com cabeçalho (produto, origem, destino,
 * quantidade, em qualquer ordem), as colunas seguem o cabeçalho; sem ele, a
 * ordem é produto, origem, destino, quantidade. Linhas em branco são ignoradas.
 * O formato de cada linha é validado depois, junto com as edições da grade.
 */
export function lerLinhasColadasDoExcel(texto: string): ValoresDaLinhaDoCsv[] {
  const { data: linhasColadas } = Papa.parse<string[]>(texto.trim(), {
    delimiter: SEPARADOR_DO_EXCEL,
  });
  const linhasPreenchidas = linhasColadas.filter((celulas) =>
    celulas.some((celula) => celula.trim() !== ""),
  );
  const [primeiraLinha = []] = linhasPreenchidas;
  const nomesDaPrimeiraLinha = primeiraLinha.map(normalizarNomeDaColuna);
  const temCabecalho = nomesDaPrimeiraLinha.includes("produto");

  const posicaoDaColuna = (coluna: (typeof COLUNAS_DO_CSV_DE_LINHAS)[number], indice: number) =>
    temCabecalho ? nomesDaPrimeiraLinha.indexOf(coluna) : indice;

  return linhasPreenchidas.slice(temCabecalho ? 1 : 0).map((celulas) => {
    const valores = Object.fromEntries(
      COLUNAS_DO_CSV_DE_LINHAS.map((coluna, indice) => [
        coluna,
        (celulas[posicaoDaColuna(coluna, indice)] ?? "").trim(),
      ]),
    ) as ValoresDaLinhaDoCsv;
    return { ...valores, quantidade: removerSeparadorDeMilhar(valores.quantidade) };
  });
}
