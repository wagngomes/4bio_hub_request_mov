import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  EXTENSOES_DE_CSV,
  TIPO_DE_CONTEUDO_DO_CSV,
  validarArquivoDeImportacao,
} from "@/dominio/importacao";
import {
  calcularItensParaImportar,
  montarPreviaDeLinhas,
  type PreviaDeLinhas,
} from "@/dominio/importacao-de-linhas";
import { baixarArquivo } from "@/infraestrutura/arquivos/baixar-arquivo";
import {
  gerarModeloDoCsvDeLinhas,
  lerCsvDeLinhas,
  NOME_DO_MODELO_DO_CSV_DE_LINHAS,
  type LinhaDoCsvDeLinhas,
} from "@/infraestrutura/arquivos/csv-de-linhas";
import { decodificarTextoDoArquivo } from "@/infraestrutura/arquivos/formatos-brasileiros";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import {
  salvarItens,
  simularItens,
} from "@/infraestrutura/repositorios/repositorio-de-solicitacoes";
import { CHAVE_DAS_SOLICITACOES } from "./use-solicitacoes";

export type PreviaDoCsvDeLinhas = PreviaDeLinhas<LinhaDoCsvDeLinhas>;

export type EtapaDaImportacaoDeLinhas =
  | { nome: "escolhendo" }
  | { nome: "lendo" }
  | { nome: "simulando"; nomeDoArquivo: string }
  | { nome: "previa"; nomeDoArquivo: string; previa: PreviaDoCsvDeLinhas }
  | { nome: "gravando"; nomeDoArquivo: string; previa: PreviaDoCsvDeLinhas }
  | { nome: "concluida"; quantidadeImportada: number }
  | { nome: "falhou"; mensagem: string };

/**
 * Importação de linhas por CSV (US05): lê, valida no banco sem gravar (prévia)
 * e grava só as linhas válidas.
 */
export function useImportacaoDeLinhas(idDaSolicitacao: string) {
  const clienteDeConsultas = useQueryClient();
  const [etapa, setEtapa] = useState<EtapaDaImportacaoDeLinhas>({ nome: "escolhendo" });
  const [linhasLidas, setLinhasLidas] = useState<LinhaDoCsvDeLinhas[]>([]);
  const [confirmaProdutosInativos, setConfirmaProdutosInativos] = useState(false);

  async function simular(
    nomeDoArquivo: string,
    linhas: LinhaDoCsvDeLinhas[],
    confirmarProdutoInativo: boolean,
  ) {
    setEtapa({ nome: "simulando", nomeDoArquivo });
    try {
      const itens = linhas.flatMap((linha) =>
        linha.item ? [{ ...linha.item, confirmarProdutoInativo }] : [],
      );
      const erros = itens.length > 0 ? await simularItens(idDaSolicitacao, itens) : [];
      setEtapa({ nome: "previa", nomeDoArquivo, previa: montarPreviaDeLinhas(linhas, erros) });
    } catch (erro) {
      setEtapa({ nome: "falhou", mensagem: obterMensagemDoErro(erro) });
    }
  }

  async function escolherArquivo(arquivo: File) {
    const erroDoArquivo = validarArquivoDeImportacao(arquivo, EXTENSOES_DE_CSV);
    if (erroDoArquivo) {
      setEtapa({ nome: "falhou", mensagem: erroDoArquivo });
      return;
    }
    setEtapa({ nome: "lendo" });
    const resultado = lerCsvDeLinhas(decodificarTextoDoArquivo(await arquivo.arrayBuffer()));
    if (resultado.colunasAusentes.length > 0) {
      setEtapa({
        nome: "falhou",
        mensagem: `Faltam colunas no arquivo: ${resultado.colunasAusentes.join(", ")}. Use o modelo.`,
      });
      return;
    }
    if (resultado.linhas.length === 0) {
      setEtapa({ nome: "falhou", mensagem: "O arquivo não tem linhas." });
      return;
    }
    setLinhasLidas(resultado.linhas);
    setConfirmaProdutosInativos(false);
    await simular(arquivo.name, resultado.linhas, false);
  }

  async function mudarConfirmacaoDeInativos(confirma: boolean) {
    if (etapa.nome !== "previa") return;
    setConfirmaProdutosInativos(confirma);
    await simular(etapa.nomeDoArquivo, linhasLidas, confirma);
  }

  /** Grava só as válidas. Se o banco recusar (algo mudou), refaz a prévia. */
  async function importar(): Promise<string | null> {
    if (etapa.nome !== "previa") return null;
    const { nomeDoArquivo, previa } = etapa;
    const itens = calcularItensParaImportar(previa, confirmaProdutosInativos);
    setEtapa({ nome: "gravando", nomeDoArquivo, previa });
    try {
      const resultado = await salvarItens(idDaSolicitacao, itens);
      await clienteDeConsultas.invalidateQueries({ queryKey: CHAVE_DAS_SOLICITACOES });
      if (resultado.ok) {
        setEtapa({ nome: "concluida", quantidadeImportada: resultado.ids.length });
        return null;
      }
      await simular(nomeDoArquivo, linhasLidas, confirmaProdutosInativos);
      return resultado.erros.map((erro) => erro.mensagem).join(" ");
    } catch (erro) {
      setEtapa({ nome: "previa", nomeDoArquivo, previa });
      return obterMensagemDoErro(erro);
    }
  }

  function descartar() {
    setLinhasLidas([]);
    setConfirmaProdutosInativos(false);
    setEtapa({ nome: "escolhendo" });
  }

  function baixarModelo() {
    baixarArquivo(
      gerarModeloDoCsvDeLinhas(),
      NOME_DO_MODELO_DO_CSV_DE_LINHAS,
      `${TIPO_DE_CONTEUDO_DO_CSV};charset=utf-8`,
    );
  }

  return {
    etapa,
    confirmaProdutosInativos,
    escolherArquivo,
    mudarConfirmacaoDeInativos,
    importar,
    descartar,
    baixarModelo,
  };
}
