import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import { BUCKET_DE_ARQUIVOS_DE_IMPORTACAO, ITENS_POR_PAGINA } from "@/dominio/constantes";
import type { LinhaDaPrevia, SituacaoNaPrevia } from "@/dominio/importacao";
import { CONSERVACAO_REFRIGERADA, type Produto, type SituacaoDoProduto } from "@/dominio/produto";
import {
  COLUNAS_DO_PRODUTO_NO_BANCO,
  converterProdutoDoBanco,
  converterProdutoParaOBanco,
} from "./conversores-de-produto";
import { traduzirErroDoBanco } from "./erros";
import { limparTermoDeBusca, montarBuscaPorTexto } from "./filtros";

// ------------------------------------------------------------------ leitura

export interface FiltrosDeProdutos {
  busca: string;
  situacao: SituacaoDoProduto | "todas";
  apenasRefrigerados: boolean;
  apenasSemCmv: boolean;
  pagina: number;
}

export interface PaginaDeProdutos {
  produtos: Produto[];
  total: number;
}

export async function listarProdutos(filtros: FiltrosDeProdutos): Promise<PaginaDeProdutos> {
  const primeiraLinha = (filtros.pagina - 1) * ITENS_POR_PAGINA;
  let consulta = supabase
    .from("produto")
    .select(COLUNAS_DO_PRODUTO_NO_BANCO, { count: "exact" })
    .order("descricao")
    .range(primeiraLinha, primeiraLinha + ITENS_POR_PAGINA - 1);

  const termo = limparTermoDeBusca(filtros.busca);
  if (termo !== "") {
    const buscaPorTexto = montarBuscaPorTexto(["descricao", "laboratorio"], termo);
    consulta = /^\d+$/.test(termo)
      ? consulta.or(`codigo.eq.${termo},${buscaPorTexto}`)
      : consulta.or(buscaPorTexto);
  }
  if (filtros.situacao !== "todas") consulta = consulta.eq("situacao_do_produto", filtros.situacao);
  if (filtros.apenasRefrigerados)
    consulta = consulta.eq("tipo_de_conservacao", CONSERVACAO_REFRIGERADA);
  if (filtros.apenasSemCmv) consulta = consulta.or("cmv.is.null,cmv.eq.0");

  const { data, error, count } =
    await consulta.returns<Parameters<typeof converterProdutoDoBanco>[0][]>();
  if (error) throw traduzirErroDoBanco(error);
  return { produtos: data.map(converterProdutoDoBanco), total: count ?? 0 };
}

const LINHAS_POR_LEITURA_DA_EXPORTACAO = 1000;

/** Todos os produtos, em leituras de 1.000 (limite do PostgREST). */
export async function listarTodosOsProdutos(): Promise<Produto[]> {
  const produtos: Produto[] = [];
  for (let inicio = 0; ; inicio += LINHAS_POR_LEITURA_DA_EXPORTACAO) {
    const { data, error } = await supabase
      .from("produto")
      .select(COLUNAS_DO_PRODUTO_NO_BANCO)
      .order("codigo")
      .range(inicio, inicio + LINHAS_POR_LEITURA_DA_EXPORTACAO - 1)
      .returns<Parameters<typeof converterProdutoDoBanco>[0][]>();
    if (error) throw traduzirErroDoBanco(error);
    produtos.push(...data.map(converterProdutoDoBanco));
    if (data.length < LINHAS_POR_LEITURA_DA_EXPORTACAO) return produtos;
  }
}

/** Produto pelo código (null se não existir). */
export async function obterProdutoPorCodigo(codigo: number): Promise<Produto | null> {
  const { data, error } = await supabase
    .from("produto")
    .select(COLUNAS_DO_PRODUTO_NO_BANCO)
    .eq("codigo", codigo)
    .returns<Parameters<typeof converterProdutoDoBanco>[0][]>()
    .maybeSingle();
  if (error) throw traduzirErroDoBanco(error);
  return data ? converterProdutoDoBanco(data) : null;
}

