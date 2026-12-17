import { describe, expect, it } from "vitest";

import type { Produto } from "@/dominio/produto";
import {
  COLUNAS_DO_PRODUTO_NO_BANCO,
  converterProdutoDoBanco,
  converterProdutoParaOBanco,
} from "./conversores-de-produto";

const produto: Produto = {
  codigo: 123,
  descricao: "PRODUTO FICTICIO 10MG",
  situacaoDoProduto: "ATIVO",
  ean: "7890000000000",
  codigoTuss: null,
  ncm: "30049099",
  tipoRegistroAnvisa: "1",
  descricaoTipoRegistroAnvisa: "MEDICAMENTO",
  referenciaTributaria: "2",
  descricaoReferenciaTributaria: "POSITIVA",
  uf: "SP",
  secao: "S",
  grupo: "G",
  subGrupo: "SG",
  tipoDeConservacao: "REFRIGERADO",
  viaDeAdministracao: "ORAL",
  aplicacao: false,
  laboratorio: "LAB FICTICIO",
  precoVenda: 100,
  descontoPadrao: 0,
  precoFabrica: 90,
  precoMaximo: 120,
  tipoDeIcms: "T",
  convenioIcms: null,
  tributacao: "TRIB",
  cmv: 50.25,
  comprador: "COMPRADOR",
};

describe("conversores de produto", () => {
  it("ida e volta preservam todos os campos", () => {
    expect(converterProdutoDoBanco(converterProdutoParaOBanco(produto))).toEqual(produto);
  });

  it("lista as 27 colunas, sem as datas", () => {
    const colunas = COLUNAS_DO_PRODUTO_NO_BANCO.split(", ");
    expect(colunas).toHaveLength(27);
    expect(colunas).not.toContain("created_at");
    expect(colunas).toContain("situacao_do_produto");
  });
});
