import { describe, expect, it } from "vitest";

import {
  ABAS_DO_INICIO,
  calcularAbaDoInicio,
  calcularInicioDaJanelaDeConcluidas,
  formatarNumeroDaSolicitacao,
  STATUS_DA_ABA_DO_INICIO,
} from "./solicitacao";
import { STATUS_DA_SOLICITACAO } from "./status";

describe("abas do Início", () => {
  it("'Todas' esconde só as inativas", () => {
    expect(STATUS_DA_ABA_DO_INICIO.todas).not.toContain("inativa");
    expect(STATUS_DA_ABA_DO_INICIO.todas).toHaveLength(STATUS_DA_SOLICITACAO.length - 1);
  });

  it("cada status aparece em exatamente uma aba além de 'Todas'", () => {
    for (const status of STATUS_DA_SOLICITACAO) {
      const abas = ABAS_DO_INICIO.filter(
        (aba) => aba !== "todas" && STATUS_DA_ABA_DO_INICIO[aba].includes(status),
      );
      expect(abas).toHaveLength(1);
    }
  });

  it("aba desconhecida volta para 'todas'", () => {
    expect(calcularAbaDoInicio("inativas")).toBe("inativas");
    expect(calcularAbaDoInicio("x")).toBe("todas");
  });
});

describe("formatos", () => {
  it("rascunho aparece como 'Rascunho'", () => {
    expect(formatarNumeroDaSolicitacao(null)).toBe("Rascunho");
    expect(formatarNumeroDaSolicitacao("SOL-2026-0001")).toBe("SOL-2026-0001");
  });

  it("janela de 30 dias", () => {
    const agora = new Date("2026-12-31T12:00:00Z");
    expect(calcularInicioDaJanelaDeConcluidas(agora, 30).toISOString()).toBe(
      "2026-12-01T12:00:00.000Z",
    );
  });
});
