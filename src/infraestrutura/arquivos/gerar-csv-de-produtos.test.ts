import { describe, expect, it } from "vitest";

import type { Produto } from "@/dominio/produto";
import { decodificarTextoDoArquivo } from "./formatos-brasileiros";
import { gerarCsvDeProdutos } from "./gerar-csv-de-produtos";
import { normalizarCsvDeProdutos } from "./normalizar-produto";

// Valores fictícios.
const produtos: Produto[] = [
  {
    codigo: 101,
    descricao: "PRODUTO FICTÍCIO; COM PONTO E VÍRGULA",
    situacaoDoProduto: "ATIVO",
    ean: "7890000000017",
    codigoTuss: null,
    ncm: "30049099",
    tipoRegistroAnvisa: "1",
    descricaoTipoRegistroAnvisa: "MEDICAMENTO",
    referenciaTributaria: "2",
    descricaoReferenciaTributaria: "POSITIVA",
    uf: "SP",
    secao: "SEÇÃO A",
    grupo: "GRUPO",
    subGrupo: null,
    tipoDeConservacao: "REFRIGERADO",
    viaDeAdministracao: "ORAL",
    aplicacao: true,
    laboratorio: "LAB FICTÍCIO",
    precoVenda: 1447.5,
    descontoPadrao: 0,
    precoFabrica: 1200.123456,
    precoMaximo: null,
    tipoDeIcms: "T",
    convenioIcms: null,
    tributacao: "TRIB",
    cmv: 10.25,
    comprador: "COMPRADOR",
  },
];

describe("gerarCsvDeProdutos", () => {
  it("o CSV exportado volta igual pelo importador", () => {
    const csv = gerarCsvDeProdutos(produtos);
    const bytes = new TextEncoder().encode(csv);
    const resultado = normalizarCsvDeProdutos(decodificarTextoDoArquivo(bytes));
    expect(resultado.colunasAusentes).toEqual([]);
    expect(resultado.linhas.map((linha) => linha.produto)).toEqual(produtos);
  });

  it("usa vírgula decimal, S/N e ;", () => {
    const linhaDoProduto = gerarCsvDeProdutos(produtos).split("\r\n")[1] ?? "";
    expect(linhaDoProduto).toContain(";1447,5;");
    expect(linhaDoProduto).toContain(";S;");
  });
});
