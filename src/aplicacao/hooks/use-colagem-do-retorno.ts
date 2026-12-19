import { useRef, useState } from "react";

import type { DestinoDoRetorno, ItemDaExecucao, ResumoDosResultados } from "@/dominio/operacao";
import type { LinhaDoExcelDoLote } from "@/infraestrutura/arquivos/modelo-do-excel-do-lote";
import {
  identificarLinhaDoLote,
  lerRetornoColadoDoLote,
  montarItemDoRetornoColado,
  type ValoresDoRetornoColado,
} from "@/infraestrutura/arquivos/retorno-colado-do-lote";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { simularRetornoDoDestino } from "./use-operacao";

export type CampoDoRetorno = "quantidadeExecutada" | "motivo" | "executadoEm";

export interface ResultadoDaLinhaColada {
  /** A linha do lote reconhecida (undefined = não está entre as pendentes). */
  linhaDoLote: LinhaDoExcelDoLote | undefined;
  erros: string[];
}

/** Uma linha da grade. resultado null = ainda não carregada (ou editada depois). */
export interface LinhaDoRetornoColado {
  chave: number;
  valores: ValoresDoRetornoColado;
  resultado: ResultadoDaLinhaColada | null;
}

const RESUMO_VAZIO: ResumoDosResultados = { transferidas: 0, parciais: 0, naoRealizadas: 0 };

export const MENSAGEM_DA_LINHA_FORA_DO_LOTE =
  "Linha não encontrada entre as pendentes. Confira a solicitação e a linha, ou exclua.";
export const MENSAGEM_DA_LINHA_REPETIDA = "Esta linha do lote aparece mais de uma vez na grade.";

/**
 * Grade do retorno colado da planilha (do lote ou da fila). Carregar = reconhecer
 * cada linha entre as pendentes do destino e pedir a mesma simulação do upload.
 * Como no arquivo, só confirma quando nada tem erro: o que não for ajustado é
 * excluído e continua esperando resultado.
 */
export function useColagemDoRetorno(destino: DestinoDoRetorno) {
  const proximaChave = useRef(1);
  const [linhas, setLinhas] = useState<LinhaDoRetornoColado[]>([]);
  const [errosGerais, setErrosGerais] = useState<string[]>([]);
  const [resumo, setResumo] = useState<ResumoDosResultados>(RESUMO_VAZIO);
  const [estaCarregando, setEstaCarregando] = useState(false);

  /** Devolve quantas linhas entraram, ou a mensagem de erro do formato. */
  function colar(texto: string): { quantidade: number; erro: string | null } {
    const { linhas: lidas, erro } = lerRetornoColadoDoLote(texto);
    if (erro) return { quantidade: 0, erro };
    const novas = lidas.map((valores) => ({
      chave: proximaChave.current++,
      valores,
      resultado: null,
    }));
    setLinhas((atuais) => [...atuais, ...novas]);
    return { quantidade: novas.length, erro: null };
  }

  function mudarValor(chave: number, campo: CampoDoRetorno, valor: string) {
    setLinhas((atuais) =>
      atuais.map((linha) =>
        linha.chave === chave
          ? { ...linha, valores: { ...linha.valores, [campo]: valor }, resultado: null }
          : linha,
      ),
    );
  }

  function excluir(chave: number) {
    setLinhas((atuais) => atuais.filter((linha) => linha.chave !== chave));
  }

  function limpar() {
    setLinhas([]);
    setErrosGerais([]);
    setResumo(RESUMO_VAZIO);
  }

  async function carregar(linhasDoLote: readonly LinhaDoExcelDoLote[]): Promise<string | null> {
    if (linhas.length === 0) return null;
    setEstaCarregando(true);
    try {
      const idsJaUsados = new Set<string>();
      const reconhecidas = linhas.map((linha) => {
        const linhaDoLote = identificarLinhaDoLote(linha.valores, linhasDoLote);
        const estaRepetida = linhaDoLote !== undefined && idsJaUsados.has(linhaDoLote.id);
        if (linhaDoLote) idsJaUsados.add(linhaDoLote.id);
        const erros = !linhaDoLote
          ? [MENSAGEM_DA_LINHA_FORA_DO_LOTE]
          : estaRepetida
            ? [MENSAGEM_DA_LINHA_REPETIDA]
            : [];
        return { linha, linhaDoLote, erros };
      });

      // Vão para o banco só as reconhecidas; o índice 1..n do erro aponta para elas.
      const enviadas = reconhecidas.filter((item) => item.linhaDoLote && item.erros.length === 0);
      const itens = enviadas.map((item) =>
        montarItemDoRetornoColado(item.linha.valores, item.linhaDoLote?.id ?? ""),
      );
      const previa =
        itens.length > 0
          ? await simularRetornoDoDestino(destino, itens)
          : { ok: true, erros: [], resumo: RESUMO_VAZIO };

      const errosDoBanco = new Map<number, string[]>();
      const gerais: string[] = [];
      for (const erro of previa.erros) {
        if (erro.indice === null) gerais.push(erro.mensagem);
        else
          errosDoBanco.set(erro.indice, [...(errosDoBanco.get(erro.indice) ?? []), erro.mensagem]);
      }
      setLinhas(
        reconhecidas.map((item) => {
          const indice = enviadas.indexOf(item) + 1;
          const erros = indice > 0 ? (errosDoBanco.get(indice) ?? []) : item.erros;
          return { ...item.linha, resultado: { linhaDoLote: item.linhaDoLote, erros } };
        }),
      );
      setErrosGerais(gerais);
      setResumo(previa.resumo);
      return null;
    } catch (erro) {
      return obterMensagemDoErro(erro);
    } finally {
      setEstaCarregando(false);
    }
  }

  const temLinhaParaCarregar = linhas.some((linha) => linha.resultado === null);
  const quantidadeComErro = linhas.filter(
    (linha) => (linha.resultado?.erros.length ?? 0) > 0,
  ).length;
  const quantidadeOk = linhas.filter(
    (linha) => linha.resultado !== null && linha.resultado.erros.length === 0,
  ).length;
  const podeConfirmar =
    linhas.length > 0 &&
    !temLinhaParaCarregar &&
    quantidadeComErro === 0 &&
    errosGerais.length === 0;

  /** O que vai para a confirmação: linhas do lote com o retorno e os itens, na mesma ordem. */
  function montarRetorno(): { linhas: LinhaDoExcelDoLote[]; itens: ItemDaExecucao[] } {
    const confirmadas = linhas.flatMap((linha) => {
      const linhaDoLote = linha.resultado?.linhaDoLote;
      if (!linhaDoLote) return [];
      const item = montarItemDoRetornoColado(linha.valores, linhaDoLote.id);
      return [
        {
          item,
          linha: {
            ...linhaDoLote,
            retorno: {
              quantidadeExecutada: String(item.quantidadeExecutada),
              motivo: item.motivo ?? "",
              executadoEm: item.executadoEm,
            },
          },
        },
      ];
    });
    return {
      linhas: confirmadas.map((confirmada) => confirmada.linha),
      itens: confirmadas.map((confirmada) => confirmada.item),
    };
  }

  return {
    linhas,
    errosGerais,
    resumo,
    estaCarregando,
    temLinhaParaCarregar,
    quantidadeOk,
    quantidadeComErro,
    podeConfirmar,
    colar,
    mudarValor,
    excluir,
    limpar,
    carregar,
    montarRetorno,
  };
}
