import { describe, expect, it } from "vitest";

import {
  calcularLoteDaPlanilha,
  descreverRetornoGravado,
  montarNomeDoExcelDoDestino,
  type DestinoDoRetorno,
} from "./operacao";

const lote: DestinoDoRetorno = { tipo: "lote", idDoLote: "l", numeroDoLote: "LOT-2026-0003" };
const filaToda: DestinoDoRetorno = {
  tipo: "fila",
  idDaSolicitacao: null,
  numeroDaSolicitacao: null,
};
const solicitacao: DestinoDoRetorno = {
  tipo: "fila",
  idDaSolicitacao: "s",
  numeroDaSolicitacao: "SOL-2026-0007",
};

describe("destino do retorno pela planilha", () => {
  it("dá nome ao Excel exportado", () => {
    expect(montarNomeDoExcelDoDestino(lote, "2026-12-19")).toBe("LOT-2026-0003.xlsx");
    expect(montarNomeDoExcelDoDestino(filaToda, "2026-12-19")).toBe("fila-2026-12-19.xlsx");
    expect(montarNomeDoExcelDoDestino(solicitacao, "2026-12-19")).toBe(
      "SOL-2026-0007-2026-12-19.xlsx",
    );
  });

  it("preenche a coluna lote só no lote", () => {
    expect(calcularLoteDaPlanilha(lote)).toBe("LOT-2026-0003");
    expect(calcularLoteDaPlanilha(solicitacao)).toBe("");
  });

  it("avisa conferência no lote e resultado definitivo na fila", () => {
    expect(descreverRetornoGravado(lote, "EXE-1")).toContain("conferência");
    expect(descreverRetornoGravado(filaToda, "EXE-2")).toContain("já vale");
  });
});
