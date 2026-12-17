import { z } from "zod";

import { converterValorDigitadoEmNumero } from "@/dominio/formatos";
import { SITUACOES_DO_PRODUTO, type Produto } from "@/dominio/produto";

/**
 * Formulário de produto: tudo é texto na tela (vírgula decimal, campos
 * vazios) e vira Produto no envio. O banco revalida (calcular_erro_do_produto).
 */

const textoOpcional = z
  .string()
  .trim()
  .transform((valor) => (valor === "" ? null : valor));

const numeroOpcional = z.string().transform((valor, contexto) => {
  const numero = converterValorDigitadoEmNumero(valor);
  if (numero === undefined) {
    contexto.addIssue({ code: "custom", message: "Número inválido (ex.: 1.447,50)." });
    return z.NEVER;
  }
  return numero;
});

const OPCOES_DE_APLICACAO = ["", "S", "N"] as const;

export const esquemaDoFormularioDeProduto = z.object({
  codigo: z
    .string()
    .trim()
    .regex(/^\d+$/, "Informe o código (só números).")
    .transform(Number)
    .pipe(z.number().int().positive("Informe o código (só números).")),
  descricao: z.string().trim().min(1, "Informe a descrição."),
  situacaoDoProduto: z.enum(SITUACOES_DO_PRODUTO),
  ean: textoOpcional,
  codigoTuss: textoOpcional,
  ncm: textoOpcional,
  tipoRegistroAnvisa: textoOpcional,
  descricaoTipoRegistroAnvisa: textoOpcional,
  referenciaTributaria: textoOpcional,
  descricaoReferenciaTributaria: textoOpcional,
  uf: textoOpcional,
  secao: textoOpcional,
  grupo: textoOpcional,
  subGrupo: textoOpcional,
  tipoDeConservacao: textoOpcional,
  viaDeAdministracao: textoOpcional,
  aplicacao: z
    .enum(OPCOES_DE_APLICACAO)
    .transform((valor) => (valor === "" ? null : valor === "S")),
  laboratorio: textoOpcional,
  precoVenda: numeroOpcional,
  descontoPadrao: numeroOpcional,
  precoFabrica: numeroOpcional,
  precoMaximo: numeroOpcional,
  tipoDeIcms: textoOpcional,
  convenioIcms: textoOpcional,
  tributacao: textoOpcional,
  cmv: numeroOpcional.refine((valor) => valor === null || valor >= 0, {
    message: "O CMV não pode ser negativo.",
  }),
  comprador: textoOpcional,
}) satisfies z.ZodType<Produto, unknown>;

export type CamposDoFormularioDeProduto = z.input<typeof esquemaDoFormularioDeProduto>;

const formatoDeNumeroNoFormulario = new Intl.NumberFormat("pt-BR", {
  useGrouping: false,
  maximumFractionDigits: 6,
});

function textoDoValor(valor: string | number | null): string {
  if (valor === null) return "";
  return typeof valor === "number" ? formatoDeNumeroNoFormulario.format(valor) : valor;
}

export const PRODUTO_EM_BRANCO: CamposDoFormularioDeProduto = {
  codigo: "",
  descricao: "",
  situacaoDoProduto: "ATIVO",
  ean: "",
  codigoTuss: "",
  ncm: "",
  tipoRegistroAnvisa: "",
  descricaoTipoRegistroAnvisa: "",
  referenciaTributaria: "",
  descricaoReferenciaTributaria: "",
  uf: "",
  secao: "",
  grupo: "",
  subGrupo: "",
  tipoDeConservacao: "",
  viaDeAdministracao: "",
  aplicacao: "",
  laboratorio: "",
  precoVenda: "",
  descontoPadrao: "",
  precoFabrica: "",
  precoMaximo: "",
  tipoDeIcms: "",
  convenioIcms: "",
  tributacao: "",
  cmv: "",
  comprador: "",
};

export function converterProdutoEmCampos(produto: Produto): CamposDoFormularioDeProduto {
  const campos = { ...PRODUTO_EM_BRANCO };
  for (const chave of Object.keys(PRODUTO_EM_BRANCO) as (keyof Produto)[]) {
    const valor = produto[chave];
    if (chave === "aplicacao") campos.aplicacao = valor === null ? "" : valor ? "S" : "N";
    else if (chave === "situacaoDoProduto") campos.situacaoDoProduto = produto.situacaoDoProduto;
    else (campos as Record<string, string>)[chave] = textoDoValor(valor as string | number | null);
  }
  return campos;
}

// ----------------------------------------------------------- seções da tela

export type TipoDoCampo = "texto" | "numero";

export interface CampoDaSecao {
  campo: Exclude<keyof CamposDoFormularioDeProduto, "situacaoDoProduto" | "aplicacao">;
  rotulo: string;
  tipo: TipoDoCampo;
  ocupaDuasColunas?: boolean;
}

export interface SecaoDoFormulario {
  titulo: string;
  campos: CampoDaSecao[];
}

/** Código, descrição, situação e aplicação têm controles próprios na tela. */
export const SECOES_DO_FORMULARIO_DE_PRODUTO: readonly SecaoDoFormulario[] = [
  {
    titulo: "Identificação",
    campos: [
      { campo: "ean", rotulo: "EAN", tipo: "texto" },
      { campo: "codigoTuss", rotulo: "Código TUSS", tipo: "texto" },
      { campo: "ncm", rotulo: "NCM", tipo: "texto" },
    ],
  },
  {
    titulo: "Classificação",
    campos: [
      { campo: "laboratorio", rotulo: "Laboratório", tipo: "texto" },
      { campo: "comprador", rotulo: "Comprador", tipo: "texto" },
      { campo: "secao", rotulo: "Seção", tipo: "texto" },
      { campo: "grupo", rotulo: "Grupo", tipo: "texto" },
      { campo: "subGrupo", rotulo: "Subgrupo", tipo: "texto" },
    ],
  },
  {
    titulo: "Registro e conservação",
    campos: [
      { campo: "tipoRegistroAnvisa", rotulo: "Tipo de registro Anvisa", tipo: "texto" },
      {
        campo: "descricaoTipoRegistroAnvisa",
        rotulo: "Descrição do registro Anvisa",
        tipo: "texto",
      },
      { campo: "viaDeAdministracao", rotulo: "Via de administração", tipo: "texto" },
      { campo: "tipoDeConservacao", rotulo: "Tipo de conservação", tipo: "texto" },
    ],
  },
  {
    titulo: "Tributação",
    campos: [
      { campo: "referenciaTributaria", rotulo: "Referência tributária", tipo: "texto" },
      {
        campo: "descricaoReferenciaTributaria",
        rotulo: "Descrição da referência tributária",
        tipo: "texto",
      },
      { campo: "uf", rotulo: "UF", tipo: "texto" },
      { campo: "tipoDeIcms", rotulo: "Tipo de ICMS", tipo: "texto" },
      { campo: "convenioIcms", rotulo: "Convênio ICMS", tipo: "texto" },
      { campo: "tributacao", rotulo: "Tributação", tipo: "texto" },
    ],
  },
  {
    titulo: "Preços e custo",
    campos: [
      { campo: "precoVenda", rotulo: "Preço de venda", tipo: "numero" },
      { campo: "descontoPadrao", rotulo: "Desconto padrão", tipo: "numero" },
      { campo: "precoFabrica", rotulo: "Preço de fábrica", tipo: "numero" },
      { campo: "precoMaximo", rotulo: "Preço máximo", tipo: "numero" },
      { campo: "cmv", rotulo: "CMV", tipo: "numero" },
    ],
  },
];