// Os códigos vão na URL do PostgREST: leituras pequenas para não estourar o tamanho.
const CODIGOS_POR_LEITURA = 200;

/** Produtos dos códigos informados. */
export async function listarProdutosPorCodigos(codigos: readonly number[]): Promise<Produto[]> {
  const codigosUnicos = [...new Set(codigos)];
  const produtos: Produto[] = [];
  for (let inicio = 0; inicio < codigosUnicos.length; inicio += CODIGOS_POR_LEITURA) {
    const { data, error } = await supabase
      .from("produto")
      .select(COLUNAS_DO_PRODUTO_NO_BANCO)
      .in("codigo", codigosUnicos.slice(inicio, inicio + CODIGOS_POR_LEITURA))
      .returns<Parameters<typeof converterProdutoDoBanco>[0][]>();
    if (error) throw traduzirErroDoBanco(error);
    produtos.push(...data.map(converterProdutoDoBanco));
  }
  return produtos;
}

// ------------------------------------------------------------------ escrita

export async function salvarProduto(produto: Produto, eNovo: boolean): Promise<number> {
  const { data, error } = await supabase.rpc("salvar_produto", {
    produto: converterProdutoParaOBanco(produto),
    e_novo: eNovo,
  });
  if (error) throw traduzirErroDoBanco(error);
  return data;
}

const esquemaDaPreviaDoBanco = z.object({
  linhas: z.array(
    z.object({
      indice: z.number(),
      codigo: z.number().nullable(),
      situacao: z.enum(["novo", "alterado", "sem_alteracao", "erro"]),
      colunas_alteradas: z.array(z.string()),
      erro: z.object({ codigo: z.string(), mensagem: z.string() }).nullable(),
    }),
  ),
});

/**
 * Prévia de um lote (até 500) no banco, sem gravar. `numerosDasLinhas` liga
 * cada item à linha do arquivo, para a prévia citar a linha certa.
 */
export async function simularImportacaoDeProdutos(
  produtos: readonly Produto[],
  numerosDasLinhas: readonly number[],
): Promise<LinhaDaPrevia[]> {
  const { data, error } = await supabase.rpc("simular_importacao_produtos", {
    itens: produtos.map(converterProdutoParaOBanco),
  });
  if (error) throw traduzirErroDoBanco(error);

  return esquemaDaPreviaDoBanco.parse(data).linhas.map((linha) => ({
    numeroDaLinha: numerosDasLinhas[linha.indice - 1] ?? linha.indice,
    codigo: linha.codigo,
    situacao: linha.situacao satisfies SituacaoNaPrevia,
    colunasAlteradas: linha.colunas_alteradas,
    erro: linha.erro?.mensagem ?? null,
  }));
}

const esquemaDoResultadoDaGravacao = z.object({
  inseridos: z.number(),
  alterados: z.number(),
  sem_alteracao: z.number(),
});

export interface ResultadoDaGravacaoDeProdutos {
  inseridos: number;
  alterados: number;
}

/** Grava um lote (até 500), tudo ou nada. O banco revalida cada linha. */
export async function gravarProdutos(
  produtos: readonly Produto[],
): Promise<ResultadoDaGravacaoDeProdutos> {
  const { data, error } = await supabase.rpc("upsert_produtos", {
    itens: produtos.map(converterProdutoParaOBanco),
  });
  if (error) throw traduzirErroDoBanco(error);
  const resultado = esquemaDoResultadoDaGravacao.parse(data);
  return { inseridos: resultado.inseridos, alterados: resultado.alterados };
}

/** Guarda o arquivo original (auditoria). Nunca sobrescreve. */
export async function guardarArquivoOriginal(
  arquivo: Blob,
  caminho: string,
  tipoDeConteudo: string,
): Promise<void> {
  const { error } = await supabase.storage
    .from(BUCKET_DE_ARQUIVOS_DE_IMPORTACAO)
    .upload(caminho, arquivo, { contentType: tipoDeConteudo, upsert: false });
  if (error) throw traduzirErroDoBanco(error);
}
