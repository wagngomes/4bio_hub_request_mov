import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";

import { TAMANHO_DO_LOTE_DE_IMPORTACAO } from "@/dominio/constantes";
import {
  calcularLinhaDeveSerGravada,
  dividirEmLotes,
  EXTENSOES_DE_CSV,
  montarCaminhoDoArquivoDeProdutos,
  TIPO_DE_CONTEUDO_DO_CSV,
  validarArquivoDeImportacao,
  type LinhaDaPrevia,
} from "@/dominio/importacao";
import type { Produto } from "@/dominio/produto";
import { baixarArquivo } from "@/infraestrutura/arquivos/baixar-arquivo";
import { gerarCsvDeProdutos } from "@/infraestrutura/arquivos/gerar-csv-de-produtos";
import { lerCsvDeProdutos } from "@/infraestrutura/arquivos/ler-csv-de-produtos";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import {
  gravarProdutos,
  guardarArquivoOriginal,
  listarProdutos,
  listarTodosOsProdutos,
  salvarProduto,
  simularImportacaoDeProdutos,
  type FiltrosDeProdutos,
} from "@/infraestrutura/repositorios/repositorio-de-produtos";

const CHAVE_DOS_PRODUTOS = ["produtos"] as const;

export function useProdutos(filtros: FiltrosDeProdutos) {
  return useQuery({
    queryKey: [...CHAVE_DOS_PRODUTOS, filtros],
    queryFn: () => listarProdutos(filtros),
    placeholderData: keepPreviousData,
  });
}

export function useSalvarProduto() {
  const clienteDeConsultas = useQueryClient();
  return useMutation({
    mutationFn: ({ produto, eNovo }: { produto: Produto; eNovo: boolean }) =>
      salvarProduto(produto, eNovo),
    onSuccess: () => toast.success("Produto salvo."),
    onError: (erro) => toast.error(obterMensagemDoErro(erro)),
    onSettled: () => clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DOS_PRODUTOS }),
  });
}

export function useExportarProdutos() {
  return useMutation({
    mutationFn: async () => {
      const produtos = await listarTodosOsProdutos();
      const dataDeHoje = new Date().toISOString().slice(0, 10);
      baixarArquivo(
        gerarCsvDeProdutos(produtos),
        `produtos-${dataDeHoje}.csv`,
        `${TIPO_DE_CONTEUDO_DO_CSV};charset=utf-8`,
      );
      return produtos.length;
    },
    onSuccess: (quantidade) => toast.success(`${quantidade} produtos exportados.`),
    onError: (erro) => toast.error(obterMensagemDoErro(erro)),
  });
}

// ------------------------------------------------------------------ importação

export interface ProgressoDaImportacao {
  feitos: number;
  total: number;
}

export interface ResultadoDaImportacao {
  inseridos: number;
  alterados: number;
}

export type EtapaDaImportacao =
  | { tipo: "escolhendo" }
  | { tipo: "lendo"; nomeDoArquivo: string }
  | { tipo: "simulando"; nomeDoArquivo: string; progresso: ProgressoDaImportacao }
  | { tipo: "previa"; nomeDoArquivo: string; linhas: LinhaDaPrevia[] }
  | { tipo: "gravando"; nomeDoArquivo: string; progresso: ProgressoDaImportacao }
  | { tipo: "concluida"; resultado: ResultadoDaImportacao }
  | { tipo: "falhou"; mensagem: string; resultadoParcial: ResultadoDaImportacao | null };

interface DadosDaImportacao {
  arquivo: File;
  produtosPorLinha: Map<number, Produto>;
  linhas: LinhaDaPrevia[];
}

const NENHUM_PRODUTO_GRAVADO: ResultadoDaImportacao = { inseridos: 0, alterados: 0 };

/**
 * Importação do CSV de produtos (PRD B6): lê no Web Worker → prévia no banco
 * em lotes de 500 → o admin confirma → guarda o original no Storage → grava
 * em lotes de 500. O banco revalida tudo; cada lote é tudo ou nada, e
 * reimportar o mesmo arquivo é seguro (o código é a chave).
 */
