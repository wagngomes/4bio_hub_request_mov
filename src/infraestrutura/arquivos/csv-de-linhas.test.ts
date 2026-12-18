import { describe, expect, it } from "vitest";

import { gerarModeloDoCsvDeLinhas, lerCsvDeLinhas } from "./csv-de-linhas";

describe("lerCsvDeLinhas", () => {
  it("lê linhas válidas, com sigla ou código do CD", () => {
    const resultado = lerCsvDeLinhas("produto;origem;destino;quantidade\n1234;var-sp;62;10\n");
    expect(resultado.colunasAusentes).toEqual([]);
    expect(resultado.linhas).toEqual([
      {
        numeroDaLinha: 2,
        valores: { produto: "1234", origem: "var-sp", destino: "62", quantidade: "10" },
        item: { produtoCodigo: 1234, origem: "VAR-SP", destino: "62", quantidadeSolicitada: 10 },
        erros: [],
      },
    ]);
  });

  it("aceita cabeçalho com BOM, maiúsculas, acentos e outra ordem", () => {
    const resultado = lerCsvDeLinhas("\uFEFFQuantidade;Destino;Origem;Produto\r\n5;62;1;999\r\n");
    expect(resultado.linhas[0]?.item).toEqual({
      produtoCodigo: 999,
      origem: "1",
      destino: "62",
      quantidadeSolicitada: 5,
    });
  });

  it("aponta colunas ausentes", () => {
    expect(lerCsvDeLinhas("produto;origem;qtd\n1;1;2\n").colunasAusentes).toEqual([
      "destino",
      "quantidade",
    ]);
  });

  it("marca erro de formato por linha, com o número da linha do arquivo", () => {
    const resultado = lerCsvDeLinhas(
      [
        "produto;origem;destino;quantidade",
        "abc;1;62;2",
        "10;1;1;2",
        "10;1;62;2,5",
        "10;;62;0",
        "",
        "11;1;62;3",
      ].join("\n"),
    );
    const resumo = resultado.linhas.map((linha) => [linha.numeroDaLinha, linha.erros]);
    expect(resumo).toEqual([
      [2, ["Código de produto inválido."]],
      [3, ["A origem deve ser diferente do destino."]],
      [4, ["A quantidade deve ser um número inteiro maior que zero."]],
      [5, ["Informe a origem.", "A quantidade deve ser um número inteiro maior que zero."]],
      [7, []],
    ]);
    expect(resultado.linhas.at(-1)?.item?.produtoCodigo).toBe(11);
  });

  it("o modelo gerado é lido sem colunas ausentes e sem linhas", () => {
    expect(lerCsvDeLinhas(gerarModeloDoCsvDeLinhas())).toEqual({ colunasAusentes: [], linhas: [] });
  });
});
