import { describe, expect, it } from "vitest";

import {
  ErroDeFormato,
  converterDataBrasileira,
  converterInteiro,
  converterNumeroBrasileiro,
  converterSimNao,
  converterTextoOpcional,
  decodificarTextoDoArquivo,
} from "./formatos-brasileiros";

describe("converterTextoOpcional", () => {
  it("remove espaços das pontas", () => {
    expect(converterTextoOpcional("  ACTEMRA 80MG ")).toBe("ACTEMRA 80MG");
  });

  it.each(["", "   ", "-", " - ", undefined, null])("trata %j como vazio", (valor) => {
    expect(converterTextoOpcional(valor)).toBeNull();
  });
});

describe("converterNumeroBrasileiro", () => {
  it.each([
    [" R$ 1.447,00 ", 1447],
    ["R$ 13.564,75", 13564.75],
    ["R$ 99,00", 99],
    ["0.000.000.000.000", 0],
    ["1234,5", 1234.5],
  ])("converte %j em %d", (valor, esperado) => {
    expect(converterNumeroBrasileiro(valor)).toBe(esperado);
  });

  it.each([" R$ -   ", "R$ -", "-", "", undefined])("trata %j como vazio", (valor) => {
    expect(converterNumeroBrasileiro(valor)).toBeNull();
  });

  it("rejeita texto que não é número", () => {
    expect(() => converterNumeroBrasileiro("R$ abc")).toThrow(ErroDeFormato);
  });
});

describe("converterInteiro", () => {
  it("converte código numérico", () => {
    expect(converterInteiro(" 2704 ")).toBe(2704);
  });

  it("rejeita decimal", () => {
    expect(() => converterInteiro("12,5")).toThrow(ErroDeFormato);
  });
});

describe("converterSimNao", () => {
  it.each([
    ["S", true],
    ["s", true],
    ["N", false],
    ["NÃO", false],
    ["", null],
  ])("converte %j em %j", (valor, esperado) => {
    expect(converterSimNao(valor)).toBe(esperado);
  });

  it("rejeita valor fora de S/N", () => {
    expect(() => converterSimNao("X")).toThrow(ErroDeFormato);
  });
});

describe("converterDataBrasileira", () => {
  it("converte DD/MM/AAAA para AAAA-MM-DD", () => {
    expect(converterDataBrasileira("05/03/2026")).toBe("2026-03-05");
  });

  it("rejeita data inexistente", () => {
    expect(() => converterDataBrasileira("31/02/2026")).toThrow(ErroDeFormato);
  });

  it("rejeita outro formato", () => {
    expect(() => converterDataBrasileira("2026-03-05")).toThrow(ErroDeFormato);
  });
});

describe("decodificarTextoDoArquivo", () => {
  it("lê UTF-8", () => {
    const bytes = new TextEncoder().encode("Descrição;Situação");
    expect(decodificarTextoDoArquivo(bytes)).toBe("Descrição;Situação");
  });

  it("lê cp1252 quando o arquivo não é UTF-8", () => {
    // "Descrição" em cp1252: ç = 0xE7, ã = 0xE3
    const bytes = new Uint8Array([0x44, 0x65, 0x73, 0x63, 0x72, 0x69, 0xe7, 0xe3, 0x6f]);
    expect(decodificarTextoDoArquivo(bytes)).toBe("Descrição");
  });
});
