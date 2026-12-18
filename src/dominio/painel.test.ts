import { describe, expect, it } from "vitest";

import {
  calcularMesInicialDoPeriodo,
  calcularRotasMaisSolicitadas,
  calcularTemposMediosDasEtapas,
  filtrarPeloPeriodo,
  formatarDuracao,
  formatarMesCurto,
  formatarMesPorExtenso,
  montarSerieMensal,
  somarMeses,
  somarProcessados,
  type ProcessadoNoMes,
  type RotaNoMes,
} from "./painel";

function rota(
  mes: string,
  origemCd: string,
  destinoCd: string,
  linhas: number,
  valor: number,
): RotaNoMes {
  return {
    mes,
    origemCd,
    origemNome: `CD ${origemCd}`,
    destinoCd,
    destinoNome: `CD ${destinoCd}`,
    linhasSolicitadas: linhas,
    quantidadeSolicitada: linhas * 10,
    valorSolicitado: valor * 2,
    quantidadeTransferida: linhas * 5,
    valorTransferido: valor,
  };
}

function processado(mes: string, valor: number): ProcessadoNoMes {
  return {
    mes,
    linhasProcessadas: 2,
    linhasTransferidas: 1,
    linhasNaoRealizadas: 1,
    quantidadeTransferida: 10,
    valorTransferido: valor,
  };
}

describe("período", () => {
  it("soma e subtrai meses atravessando o ano", () => {
    expect(somarMeses("2026-03-01", -3)).toBe("2025-12-01");
    expect(somarMeses("2025-12-01", 1)).toBe("2026-01-01");
    expect(somarMeses("2026-01-01", -12)).toBe("2025-01-01");
  });

  it("conta o mês atual no período; 'tudo' não corta", () => {
    expect(calcularMesInicialDoPeriodo("2026-12-18", 3)).toBe("2026-10-01");
    expect(calcularMesInicialDoPeriodo("2026-02-05", 6)).toBe("2025-09-01");
    expect(calcularMesInicialDoPeriodo("2026-12-18", "tudo")).toBeNull();
  });

  it("filtra pelo mês inicial", () => {
    const linhas = [{ mes: "2026-08-01" }, { mes: "2026-10-01" }, { mes: "2026-12-01" }];
    expect(filtrarPeloPeriodo(linhas, "2026-10-01")).toEqual([
      { mes: "2026-10-01" },
      { mes: "2026-12-01" },
    ]);
    expect(filtrarPeloPeriodo(linhas, null)).toHaveLength(3);
  });
});

describe("tempos das etapas", () => {
  it("média do período = soma das horas / quantidade (sem média de médias)", () => {
    const medias = calcularTemposMediosDasEtapas([
      { mes: "2026-11-01", etapa: "fila", quantidade: 1, somaDasHoras: 10 },
      { mes: "2026-12-01", etapa: "fila", quantidade: 3, somaDasHoras: 6 },
      { mes: "2026-12-01", etapa: "atendimento", quantidade: 2, somaDasHoras: 96 },
    ]);
    expect(medias.fila).toEqual({ mediaEmHoras: 4, quantidade: 4 });
    expect(medias.atendimento).toEqual({ mediaEmHoras: 48, quantidade: 2 });
    expect(medias.conferencia).toEqual({ mediaEmHoras: null, quantidade: 0 });
  });

  it("formata a duração em minutos, horas ou dias", () => {
    expect(formatarDuracao(null)).toBe("—");
    expect(formatarDuracao(0.4)).toBe("24 min");
    expect(formatarDuracao(5)).toBe("5 h");
    expect(formatarDuracao(5.25)).toBe("5,3 h");
    expect(formatarDuracao(24)).toBe("1 dia");
    expect(formatarDuracao(60)).toBe("2,5 dias");
  });
});

describe("rotas", () => {
  it("soma os meses da mesma rota e ordena por linhas, depois por valor", () => {
    const rotas = calcularRotasMaisSolicitadas(
      [
        rota("2026-11-01", "1", "62", 2, 100),
        rota("2026-12-01", "1", "62", 3, 50),
        rota("2026-12-01", "62", "1", 5, 10),
        rota("2026-12-01", "3", "1", 5, 900),
        rota("2026-12-01", "4", "1", 1, 1),
      ],
      3,
    );
    expect(rotas.map((item) => `${item.origemCd}→${item.destinoCd}`)).toEqual([
      "3→1",
      "1→62",
      "62→1",
    ]);
    expect(rotas[1]).toMatchObject({ linhasSolicitadas: 5, valorTransferido: 150 });
    expect(rotas[1]).not.toHaveProperty("mes");
  });
});

describe("processado por mês", () => {
  it("preenche os meses sem execução com zero, até o mês atual", () => {
    const serie = montarSerieMensal([processado("2026-10-01", 500)], "2026-09-01", "2026-12-01");
    expect(serie.map((ponto) => [ponto.mes, ponto.valorTransferido])).toEqual([
      ["2026-09-01", 0],
      ["2026-10-01", 500],
      ["2026-11-01", 0],
      ["2026-12-01", 0],
    ]);
  });

  it("sem corte, começa no primeiro mês com dados; sem dados, só o mês atual", () => {
    expect(montarSerieMensal([processado("2026-11-01", 1)], null, "2026-12-01")).toHaveLength(2);
    expect(montarSerieMensal([], null, "2026-12-01")).toEqual([
      expect.objectContaining({ mes: "2026-12-01", valorTransferido: 0 }),
    ]);
  });

  it("soma o período", () => {
    expect(somarProcessados([processado("2026-11-01", 100), processado("2026-12-01", 50)])).toEqual(
      {
        linhasProcessadas: 4,
        linhasTransferidas: 2,
        linhasNaoRealizadas: 2,
        quantidadeTransferida: 20,
        valorTransferido: 150,
      },
    );
  });

  it("formata o mês", () => {
    expect(formatarMesCurto("2026-03-01")).toBe("mar/26");
    expect(formatarMesPorExtenso("2026-03-01")).toBe("março de 2026");
  });
});
