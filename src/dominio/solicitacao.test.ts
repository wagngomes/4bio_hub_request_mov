import { describe, expect, it } from "vitest";

import { LIMITE_DE_LINHAS_POR_SOLICITACAO } from "./constantes";
import {
  ABAS_DO_INICIO,
  calcularAbaDoInicio,
  calcularInicioDaJanelaDeConcluidas,
  calcularLinhasRestantes,
  converterQuantidadeDigitada,
  esquemaDaInativacao,
  esquemaDoCabecalhoDaSolicitacao,
  explicarTravaDaLinha,
  formatarContadorDeLinhas,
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

describe("edição da solicitação", () => {
  it("quantidade: só inteiro maior que zero", () => {
    expect(converterQuantidadeDigitada(" 12 ")).toBe(12);
    expect(converterQuantidadeDigitada("0")).toBeNull();
    expect(converterQuantidadeDigitada("2,5")).toBeNull();
    expect(converterQuantidadeDigitada("-3")).toBeNull();
    expect(converterQuantidadeDigitada("")).toBeNull();
    expect(converterQuantidadeDigitada("1e3")).toBeNull();
  });

  it("linhas restantes e contador respeitam o limite", () => {
    expect(calcularLinhasRestantes(0)).toBe(LIMITE_DE_LINHAS_POR_SOLICITACAO);
    expect(calcularLinhasRestantes(LIMITE_DE_LINHAS_POR_SOLICITACAO + 2)).toBe(0);
    expect(formatarContadorDeLinhas(12)).toBe(`12/${LIMITE_DE_LINHAS_POR_SOLICITACAO}`);
  });

  it("cabeçalho exige título e apara os textos", () => {
    expect(
      esquemaDoCabecalhoDaSolicitacao.safeParse({ titulo: "  ", observacao: "" }).success,
    ).toBe(false);
    expect(
      esquemaDoCabecalhoDaSolicitacao.parse({ titulo: " Reposição ", observacao: " urgente " }),
    ).toEqual({ titulo: "Reposição", observacao: "urgente" });
  });

  it("inativação exige motivo", () => {
    expect(esquemaDaInativacao.safeParse({ motivo: " " }).success).toBe(false);
    expect(esquemaDaInativacao.safeParse({ motivo: "Pedido duplicado" }).success).toBe(true);
  });
});

describe("explicarTravaDaLinha", () => {
  const livre = { podeSerEditada: true, loteNumero: null, status: "pendente" as const };

  it("linha editável em solicitação aberta não tem trava", () => {
    expect(explicarTravaDaLinha(livre, { aceitaAlteracao: true })).toBeNull();
  });

  it("solicitação fechada trava tudo", () => {
    expect(explicarTravaDaLinha(livre, { aceitaAlteracao: false })).toMatch(/não aceita/);
  });

  it("linha em lote cita o lote", () => {
    expect(
      explicarTravaDaLinha(
        { podeSerEditada: false, loteNumero: "LOT-2026-0003", status: "em_processamento" },
        { aceitaAlteracao: true },
      ),
    ).toMatch(/LOT-2026-0003/);
  });

  it("linha com resultado", () => {
    expect(
      explicarTravaDaLinha(
        { podeSerEditada: false, loteNumero: null, status: "transferido" },
        { aceitaAlteracao: true },
      ),
    ).toMatch(/resultado/);
  });
});
