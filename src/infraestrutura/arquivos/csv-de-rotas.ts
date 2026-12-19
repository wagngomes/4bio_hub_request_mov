import Papa from "papaparse";

import { SEPARADOR_DO_CSV } from "@/dominio/constantes";
import { lerHabilitacao, lerSla, type Rota, type RotaParaGravar } from "@/dominio/rota";
import { normalizarNomeDaColuna } from "./csv-de-linhas";

/** Colunas do CSV de rotas. Origem e destino: código ou sigla do CD. */
export const COLUNAS_DO_CSV_DE_ROTAS = ["origem", "destino", "habilitado", "sla"] as const;
type ColunaDoCsvDeRotas = (typeof COLUNAS_DO_CSV_DE_ROTAS)[number];
export type ValoresDaRotaDoCsv = Record<ColunaDoCsvDeRotas, string>;

// BOM: o Excel só abre UTF-8 com acentos certos quando o arquivo começa com ele.
const MARCA_DE_UTF8 = "\uFEFF";
const QUEBRA_DE_LINHA = "\r\n";
const PRIMEIRA_LINHA_DE_DADOS = 2;

export interface RotaDoCsv {
  /** Conta o cabeçalho como 1, como no Excel. */
  numeroDaLinha: number;
  valores: ValoresDaRotaDoCsv;
  /** null quando há erro de formato. */
  rota: RotaParaGravar | null;
  erros: string[];
}

export interface ResultadoDoCsvDeRotas {
  colunasAusentes: string[];
  linhas: RotaDoCsv[];
}

export function validarValoresDaRota(
  valores: ValoresDaRotaDoCsv,
  numeroDaLinha: number,
): RotaDoCsv {
  const erros: string[] = [];
  const origem = valores.origem.trim().toUpperCase();
  const destino = valores.destino.trim().toUpperCase();
  const estaHabilitada = lerHabilitacao(valores.habilitado);
  const slaEmDiasUteis = lerSla(valores.sla);

  if (origem === "") erros.push("Informe a origem.");
  if (destino === "") erros.push("Informe o destino.");
  if (origem !== "" && origem === destino) erros.push("A origem deve ser diferente do destino.");
  if (estaHabilitada === null) erros.push('Habilitado deve ser "sim" ou "não".');
  if (slaEmDiasUteis === undefined) erros.push("SLA inválido (número inteiro de dias úteis).");
  if (estaHabilitada === true && slaEmDiasUteis === null)
    erros.push("Rota habilitada precisa de SLA.");

  if (erros.length > 0 || estaHabilitada === null || slaEmDiasUteis === undefined) {
    return { numeroDaLinha, valores, rota: null, erros };
  }
  return {
    numeroDaLinha,
    valores,
    rota: { origem, destino, estaHabilitada, slaEmDiasUteis },
    erros: [],
  };
}

/** Lê o CSV (`;`) e valida o formato de cada linha. O banco valida o resto (CDs, repetidas). */
export function lerCsvDeRotas(texto: string): ResultadoDoCsvDeRotas {
  const { data: linhasDoArquivo } = Papa.parse<string[]>(texto, { delimiter: SEPARADOR_DO_CSV });
  const [cabecalho = [], ...linhasDeDados] = linhasDoArquivo;
  const colunas = cabecalho.map(normalizarNomeDaColuna);
  const colunasAusentes = COLUNAS_DO_CSV_DE_ROTAS.filter((coluna) => !colunas.includes(coluna));
  if (colunasAusentes.length > 0) return { colunasAusentes, linhas: [] };

  const linhas = linhasDeDados.flatMap((valoresDoArquivo, indice) => {
    if (valoresDoArquivo.every((valor) => valor.trim() === "")) return [];
    const valores = Object.fromEntries(
      COLUNAS_DO_CSV_DE_ROTAS.map((coluna) => [
        coluna,
        (valoresDoArquivo[colunas.indexOf(coluna)] ?? "").trim(),
      ]),
    ) as ValoresDaRotaDoCsv;
    return [validarValoresDaRota(valores, indice + PRIMEIRA_LINHA_DE_DADOS)];
  });
  return { colunasAusentes: [], linhas };
}

function montarCsv(linhas: readonly string[][]): string {
  return (
    MARCA_DE_UTF8 +
    [COLUNAS_DO_CSV_DE_ROTAS as readonly string[], ...linhas]
      .map((linha) => linha.join(SEPARADOR_DO_CSV))
      .join(QUEBRA_DE_LINHA) +
    QUEBRA_DE_LINHA
  );
}

/** Modelo com uma linha de exemplo de cada tipo. */
export function gerarModeloDoCsvDeRotas(): string {
  return montarCsv([
    ["1", "62", "sim", "2"],
    ["62", "1", "não", ""],
  ]);
}

/** As rotas cadastradas, no formato que o importador lê (edita e sobe de volta). */
export function gerarCsvDeRotas(rotas: readonly Rota[]): string {
  return montarCsv(
    rotas.map((rota) => [
      rota.origemCd,
      rota.destinoCd,
      rota.estaHabilitada ? "sim" : "não",
      rota.slaEmDiasUteis === null ? "" : String(rota.slaEmDiasUteis),
    ]),
  );
}
