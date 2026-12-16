import { describe, expect, it } from "vitest";

import {
  normalizarCsvDeProdutos,
  normalizarNomeDaColuna,
  resolverNomesDasColunas,
} from "./normalizar-produto";

// Cabeçalho idêntico ao do ERP; valores com o formato real, mas números fictícios.
const CABECALHO_DO_ERP =
  "Produto;Descrição;Situação do Produto;EAN;Código TUSS;NCM;Tipo Registro Anvisa;Descrição;Referência Tributária;Descrição;UF;Seção;Grupo;Sub-Grupo;Tipo de Conservação;Via de Administração;Aplicação;Laboratório; Preço Venda ;Desconto Padrão; Preço Fábrica ; Preço Máximo ;Tipo de ICMS;Convênio ICMS;TRIBUTACAO; CMV ;comprador";

const LINHA_REFRIGERADA_COM_CMV =
  "326;ACTEMRA 80MG/4ML- 1FRASCO AMPOLA ;ATIVO;7896226505855;00.090.184.076;3002.15.90;1;BIOLÓGICO;4;OUTROS;SP;MEDICAMENTOS;REUMATOLOGIA;ANTIRREUMATICOS;REFRIGERADO;INJETÁVEL;S;ROCHE; R$ 1.000,00 ;0.000.000.000.000; R$ 900,50 ; R$ 1.200,00 ;1;PRODUTO TRIBUTADO DE ICMS;TRIBUTADO; R$ 1.447,00 ;";

const LINHA_INATIVA_SEM_CMV =
  "1274;ACTONEL 150MG C/1 CPR;INATIVO;7891058004217;;3004.90.69;6;REF/NOVO;;;TO;MEDICAMENTOS;CLINICA GERAL;DIVERSAS AREAS;AMBIENTE;;N;SANOFI-AVENTIS; R$ 170,00 ;; R$ 120,00 ; R$ 170,00 ;5;PRODUTO TRIBUTADO DE ICMS COM SUBSTITUIÇÃO TRIBUTÁRIA;-; R$ -   ;";

function montarCsv(...linhas: string[]): string {
  return [CABECALHO_DO_ERP, ...linhas].join("\r\n");
}

describe("normalizarNomeDaColuna", () => {
  it.each([
    ["Tipo Registro Anvisa", "tipo_registro_anvisa"],
    ["Situação do Produto", "situacao_do_produto"],
    [" Preço Venda ", "preco_venda"],
    [" CMV ", "cmv"],
    ["Sub-Grupo", "sub_grupo"],
    ["TRIBUTACAO", "tributacao"],
  ])("%j vira %j", (original, esperado) => {
    expect(normalizarNomeDaColuna(original)).toBe(esperado);
  });
});

describe("resolverNomesDasColunas", () => {
  it("dá nome único às três colunas Descrição", () => {
    const colunas = resolverNomesDasColunas(CABECALHO_DO_ERP.split(";"));
    expect(colunas).toContain("descricao");
    expect(colunas).toContain("descricao_tipo_registro_anvisa");
    expect(colunas).toContain("descricao_referencia_tributaria");
    expect(new Set(colunas).size).toBe(colunas.length);
  });
});

describe("normalizarCsvDeProdutos", () => {
  it("normaliza um produto refrigerado com CMV", () => {
    const { linhas } = normalizarCsvDeProdutos(montarCsv(LINHA_REFRIGERADA_COM_CMV));
    expect(linhas).toHaveLength(1);
    expect(linhas[0]?.erros).toEqual([]);
    expect(linhas[0]?.produto).toMatchObject({
      codigo: 326,
      descricao: "ACTEMRA 80MG/4ML- 1FRASCO AMPOLA",
      situacaoDoProduto: "ATIVO",
      ncm: "3002.15.90",
      descricaoTipoRegistroAnvisa: "BIOLÓGICO",
      descricaoReferenciaTributaria: "OUTROS",
      tipoDeConservacao: "REFRIGERADO",
      aplicacao: true,
      laboratorio: "ROCHE",
      precoVenda: 1000,
      descontoPadrao: 0,
      precoFabrica: 900.5,
      tributacao: "TRIBUTADO",
      cmv: 1447,
      comprador: null,
    });
  });

  it("trata 'R$ -', '-' e vazio como null", () => {
    const { linhas } = normalizarCsvDeProdutos(montarCsv(LINHA_INATIVA_SEM_CMV));
    expect(linhas[0]?.produto).toMatchObject({
      codigo: 1274,
      situacaoDoProduto: "INATIVO",
      codigoTuss: null,
      referenciaTributaria: null,
      viaDeAdministracao: null,
      descontoPadrao: null,
      tributacao: null,
      cmv: null,
    });
  });

  it("aponta o erro da linha sem barrar as outras", () => {
    const linhaComErro = LINHA_REFRIGERADA_COM_CMV.replace("326;", "abc;").replace(
      "R$ 1.447,00",
      "R$ xyz",
    );
    const { linhas } = normalizarCsvDeProdutos(
      montarCsv(LINHA_INATIVA_SEM_CMV, linhaComErro),
    );

    expect(linhas[0]?.erros).toEqual([]);
    expect(linhas[1]?.numeroDaLinha).toBe(3);
    expect(linhas[1]?.produto).toBeNull();
    expect(linhas[1]?.erros).toEqual(
      expect.arrayContaining([
        expect.stringContaining("produto:"),
        expect.stringContaining("cmv:"),
      ]),
    );
  });

  it("exige descrição e situação válida", () => {
    const linhaSemDescricao = LINHA_INATIVA_SEM_CMV.replace("ACTONEL 150MG C/1 CPR", "").replace(
      "INATIVO",
      "SUSPENSO",
    );
    const { linhas } = normalizarCsvDeProdutos(montarCsv(linhaSemDescricao));
    expect(linhas[0]?.erros).toHaveLength(2);
  });

  it("recusa arquivo sem as colunas obrigatórias", () => {
    const resultado = normalizarCsvDeProdutos("EAN;NCM\r\n789;3004");
    expect(resultado.colunasAusentes).toEqual(["produto", "descricao", "situacao_do_produto"]);
    expect(resultado.linhas).toEqual([]);
  });
});
