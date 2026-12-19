import { describe, expect, it } from "vitest";

import { lerLinhasColadasDoExcel } from "./colagem-de-linhas";

describe("lerLinhasColadasDoExcel", () => {
  it("lê as células na ordem produto, origem, destino, quantidade", () => {
    expect(lerLinhasColadasDoExcel("1234\t1\t62\t10\r\n999\tVAR-SP\t1\t5\r\n")).toEqual([
      { produto: "1234", origem: "1", destino: "62", quantidade: "10" },
      { produto: "999", origem: "VAR-SP", destino: "1", quantidade: "5" },
    ]);
  });

  it("segue o cabeçalho quando ele vem junto, em qualquer ordem", () => {
    expect(lerLinhasColadasDoExcel("Quantidade\tProduto\tDestino\tOrigem\n3\t42\t62\t1")).toEqual([
      { produto: "42", origem: "1", destino: "62", quantidade: "3" },
    ]);
  });

  it("ignora linhas em branco e completa células que faltam", () => {
    expect(lerLinhasColadasDoExcel("\n1234\t1\n\t\t\t\n")).toEqual([
      { produto: "1234", origem: "1", destino: "", quantidade: "" },
    ]);
  });

  it("tira o ponto de milhar da quantidade, mas não mexe em decimal", () => {
    const [comMilhar, comDecimal] = lerLinhasColadasDoExcel("1\t1\t62\t1.500\n2\t1\t62\t1,5");
    expect(comMilhar?.quantidade).toBe("1500");
    expect(comDecimal?.quantidade).toBe("1,5");
  });

  it("não devolve nada para texto vazio", () => {
    expect(lerLinhasColadasDoExcel("  \n ")).toEqual([]);
  });
});
