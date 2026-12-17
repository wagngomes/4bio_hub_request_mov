import { describe, expect, it } from "vitest";

import type { Produto } from "@/dominio/produto";
import {
  converterProdutoEmCampos,
  esquemaDoFormularioDeProduto,
  PRODUTO_EM_BRANCO,
} from "./esquema-do-formulario-de-produto";

// Valores fictícios.
const produto: Produto = {
  codigo: 55,
  descricao: "PRODUTO FICTICIO",
  situacaoDoProduto: "INATIVO",
  ean: null,
  codigoTuss: null,
  ncm: "30049099",
  tipoRegistroAnvisa: null,
  descricaoTipoRegistroAnvisa: null,
  referenciaTributaria: null,
  descricaoReferenciaTributaria: null,
  uf: "RJ",
  secao: null,
  grupo: null,
  subGrupo: null,
  tipoDeConservacao: "REFRIGERADO",
  viaDeAdministracao: null,
  aplicacao: false,
  laboratorio: null,
  precoVenda: 1447.5,
  descontoPadrao: null,
  precoFabrica: null,
  precoMaximo: null,
  tipoDeIcms: null,
  convenioIcms: null,
  tributacao: null,
  cmv: 0.123456,
  comprador: null,
};

describe("esquemaDoFormularioDeProduto", () => {
  it("produto → campos → produto preserva os valores", () => {
    expect(esquemaDoFormularioDeProduto.parse(converterProdutoEmCampos(produto))).toEqual(produto);
  });

  it("aceita número com vírgula e recusa texto", () => {
    const campos = { ...PRODUTO_EM_BRANCO, codigo: "1", descricao: "X", cmv: "1.447,50" };
    expect(esquemaDoFormularioDeProduto.parse(campos).cmv).toBe(1447.5);
    expect(esquemaDoFormularioDeProduto.safeParse({ ...campos, cmv: "abc" }).success).toBe(false);
    expect(esquemaDoFormularioDeProduto.safeParse({ ...campos, cmv: "-1" }).success).toBe(false);
  });

  it("exige código numérico e descrição", () => {
    const resultado = esquemaDoFormularioDeProduto.safeParse(PRODUTO_EM_BRANCO);
    expect(resultado.success).toBe(false);
  });
});
