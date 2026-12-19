import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";

import {
  calcularItensParaImportar,
  calcularLinhaDaPreviaEstaValida,
  calcularPreviaTemProdutoInativo,
  calcularResumoDaPreviaDeLinhas,
  montarPreviaDeLinhas,
  type LinhaDaPreviaDeLinhas,
} from "@/dominio/importacao-de-linhas";
import { lerLinhasColadasDoExcel } from "@/infraestrutura/arquivos/colagem-de-linhas";
import {
  validarValoresDaLinha,
  type LinhaDoCsvDeLinhas,
  type ValoresDaLinhaDoCsv,
} from "@/infraestrutura/arquivos/csv-de-linhas";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import {
  salvarItens,
  simularItens,
} from "@/infraestrutura/repositorios/repositorio-de-solicitacoes";
import { CHAVE_DAS_SOLICITACOES } from "./use-solicitacoes";

export type ColunaDaGrade = keyof ValoresDaLinhaDoCsv;

/** Uma linha da grade. resultado null = ainda não carregada (ou editada depois). */
export interface LinhaDaGrade {
  chave: number;
  valores: ValoresDaLinhaDoCsv;
  resultado: LinhaDaPreviaDeLinhas<LinhaDoCsvDeLinhas> | null;
}

/**
 * Grade "Colar do Excel": cola as células, edita ou exclui linhas, carrega
 * (formato no navegador + simular_itens no banco, sem gravar) e grava só as
 * válidas. As que ficaram com erro continuam na grade para ajuste.
 */
export function useColagemDeLinhas(idDaSolicitacao: string, quantidadeDeLinhas: number) {
  const clienteDeConsultas = useQueryClient();
  const proximaChave = useRef(1);
  const [linhas, setLinhas] = useState<LinhaDaGrade[]>([]);
  const [errosGerais, setErrosGerais] = useState<string[]>([]);
  const [confirmaProdutosInativos, setConfirmaProdutosInativos] = useState(false);
  const [estaCarregando, setEstaCarregando] = useState(false);
  const [estaGravando, setEstaGravando] = useState(false);

  /** Devolve quantas linhas entraram na grade. */
  function colar(texto: string): number {
    const valoresColados = lerLinhasColadasDoExcel(texto);
    const novasLinhas = valoresColados.map((valores) => ({
      chave: proximaChave.current++,
      valores,
      resultado: null,
    }));
    setLinhas((atuais) => [...atuais, ...novasLinhas]);
    return novasLinhas.length;
  }

  function mudarValor(chave: number, coluna: ColunaDaGrade, valor: string) {
    setLinhas((atuais) =>
      atuais.map((linha) =>
        linha.chave === chave
          ? { ...linha, valores: { ...linha.valores, [coluna]: valor }, resultado: null }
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
    setConfirmaProdutosInativos(false);
  }

  async function validar(linhasDaGrade: LinhaDaGrade[], confirmarProdutoInativo: boolean) {
    const lidas = linhasDaGrade.map((linha, indice) =>
      validarValoresDaLinha(linha.valores, indice + 1),
    );
    const itens = lidas.flatMap((linha) =>
      linha.item ? [{ ...linha.item, confirmarProdutoInativo }] : [],
    );
    const errosDoBanco = itens.length > 0 ? await simularItens(idDaSolicitacao, itens) : [];
    const previa = montarPreviaDeLinhas(lidas, errosDoBanco);
    setErrosGerais(previa.errosGerais);
    setLinhas(
      linhasDaGrade.map((linha, indice) => ({
        ...linha,
        resultado: previa.linhas[indice] ?? null,
      })),
    );
  }

  /** "Carregar": valida a grade toda. Devolve a mensagem de erro, se houver. */
  async function carregar(
    confirmarProdutoInativo = confirmaProdutosInativos,
  ): Promise<string | null> {
    if (linhas.length === 0) return null;
    setEstaCarregando(true);
    try {
      await validar(linhas, confirmarProdutoInativo);
      return null;
    } catch (erro) {
      return obterMensagemDoErro(erro);
    } finally {
      setEstaCarregando(false);
    }
  }

  async function mudarConfirmacaoDeInativos(confirma: boolean): Promise<string | null> {
    setConfirmaProdutosInativos(confirma);
    return carregar(confirma);
  }

  const resultados = linhas.flatMap((linha) => (linha.resultado ? [linha.resultado] : []));
  const previaAtual = { linhas: resultados, errosGerais };
  const resumo = calcularResumoDaPreviaDeLinhas(previaAtual, quantidadeDeLinhas);
  const temLinhaParaCarregar = linhas.some((linha) => linha.resultado === null);

  /** Grava as válidas e tira da grade; se o banco recusar, recarrega. */
  async function incluir(): Promise<{ quantidadeIncluida: number; erro: string | null }> {
    const itens = calcularItensParaImportar(previaAtual, confirmaProdutosInativos);
    if (itens.length === 0 || temLinhaParaCarregar) return { quantidadeIncluida: 0, erro: null };
    setEstaGravando(true);
    try {
      const resultado = await salvarItens(idDaSolicitacao, itens);
      await clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DAS_SOLICITACOES });
      if (!resultado.ok) {
        await validar(linhas, confirmaProdutosInativos);
        return {
          quantidadeIncluida: 0,
          erro: resultado.erros.map((erro) => erro.mensagem).join(" "),
        };
      }
      const restantes = linhas.filter(
        (linha) => linha.resultado === null || !calcularLinhaDaPreviaEstaValida(linha.resultado),
      );
      setLinhas(restantes);
      setErrosGerais([]);
      return { quantidadeIncluida: resultado.ids.length, erro: null };
    } catch (erro) {
      return { quantidadeIncluida: 0, erro: obterMensagemDoErro(erro) };
    } finally {
      setEstaGravando(false);
    }
  }

  return {
    linhas,
    errosGerais,
    resumo,
    temLinhaParaCarregar,
    temProdutoInativo: calcularPreviaTemProdutoInativo(previaAtual),
    confirmaProdutosInativos,
    estaCarregando,
    estaGravando,
    colar,
    mudarValor,
    excluir,
    limpar,
    carregar,
    mudarConfirmacaoDeInativos,
    incluir,
  };
}
