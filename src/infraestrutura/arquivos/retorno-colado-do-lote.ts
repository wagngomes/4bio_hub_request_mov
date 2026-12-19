import Papa from "papaparse";

import type { ItemDaExecucao } from "@/dominio/operacao";
import { removerSeparadorDeMilhar, SEPARADOR_DO_EXCEL } from "./colagem-de-linhas";
import {
  COLUNAS_DO_EXCEL_DO_LOTE,
  converterDataEmTexto,
  type ChaveDaColunaDoLote,
  type LinhaDoExcelDoLote,
} from "./modelo-do-excel-do-lote";

/**
 * Retorno do lote colado do Excel: as mesmas colunas da planilha exportada.
 * A coluna id_da_linha é oculta e quase nunca vem na cópia; por isso a linha é
 * reconhecida pelo par solicitação + linha (e pelo id, quando ele vier).
 * Quantidade, motivo e data vão como texto para simular_execucao, como no upload.
 */

export interface ValoresDoRetornoColado {
  idDaLinha: string;
  solicitacao: string;
  linha: string;
  quantidadeExecutada: string;
  motivo: string;
  executadoEm: string;
}

export interface ResultadoDoRetornoColado {
  linhas: ValoresDoRetornoColado[];
  /** Cabeçalho fora do modelo: nada foi lido. */
  erro: string | null;
}

const CHAVES_DO_MODELO: readonly string[] = COLUNAS_DO_EXCEL_DO_LOTE.map((coluna) => coluna.chave);
const IDENTIFICADOR_DA_LINHA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLUNAS_DO_RETORNO: readonly ChaveDaColunaDoLote[] = [
  "quantidade_executada",
  "motivo",
  "executado_em",
];

function normalizarCabecalho(texto: string): string {
  return texto.trim().toLowerCase();
}

/** Lê o texto colado. Com ou sem cabeçalho; sem ele, vale a ordem do modelo. */
export function lerRetornoColadoDoLote(texto: string): ResultadoDoRetornoColado {
  const { data: linhasColadas } = Papa.parse<string[]>(texto.trim(), {
    delimiter: SEPARADOR_DO_EXCEL,
  });
  const linhasPreenchidas = linhasColadas.filter((celulas) =>
    celulas.some((celula) => celula.trim() !== ""),
  );
  const [primeiraLinha = []] = linhasPreenchidas;
  const cabecalho = primeiraLinha.map(normalizarCabecalho);
  const temCabecalho = cabecalho.some((nome) => CHAVES_DO_MODELO.includes(nome));

  let posicaoDa: (chave: ChaveDaColunaDoLote) => number;
  if (temCabecalho) {
    const ausentes = [...COLUNAS_DO_RETORNO, "solicitacao", "linha"].filter(
      (chave) => !cabecalho.includes(chave),
    );
    if (ausentes.length > 0) {
      return {
        linhas: [],
        erro: `O que foi colado não segue a planilha do lote: faltam as colunas ${ausentes.join(", ")}.`,
      };
    }
    posicaoDa = (chave) => cabecalho.indexOf(chave);
  } else {
    // Sem a coluna oculta, a cópia começa em "lote": tudo anda uma posição.
    const comecaPeloId = IDENTIFICADOR_DA_LINHA.test(primeiraLinha[0]?.trim() ?? "");
    const deslocamento = comecaPeloId ? 0 : 1;
    posicaoDa = (chave) => CHAVES_DO_MODELO.indexOf(chave) - deslocamento;
  }

  const celula = (celulas: string[], chave: ChaveDaColunaDoLote) => {
    const posicao = posicaoDa(chave);
    return posicao < 0 ? "" : (celulas[posicao] ?? "").trim();
  };

  const linhas = linhasPreenchidas.slice(temCabecalho ? 1 : 0).map((celulas) => ({
    idDaLinha: celula(celulas, "id_da_linha"),
    solicitacao: celula(celulas, "solicitacao").toUpperCase(),
    linha: celula(celulas, "linha"),
    quantidadeExecutada: removerSeparadorDeMilhar(celula(celulas, "quantidade_executada")),
    motivo: celula(celulas, "motivo"),
    executadoEm: celula(celulas, "executado_em"),
  }));
  return { linhas, erro: null };
}

/** A linha do lote (ainda sem resultado) que corresponde ao que foi colado. */
export function identificarLinhaDoLote(
  valores: Pick<ValoresDoRetornoColado, "idDaLinha" | "solicitacao" | "linha">,
  linhasDoLote: readonly LinhaDoExcelDoLote[],
): LinhaDoExcelDoLote | undefined {
  if (valores.idDaLinha !== "") {
    return linhasDoLote.find((linha) => linha.id === valores.idDaLinha);
  }
  const numeroDaLinha = Number(valores.linha);
  const solicitacao = valores.solicitacao.trim().toUpperCase();
  return linhasDoLote.find(
    (linha) => linha.solicitacaoNumero === solicitacao && linha.linha === numeroDaLinha,
  );
}

/** O que foi colado → item da execução, no mesmo formato da leitura do arquivo. */
export function montarItemDoRetornoColado(
  valores: ValoresDoRetornoColado,
  idDaLinha: string,
): ItemDaExecucao {
  const motivo = valores.motivo.trim();
  return {
    itemId: idDaLinha,
    quantidadeExecutada: removerSeparadorDeMilhar(valores.quantidadeExecutada),
    motivo: motivo === "" ? null : motivo,
    executadoEm: converterDataEmTexto(valores.executadoEm),
  };
}
