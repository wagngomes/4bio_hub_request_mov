import { describe, expect, it } from "vitest";

import type { LinhaDoExcelDoLote } from "./modelo-do-excel-do-lote";
import {
  identificarLinhaDoLote,
  lerRetornoColadoDoLote,
  montarItemDoRetornoColado,
} from "./retorno-colado-do-lote";

const ID_DA_LINHA = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";

// lote, solicitacao, linha, produto, descricao, origem, destino, solicitada, executada, motivo, data
const LINHA_VISIVEL = [
  "LOT-2026-0001",
  "sol-2026-0007",
  "3",
  "1234",
  "PRODUTO X",
  "1 · SP Varejo",
  "62 · ES",
  "10",
  "1.000",
  "Falta de estoque",
  "19/12/2026",
].join("\t");

const linhasDoLote: LinhaDoExcelDoLote[] = [
  {
    id: ID_DA_LINHA,
    solicitacaoNumero: "SOL-2026-0007",
    linha: 3,
    produtoCodigo: 1234,
    produtoDescricao: "PRODUTO X",
    origem: "1 · SP Varejo",
    destino: "62 · ES",
    quantidadeSolicitada: 10,
  },
];

describe("lerRetornoColadoDoLote", () => {
  it("lê a cópia sem a coluna oculta (começa em lote)", () => {
    const { linhas, erro } = lerRetornoColadoDoLote(`${LINHA_VISIVEL}\r\n`);
    expect(erro).toBeNull();
    expect(linhas).toEqual([
      {
        idDaLinha: "",
        solicitacao: "SOL-2026-0007",
        linha: "3",
        quantidadeExecutada: "1000",
        motivo: "Falta de estoque",
        executadoEm: "19/12/2026",
      },
    ]);
  });

  it("lê a cópia que começa pelo id da linha", () => {
    const { linhas } = lerRetornoColadoDoLote(`${ID_DA_LINHA}\t${LINHA_VISIVEL}`);
    expect(linhas[0]).toMatchObject({
      idDaLinha: ID_DA_LINHA,
      linha: "3",
      motivo: "Falta de estoque",
    });
  });

  it("segue o cabeçalho quando ele vem junto", () => {
    const { linhas } = lerRetornoColadoDoLote(
      "solicitacao\tlinha\tquantidade_executada\tmotivo\texecutado_em\nSOL-2026-0007\t3\t0\tAvaria\t2026-12-19",
    );
    expect(linhas[0]).toMatchObject({ solicitacao: "SOL-2026-0007", quantidadeExecutada: "0" });
  });

  it("recusa cabeçalho sem as colunas do retorno", () => {
    const { linhas, erro } = lerRetornoColadoDoLote("lote\tsolicitacao\tlinha\nLOT-1\tSOL-1\t1");
    expect(linhas).toEqual([]);
    expect(erro).toContain("quantidade_executada");
  });
});

describe("identificarLinhaDoLote", () => {
  it("acha pela solicitação + linha, ou pelo id", () => {
    expect(
      identificarLinhaDoLote(
        { idDaLinha: "", solicitacao: "sol-2026-0007", linha: "3" },
        linhasDoLote,
      )?.id,
    ).toBe(ID_DA_LINHA);
    expect(
      identificarLinhaDoLote({ idDaLinha: ID_DA_LINHA, solicitacao: "", linha: "" }, linhasDoLote)
        ?.id,
    ).toBe(ID_DA_LINHA);
  });

  it("não acha linha de outro lote ou que já tem resultado", () => {
    expect(
      identificarLinhaDoLote(
        { idDaLinha: "", solicitacao: "SOL-2026-0007", linha: "4" },
        linhasDoLote,
      ),
    ).toBeUndefined();
  });
});

describe("montarItemDoRetornoColado", () => {
  it("converte a data brasileira e deixa motivo vazio como null", () => {
    expect(
      montarItemDoRetornoColado(
        {
          idDaLinha: "",
          solicitacao: "SOL-2026-0007",
          linha: "3",
          quantidadeExecutada: "10",
          motivo: " ",
          executadoEm: "9/12/2026",
        },
        ID_DA_LINHA,
      ),
    ).toEqual({
      itemId: ID_DA_LINHA,
      quantidadeExecutada: "10",
      motivo: null,
      executadoEm: "2026-12-09",
    });
  });
});