export function useImportacaoDeProdutos() {
  const clienteDeConsultas = useQueryClient();
  const [etapa, setEtapa] = useState<EtapaDaImportacao>({ tipo: "escolhendo" });
  const dadosDaImportacao = useRef<DadosDaImportacao | null>(null);
  // Cada arquivo escolhido ganha um número; respostas de um arquivo antigo são ignoradas.
  const numeroDaExecucao = useRef(0);

  const descartar = useCallback(() => {
    numeroDaExecucao.current += 1;
    dadosDaImportacao.current = null;
    setEtapa({ tipo: "escolhendo" });
  }, []);

  const escolherArquivo = useCallback(async (arquivo: File) => {
    const execucao = ++numeroDaExecucao.current;
    const estaAtual = () => execucao === numeroDaExecucao.current;
    const falhar = (mensagem: string) =>
      estaAtual() && setEtapa({ tipo: "falhou", mensagem, resultadoParcial: null });

    const erroDoArquivo = validarArquivoDeImportacao(arquivo, EXTENSOES_DE_CSV);
    if (erroDoArquivo) return falhar(erroDoArquivo);

    try {
      setEtapa({ tipo: "lendo", nomeDoArquivo: arquivo.name });
      const leitura = await lerCsvDeProdutos(arquivo);
      if (!estaAtual()) return;
      if (leitura.colunasAusentes.length > 0) {
        return falhar(`Faltam colunas obrigatórias: ${leitura.colunasAusentes.join(", ")}.`);
      }
      if (leitura.linhas.length === 0) return falhar("O arquivo não tem produtos.");

      const linhasComErroNoArquivo: LinhaDaPrevia[] = [];
      const produtosPorLinha = new Map<number, Produto>();
      for (const linha of leitura.linhas) {
        if (linha.produto) {
          produtosPorLinha.set(linha.numeroDaLinha, linha.produto);
        } else {
          linhasComErroNoArquivo.push({
            numeroDaLinha: linha.numeroDaLinha,
            codigo: null,
            situacao: "erro",
            colunasAlteradas: [],
            erro: linha.erros.join("; "),
          });
        }
      }

      const lotes = dividirEmLotes([...produtosPorLinha.entries()], TAMANHO_DO_LOTE_DE_IMPORTACAO);
      const linhasDoBanco: LinhaDaPrevia[] = [];
      const progresso = { feitos: 0, total: produtosPorLinha.size };
      setEtapa({ tipo: "simulando", nomeDoArquivo: arquivo.name, progresso });
      for (const lote of lotes) {
        const previaDoLote = await simularImportacaoDeProdutos(
          lote.map(([, produto]) => produto),
          lote.map(([numeroDaLinha]) => numeroDaLinha),
        );
        if (!estaAtual()) return;
        linhasDoBanco.push(...previaDoLote);
        progresso.feitos += lote.length;
        setEtapa({ tipo: "simulando", nomeDoArquivo: arquivo.name, progresso: { ...progresso } });
      }

      const linhas = [...linhasComErroNoArquivo, ...linhasDoBanco].sort(
        (primeira, segunda) => primeira.numeroDaLinha - segunda.numeroDaLinha,
      );
      dadosDaImportacao.current = { arquivo, produtosPorLinha, linhas };
      setEtapa({ tipo: "previa", nomeDoArquivo: arquivo.name, linhas });
    } catch (erro) {
      falhar(obterMensagemDoErro(erro));
    }
  }, []);

  const confirmar = useCallback(async () => {
    const dados = dadosDaImportacao.current;
    if (!dados) return;
    const execucao = numeroDaExecucao.current;

    const produtosAGravar = dados.linhas
      .filter(calcularLinhaDeveSerGravada)
      .flatMap((linha) => dados.produtosPorLinha.get(linha.numeroDaLinha) ?? []);
    if (produtosAGravar.length === 0) {
      setEtapa({ tipo: "concluida", resultado: NENHUM_PRODUTO_GRAVADO });
      return;
    }

    const progresso = { feitos: 0, total: produtosAGravar.length };
    setEtapa({ tipo: "gravando", nomeDoArquivo: dados.arquivo.name, progresso });

    // Primeiro o arquivo, depois a gravação (PRD B6): toda carga tem o original guardado.
    try {
      await guardarArquivoOriginal(
        dados.arquivo,
        montarCaminhoDoArquivoDeProdutos(new Date(), dados.arquivo.name),
        TIPO_DE_CONTEUDO_DO_CSV,
      );
    } catch {
      setEtapa({
        tipo: "falhou",
        mensagem: "Não foi possível guardar o arquivo original. Nenhum produto foi gravado.",
        resultadoParcial: null,
      });
      return;
    }

    const resultado = { ...NENHUM_PRODUTO_GRAVADO };
    try {
      for (const lote of dividirEmLotes(produtosAGravar, TAMANHO_DO_LOTE_DE_IMPORTACAO)) {
        const gravacao = await gravarProdutos(lote);
        resultado.inseridos += gravacao.inseridos;
        resultado.alterados += gravacao.alterados;
        progresso.feitos += lote.length;
        if (execucao === numeroDaExecucao.current) {
          setEtapa({
            tipo: "gravando",
            nomeDoArquivo: dados.arquivo.name,
            progresso: { ...progresso },
          });
        }
      }
      dadosDaImportacao.current = null;
      setEtapa({ tipo: "concluida", resultado });
    } catch (erro) {
      setEtapa({
        tipo: "falhou",
        mensagem: `${obterMensagemDoErro(erro)} Os lotes anteriores foram gravados: importe o mesmo arquivo de novo para concluir.`,
        resultadoParcial: resultado,
      });
    } finally {
      await clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DOS_PRODUTOS });
    }
  }, [clienteDeConsultas]);

  return { etapa, escolherArquivo, confirmar, descartar };
}
