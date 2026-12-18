import { describe, expect, it } from "vitest";

import {
  calcularDataDeHojeNoSistema,
  calcularOpcoesDosFiltros,
  calcularTotaisDasLinhas,
  converterFiltrosParaOBanco,
  descreverFiltrosDoLote,
  esquemaDaDecisaoDaTela,
  FILTROS_DOS_LOTES_VAZIOS,
  montarCaminhoDoArquivoDaExecucao,
  montarItensDaExecucao,
  type LinhaDisponivel,
  type LinhaParaProcessar,
} from "./operacao";

const linhaBase: LinhaDisponivel = {
  id: "a",
  solicitacaoId: "s",
  solicitacaoNumero: "SOL-2026-0001",
  solicitacaoTitulo: "Teste",
  solicitacaoEnviadaEm: "2026-12-01T10:00:00Z",
  solicitanteNome: "Ana",
  linha: 1,
  produtoCodigo: 10,
  produtoDescricao: "PRODUTO",
  produtoLaboratorio: "LAB B",
  produtoComprador: null,
  produtoTributacao: "TRIB",
  produtoTipoDeConservacao: "AMBIENTE",
  origemCd: "1",
  origemNome: "SP",
  destinoCd: "62",
  destinoNome: "RJ",
  quantidadeSolicitada: 5,
  cmvUnitario: 10,
  valor: 50,
  possuiCmv: true,
};

const linhasParaProcessar: LinhaParaProcessar[] = [
  {
    id: "a",
    linha: 1,
    solicitacaoNumero: null,
    produtoCodigo: 1,
    produtoDescricao: "A",
    quantidadeSolicitada: 5,
  },
  {
    id: "b",
    linha: 2,
    solicitacaoNumero: null,
    produtoCodigo: 2,
    produtoDescricao: "B",
    quantidadeSolicitada: 3,
  },
];

describe("montarItensDaExecucao", () => {
  it("transferido usa a quantidade solicitada e não leva motivo", () => {
    const itens = montarItensDaExecucao(linhasParaProcessar, {
      resultado: "transferido",
      motivo: "ignorado",
      executadoEm: "2026-12-18",
      quantidadesDoParcial: {},
    });
    expect(itens).toEqual([
      { itemId: "a", quantidadeExecutada: 5, motivo: null, executadoEm: "2026-12-18" },
      { itemId: "b", quantidadeExecutada: 3, motivo: null, executadoEm: "2026-12-18" },
    ]);
  });

  it("não realizado vai com zero e o motivo limpo", () => {
    const itens = montarItensDaExecucao(linhasParaProcessar, {
      resultado: "nao_realizado",
      motivo: "  Sem estoque ",
      executadoEm: "2026-12-18",
      quantidadesDoParcial: {},
    });
    expect(itens.map((item) => [item.quantidadeExecutada, item.motivo])).toEqual([
      [0, "Sem estoque"],
      [0, "Sem estoque"],
    ]);
  });

  it("parcial usa a quantidade de cada linha; sem quantidade, o banco recusa", () => {
    const itens = montarItensDaExecucao(linhasParaProcessar, {
      resultado: "parcial",
      motivo: "Avaria",
      executadoEm: "2026-12-18",
      quantidadesDoParcial: { a: 2, b: null },
    });
    expect(itens.map((item) => item.quantidadeExecutada)).toEqual([2, -1]);
  });
});

describe("esquemaDaDecisaoDaTela", () => {
  it("exige motivo no parcial e no não realizado", () => {
    expect(
      esquemaDaDecisaoDaTela.safeParse({
        resultado: "parcial",
        motivo: " ",
        executadoEm: "2026-12-18",
      }).success,
    ).toBe(false);
    expect(
      esquemaDaDecisaoDaTela.safeParse({
        resultado: "transferido",
        motivo: "",
        executadoEm: "2026-12-18",
      }).success,
    ).toBe(true);
  });

  it("exige a data", () => {
    expect(
      esquemaDaDecisaoDaTela.safeParse({ resultado: "transferido", motivo: "", executadoEm: "" })
        .success,
    ).toBe(false);
  });
});

describe("filtros dos lotes", () => {
  it("opções vêm das linhas da rota, sem repetir e em ordem", () => {
    const opcoes = calcularOpcoesDosFiltros([
      linhaBase,
      { ...linhaBase, id: "b", produtoLaboratorio: "LAB A" },
      {
        ...linhaBase,
        id: "c",
        produtoLaboratorio: "LAB B",
        produtoTipoDeConservacao: "REFRIGERADO",
      },
    ]);
    expect(opcoes.fornecedor).toEqual(["LAB A", "LAB B"]);
    expect(opcoes.conservacao).toEqual(["AMBIENTE", "REFRIGERADO"]);
    expect(opcoes.comprador).toEqual([]);
  });

  it("vão para o banco só com as chaves usadas; sem nenhuma, null", () => {
    expect(converterFiltrosParaOBanco(FILTROS_DOS_LOTES_VAZIOS)).toBeNull();
    expect(
      converterFiltrosParaOBanco({ ...FILTROS_DOS_LOTES_VAZIOS, fornecedor: ["LAB A"] }),
    ).toEqual({
      fornecedor: ["LAB A"],
    });
  });

  it("descrição do lote lista os filtros usados", () => {
    expect(descreverFiltrosDoLote(null)).toBeNull();
    expect(descreverFiltrosDoLote({})).toBeNull();
    expect(descreverFiltrosDoLote({ conservacao: ["REFRIGERADO"], fornecedor: ["A", "B"] })).toBe(
      "Conservação: REFRIGERADO · Fornecedor: A, B",
    );
  });
});

describe("calcularTotaisDasLinhas", () => {
  it("soma o valor e conta as linhas sem CMV", () => {
    expect(
      calcularTotaisDasLinhas([linhaBase, { ...linhaBase, valor: null, possuiCmv: false }]),
    ).toEqual({ quantidadeDeLinhas: 2, valorTotal: 50, quantidadeSemCmv: 1 });
  });
});

describe("calcularDataDeHojeNoSistema", () => {
  it("usa o horário de Brasília", () => {
    // 01h UTC do dia 19 ainda é dia 18 em Brasília.
    expect(calcularDataDeHojeNoSistema(new Date("2026-12-19T01:00:00Z"))).toBe("2026-12-18");
  });
});

describe("montarCaminhoDoArquivoDaExecucao", () => {
  it("guarda em execucoes/AAAA/MM/{id}.xlsx, no mês de Brasília", () => {
    expect(montarCaminhoDoArquivoDaExecucao("abc", new Date("2027-01-01T02:00:00Z"))).toBe(
      "execucoes/2026/12/abc.xlsx",
    );
  });
});
