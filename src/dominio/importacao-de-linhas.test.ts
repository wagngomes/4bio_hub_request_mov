import { describe, expect, it } from "vitest";

import { LIMITE_DE_LINHAS_POR_SOLICITACAO } from "./constantes";
import {
  calcularItensParaImportar,
  calcularPreviaTemProdutoInativo,
  calcularResumoDaPreviaDeLinhas,
  montarPreviaDeLinhas,
  type LinhaLidaDoArquivo,
} from "./importacao-de-linhas";

const item = (produtoCodigo: number) => ({
  produtoCodigo,
  origem: "1",
  destino: "62",
  quantidadeSolicitada: 1,
});

const linhasLidas: LinhaLidaDoArquivo[] = [
  { numeroDaLinha: 2, item: item(10), erros: [] },
  { numeroDaLinha: 3, item: null, erros: ["Código de produto inválido."] },
  { numeroDaLinha: 4, item: item(20), erros: [] },
  { numeroDaLinha: 5, item: item(30), erros: [] },
];

describe("montarPreviaDeLinhas", () => {
  const previa = montarPreviaDeLinhas(linhasLidas, [
    { indice: 2, codigo: "SOL_PRODUTO_INATIVO", mensagem: "O produto 20 está INATIVO." },
    { indice: null, codigo: "SOL_LIMITE_LINHAS", mensagem: "Limite de linhas." },
  ]);

  it("o índice do banco conta só as linhas com item", () => {
    expect(previa.linhas.map((linha) => [linha.numeroDaLinha, linha.erros])).toEqual([
      [2, []],
      [3, ["Código de produto inválido."]],
      [4, ["O produto 20 está INATIVO."]],
      [5, []],
    ]);
    expect(previa.linhas[2]?.codigosDeErro).toEqual(["SOL_PRODUTO_INATIVO"]);
  });

  it("erro sem índice vira erro geral", () => {
    expect(previa.errosGerais).toEqual(["Limite de linhas."]);
  });

  it("importa só as linhas sem erro, com a confirmação de inativo", () => {
    expect(calcularItensParaImportar(previa, true)).toEqual([
      { ...item(10), confirmarProdutoInativo: true },
      { ...item(30), confirmarProdutoInativo: true },
    ]);
  });

  it("detecta produto inativo e resume", () => {
    expect(calcularPreviaTemProdutoInativo(previa)).toBe(true);
    expect(calcularResumoDaPreviaDeLinhas(previa, LIMITE_DE_LINHAS_POR_SOLICITACAO - 1)).toEqual({
      validas: 2,
      comErro: 2,
      cabem: 1,
    });
  });
});
