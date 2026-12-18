import { describe, expect, it } from "vitest";

import {
  calcularIniciaisDoNome,
  converterValorDigitadoEmNumero,
  TEXTO_PARA_VALOR_AUSENTE,
  calcularNivelDeAlertaDosDias,
  calcularPercentualFinalizado,
  formatarData,
  formatarDataHora,
  formatarDias,
  formatarMoeda,
  formatarMoedaCompacta,
  formatarMoedaSemCentavos,
  formatarNumero,
} from "./formatos";

// Intl usa espaço não separável entre "R$" e o número.
const ESPACO_NAO_SEPARAVEL = " ";

describe("formatarNumero", () => {
  it("usa ponto como separador de milhar", () => {
    expect(formatarNumero(1447)).toBe("1.447");
  });

  it("usa vírgula nas casas decimais", () => {
    expect(formatarNumero(1447.5, 2)).toBe("1.447,50");
  });

  it.each([null, undefined, Number.NaN])("mostra traço para %j", (valor) => {
    expect(formatarNumero(valor)).toBe(TEXTO_PARA_VALOR_AUSENTE);
  });
});

describe("formatarMoeda", () => {
  it("formata em reais", () => {
    expect(formatarMoeda(1447)).toBe(`R$${ESPACO_NAO_SEPARAVEL}1.447,00`);
  });

  it("mostra traço sem valor", () => {
    expect(formatarMoeda(null)).toBe(TEXTO_PARA_VALOR_AUSENTE);
  });
});

describe("formatarMoedaSemCentavos", () => {
  it("arredonda para reais inteiros", () => {
    expect(formatarMoedaSemCentavos(1447.5)).toBe(`R$${ESPACO_NAO_SEPARAVEL}1.448`);
    expect(formatarMoedaSemCentavos(1447.49)).toBe(`R$${ESPACO_NAO_SEPARAVEL}1.447`);
    expect(formatarMoedaSemCentavos(null)).toBe(TEXTO_PARA_VALOR_AUSENTE);
  });
});

describe("formatarMoedaCompacta", () => {
  it("abrevia milhares e milhões", () => {
    expect(formatarMoedaCompacta(50000)).toMatch(/^R\$\s50\smil$/);
    expect(formatarMoedaCompacta(1500000)).toMatch(/^R\$\s1,5\smi$/);
    expect(formatarMoedaCompacta(null)).toBe(TEXTO_PARA_VALOR_AUSENTE);
  });
});

describe("formatarData", () => {
  it("converte a data do banco sem mudar o dia por causa do fuso", () => {
    expect(formatarData("2026-03-01")).toBe("01/03/2026");
  });

  it("mostra traço para valor inválido", () => {
    expect(formatarData("ontem")).toBe(TEXTO_PARA_VALOR_AUSENTE);
  });
});

describe("formatarDataHora", () => {
  it("mostra no horário de Brasília", () => {
    expect(formatarDataHora("2026-03-01T02:30:00Z")).toBe("28/02/2026 23:30");
  });

  it("mostra traço sem valor", () => {
    expect(formatarDataHora(null)).toBe(TEXTO_PARA_VALOR_AUSENTE);
  });
});

describe("calcularNivelDeAlertaDosDias", () => {
  it.each([
    [0, "normal"],
    [2, "normal"],
    [3, "ambar"],
    [6, "ambar"],
    [7, "vermelho"],
    [30, "vermelho"],
  ] as const)("%d dias → %s", (dias, nivel) => {
    expect(calcularNivelDeAlertaDosDias(dias)).toBe(nivel);
  });
});

describe("formatarDias", () => {
  it("usa singular e plural", () => {
    expect(formatarDias(1)).toBe("1 dia");
    expect(formatarDias(12)).toBe("12 dias");
  });
});

describe("calcularPercentualFinalizado", () => {
  it.each([
    [0, 0, 0],
    [0, 4, 0],
    [3, 4, 75],
    [1, 3, 33],
    [4, 4, 100],
  ])("%d de %d → %d%%", (finalizadas, total, percentual) => {
    expect(calcularPercentualFinalizado(finalizadas, total)).toBe(percentual);
  });
});

describe("converterValorDigitadoEmNumero", () => {
  it("entende vírgula, ponto decimal e milhar", () => {
    expect(converterValorDigitadoEmNumero("1.447,50")).toBe(1447.5);
    expect(converterValorDigitadoEmNumero("1447,50")).toBe(1447.5);
    expect(converterValorDigitadoEmNumero("1447.50")).toBe(1447.5);
    expect(converterValorDigitadoEmNumero("R$ 1.447")).toBe(1447);
    expect(converterValorDigitadoEmNumero("0,5")).toBe(0.5);
  });

  it("vazio é null e texto inválido é undefined", () => {
    expect(converterValorDigitadoEmNumero("  ")).toBeNull();
    expect(converterValorDigitadoEmNumero("abc")).toBeUndefined();
    expect(converterValorDigitadoEmNumero("1,2,3")).toBeUndefined();
  });
});

describe("calcularIniciaisDoNome", () => {
  it("primeira e última inicial, em maiúsculas", () => {
    expect(calcularIniciaisDoNome("ana paula souza")).toBe("AS");
    expect(calcularIniciaisDoNome("  Wagner   Gomes ")).toBe("WG");
  });

  it("um nome só ou vazio", () => {
    expect(calcularIniciaisDoNome("Ana")).toBe("A");
    expect(calcularIniciaisDoNome("   ")).toBe("");
  });
});
