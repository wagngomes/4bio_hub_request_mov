import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";

import { criarRelatorioDeExemplo } from "@/dominio/relatorio-de-exemplo";
import {
  converterEmBase64,
  gerarExcelDoRelatorio,
  montarPlanilhasDoRelatorio,
} from "./excel-do-relatorio";

describe("montarPlanilhasDoRelatorio", () => {
  const planilhas = montarPlanilhasDoRelatorio(criarRelatorioDeExemplo());

  it("resumo primeiro, depois uma aba por bloco (lotes com aba de linhas)", () => {
    expect(planilhas.map((planilha) => planilha.nome)).toEqual([
      "Resumo",
      "Status na fila",
      "Lotes abertos",
      "Lotes abertos (linhas)",
      "Não realizadas",
    ]);
  });

  it("abas com no máximo 31 caracteres (limite do Excel)", () => {
    expect(planilhas.every((planilha) => planilha.nome.length <= 31)).toBe(true);
  });

  it("uma linha por produto, com CD em código + nome e status em português", () => {
    const fila = planilhas[1]!;
    const coluna = (titulo: string) => fila.colunas.findIndex((item) => item.titulo === titulo);
    const [linha] = fila.linhas;
    expect(fila.linhas).toHaveLength(1);
    expect(linha?.[coluna("Produto")]).toBe("1234");
    expect(linha?.[coluna("Origem")]).toBe("1 · SP Varejo");
    expect(linha?.[coluna("Status da linha")]).toBe("Pendente");
    expect(linha?.[coluna("Status da solicitação")]).toBe("Em execução");
    expect(linha?.[coluna("Valor")]).toBe(25);
  });

  it("o resumo traz os números quando o bloco está no relatório", () => {
    const resumo = planilhas[0]!;
    expect(resumo.linhas).toContainEqual(["Valor pendente (R$)", 60]);
    const semResumo = montarPlanilhasDoRelatorio(
      criarRelatorioDeExemplo({ blocos: [{ tipo: "linhas_nao_realizadas", linhas: [] }] }),
    );
    expect(semResumo[0]?.linhas).toHaveLength(4);
  });
});

describe("gerarExcelDoRelatorio", () => {
  it("grava um xlsx que abre com as abas e o cabeçalho", async () => {
    const conteudo = await gerarExcelDoRelatorio(criarRelatorioDeExemplo());
    const pasta = new ExcelJS.Workbook();
    await pasta.xlsx.load(conteudo);
    expect(pasta.worksheets.map((planilha) => planilha.name)).toContain("Lotes abertos (linhas)");
    expect(pasta.getWorksheet("Status na fila")?.getRow(1).getCell(1).value).toBe("Solicitação");
    expect(pasta.getWorksheet("Status na fila")?.getRow(2).getCell(6).value).toBe("1234");
  });
});

describe("converterEmBase64", () => {
  it("converte bytes sem Buffer", () => {
    expect(converterEmBase64(new TextEncoder().encode("ABC").buffer)).toBe("QUJD");
  });
});
