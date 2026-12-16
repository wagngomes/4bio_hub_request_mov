export const SITUACOES_DO_PRODUTO = ["ATIVO", "INATIVO"] as const;
export type SituacaoDoProduto = (typeof SITUACOES_DO_PRODUTO)[number];

export const CONSERVACAO_REFRIGERADA = "REFRIGERADO";

/** Produto do cadastro (tabela `produto`). Espelha as colunas do CSV do ERP. */
export interface Produto {
  codigo: number;
  descricao: string;
  situacaoDoProduto: SituacaoDoProduto;
  ean: string | null;
  codigoTuss: string | null;
  ncm: string | null;
  tipoRegistroAnvisa: string | null;
  descricaoTipoRegistroAnvisa: string | null;
  referenciaTributaria: string | null;
  descricaoReferenciaTributaria: string | null;
  uf: string | null;
  secao: string | null;
  grupo: string | null;
  subGrupo: string | null;
  tipoDeConservacao: string | null;
  viaDeAdministracao: string | null;
  aplicacao: boolean | null;
  laboratorio: string | null;
  precoVenda: number | null;
  descontoPadrao: number | null;
  precoFabrica: number | null;
  precoMaximo: number | null;
  tipoDeIcms: string | null;
  convenioIcms: string | null;
  tributacao: string | null;
  cmv: number | null;
  comprador: string | null;
}

export function estaRefrigerado(produto: Pick<Produto, "tipoDeConservacao">): boolean {
  return produto.tipoDeConservacao === CONSERVACAO_REFRIGERADA;
}

export function possuiCmv(produto: Pick<Produto, "cmv">): boolean {
  return produto.cmv !== null && produto.cmv > 0;
}
