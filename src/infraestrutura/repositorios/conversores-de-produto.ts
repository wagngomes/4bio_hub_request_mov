import type { Tables } from "@/integrations/supabase/types";
import { SITUACOES_DO_PRODUTO, type Produto, type SituacaoDoProduto } from "@/dominio/produto";

/** Colunas da tabela `produto`, sem as datas de controle. */
export type ProdutoNoBanco = Omit<Tables<"produto">, "created_at" | "updated_at">;

function converterSituacao(situacao: string): SituacaoDoProduto {
  return SITUACOES_DO_PRODUTO.find((valor) => valor === situacao) ?? "INATIVO";
}

export function converterProdutoDoBanco(linha: ProdutoNoBanco): Produto {
  return {
    codigo: linha.codigo,
    descricao: linha.descricao,
    situacaoDoProduto: converterSituacao(linha.situacao_do_produto),
    ean: linha.ean,
    codigoTuss: linha.codigo_tuss,
    ncm: linha.ncm,
    tipoRegistroAnvisa: linha.tipo_registro_anvisa,
    descricaoTipoRegistroAnvisa: linha.descricao_tipo_registro_anvisa,
    referenciaTributaria: linha.referencia_tributaria,
    descricaoReferenciaTributaria: linha.descricao_referencia_tributaria,
    uf: linha.uf,
    secao: linha.secao,
    grupo: linha.grupo,
    subGrupo: linha.sub_grupo,
    tipoDeConservacao: linha.tipo_de_conservacao,
    viaDeAdministracao: linha.via_de_administracao,
    aplicacao: linha.aplicacao,
    laboratorio: linha.laboratorio,
    precoVenda: linha.preco_venda,
    descontoPadrao: linha.desconto_padrao,
    precoFabrica: linha.preco_fabrica,
    precoMaximo: linha.preco_maximo,
    tipoDeIcms: linha.tipo_de_icms,
    convenioIcms: linha.convenio_icms,
    tributacao: linha.tributacao,
    cmv: linha.cmv,
    comprador: linha.comprador,
  };
}

export function converterProdutoParaOBanco(produto: Produto): ProdutoNoBanco {
  return {
    codigo: produto.codigo,
    descricao: produto.descricao,
    situacao_do_produto: produto.situacaoDoProduto,
    ean: produto.ean,
    codigo_tuss: produto.codigoTuss,
    ncm: produto.ncm,
    tipo_registro_anvisa: produto.tipoRegistroAnvisa,
    descricao_tipo_registro_anvisa: produto.descricaoTipoRegistroAnvisa,
    referencia_tributaria: produto.referenciaTributaria,
    descricao_referencia_tributaria: produto.descricaoReferenciaTributaria,
    uf: produto.uf,
    secao: produto.secao,
    grupo: produto.grupo,
    sub_grupo: produto.subGrupo,
    tipo_de_conservacao: produto.tipoDeConservacao,
    via_de_administracao: produto.viaDeAdministracao,
    aplicacao: produto.aplicacao,
    laboratorio: produto.laboratorio,
    preco_venda: produto.precoVenda,
    desconto_padrao: produto.descontoPadrao,
    preco_fabrica: produto.precoFabrica,
    preco_maximo: produto.precoMaximo,
    tipo_de_icms: produto.tipoDeIcms,
    convenio_icms: produto.convenioIcms,
    tributacao: produto.tributacao,
    cmv: produto.cmv,
    comprador: produto.comprador,
  };
}

/** Lista de colunas para o select (todas menos as datas). */
export const COLUNAS_DO_PRODUTO_NO_BANCO = Object.keys(
  converterProdutoParaOBanco({} as Produto),
).join(", ");
