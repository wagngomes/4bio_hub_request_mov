import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";

import {
  calcularPosicaoDaColunaDoLote as coluna,
  converterDataDaCelula,
  gerarExcelDoLote,
  lerExcelDoLote,
  NOME_DA_PLANILHA_DO_LOTE,
  type LinhaDoExcelDoLote,
} from "./excel-do-lote";
import { ErroDeFormato } from "./formatos-brasileiros";

const linhas: LinhaDoExcelDoLote[] = [
  {
    id: "11111111-1111-1111-1111-111111111111",
    solicitacaoNumero: "SOL-2026-0001",
    linha: 1,
    produtoCodigo: 10,
    produtoDescricao: "PRODUTO A",
    origem: "1 · SP",
    destino: "62 · RJ",
    quantidadeSolicitada: 5,
  },
  {
    id: "22222222-2222-2222-2222-222222222222",
    solicitacaoNumero: "SOL-2026-0002",
    linha: 3,
    produtoCodigo: 20,
    produtoDescricao: "PRODUTO B",
    origem: "1 · SP",
    destino: "62 · RJ",
    quantidadeSolicitada: 4,
  },
];

async function abrir(conteudo: ArrayBuffer) {
  const pasta = new ExcelJS.Workbook();
  await pasta.xlsx.load(conteudo);
  const planilha = pasta.getWorksheet(NOME_DA_PLANILHA_DO_LOTE);
  if (!planilha) throw new Error("sem planilha");
  return { pasta, planilha };
}

describe("gerarExcelDoLote", () => {
  it("trava as colunas, oculta o id e preenche executada e data", async () => {
    const { planilha } = await abrir(await gerarExcelDoLote("LOT-2026-0001", linhas, "2026-12-18"));
    const cabecalho = planilha.getRow(1).values as unknown[];
    expect(cabecalho).toContain("id_da_linha");
    expect(planilha.getColumn(coluna("id_da_linha")).hidden).toBe(true);

    const primeira = planilha.getRow(2);
    expect(primeira.getCell(coluna("id_da_linha")).value).toBe(linhas[0]?.id);
    expect(primeira.getCell(coluna("quantidade_executada")).value).toBe(5);
    expect(converterDataDaCelula(primeira.getCell(coluna("executado_em")).value)).toBe(
      "2026-12-18",
    );

    expect(primeira.getCell(coluna("quantidade_executada")).protection?.locked).toBe(false);
    expect(primeira.getCell(coluna("motivo")).protection?.locked).toBe(false);
    expect(primeira.getCell(coluna("produto")).protection?.locked).not.toBe(false);
    // A proteção da planilha não está nos tipos do exceljs, mas é lida do arquivo.
    expect((planilha as unknown as { sheetProtection?: object }).sheetProtection).toBeTruthy();
  });
});

describe("lerExcelDoLote", () => {
  it("lê o retorno: 3 de 5 com motivo e outra linha com 0", async () => {
    const { pasta, planilha } = await abrir(
      await gerarExcelDoLote("LOT-2026-0001", linhas, "2026-12-18"),
    );
    planilha.getRow(2).getCell(coluna("quantidade_executada")).value = 3;
    planilha.getRow(2).getCell(coluna("motivo")).value = "Avaria";
    planilha.getRow(3).getCell(coluna("quantidade_executada")).value = 0;
    planilha.getRow(3).getCell(coluna("motivo")).value = "Sem estoque";
    planilha.getRow(3).getCell(coluna("executado_em")).value = "17/12/2026";

    const itens = await lerExcelDoLote((await pasta.xlsx.writeBuffer()) as ArrayBuffer);
    expect(itens).toEqual([
      {
        itemId: linhas[0]?.id,
        quantidadeExecutada: "3",
        motivo: "Avaria",
        executadoEm: "2026-12-18",
        linhaDoArquivo: 2,
      },
      {
        itemId: linhas[1]?.id,
        quantidadeExecutada: "0",
        motivo: "Sem estoque",
        executadoEm: "2026-12-17",
        linhaDoArquivo: 3,
      },
    ]);
  });

  it("recusa arquivo fora do modelo", async () => {
    const pasta = new ExcelJS.Workbook();
    pasta.addWorksheet("Outra").addRow(["coluna qualquer"]);
    await expect(lerExcelDoLote((await pasta.xlsx.writeBuffer()) as ArrayBuffer)).rejects.toThrow(
      ErroDeFormato,
    );
  });

  it("recusa o que não é Excel", async () => {
    await expect(lerExcelDoLote(new TextEncoder().encode("não sou excel").buffer)).rejects.toThrow(
      ErroDeFormato,
    );
  });
});

describe("converterDataDaCelula", () => {
  it("aceita data, serial, DD/MM/AAAA e AAAA-MM-DD; o resto volta como veio", () => {
    expect(converterDataDaCelula(new Date("2026-12-18T00:00:00Z"))).toBe("2026-12-18");
    expect(converterDataDaCelula(46374)).toBe("2026-12-18");
    expect(converterDataDaCelula("5/1/2026")).toBe("2026-01-05");
    expect(converterDataDaCelula("2026-12-18")).toBe("2026-12-18");
    expect(converterDataDaCelula("ontem")).toBe("ontem");
  });
});
