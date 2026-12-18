import Papa from "papaparse";
import { z } from "zod";

import { SEPARADOR_DO_CSV } from "@/dominio/constantes";
import { SITUACOES_DO_PRODUTO, type Produto } from "@/dominio/produto";
import {
  ErroDeFormato,
  converterInteiro,
  converterNumeroBrasileiro,
  converterSimNao,
  converterTextoOpcional,
} from "./formatos-brasileiros";

type Conversor = (valor: string | undefined) => string | number | boolean | null;

interface DefinicaoDaColuna {
  coluna: string;
  campo: keyof Produto;
  converter: Conversor;
}

/**
 * Coluna do CSV (já normalizada por `normalizarNomeDaColuna`) → campo do produto.
 * A ordem segue o arquivo do ERP.
 */
export const DEFINICOES_DAS_COLUNAS_DE_PRODUTO: readonly DefinicaoDaColuna[] = [
  { coluna: "produto", campo: "codigo", converter: converterInteiro },
  { coluna: "descricao", campo: "descricao", converter: converterTextoOpcional },
  {
    coluna: "situacao_do_produto",
    campo: "situacaoDoProduto",
    converter: (valor) => converterTextoOpcional(valor)?.toUpperCase() ?? null,
  },
  { coluna: "ean", campo: "ean", converter: converterTextoOpcional },
  { coluna: "codigo_tuss", campo: "codigoTuss", converter: converterTextoOpcional },
  { coluna: "ncm", campo: "ncm", converter: converterTextoOpcional },
  {
    coluna: "tipo_registro_anvisa",
    campo: "tipoRegistroAnvisa",
    converter: converterTextoOpcional,
  },
  {
    coluna: "descricao_tipo_registro_anvisa",
    campo: "descricaoTipoRegistroAnvisa",
    converter: converterTextoOpcional,
  },
  {
    coluna: "referencia_tributaria",
    campo: "referenciaTributaria",
    converter: converterTextoOpcional,
  },
  {
    coluna: "descricao_referencia_tributaria",
    campo: "descricaoReferenciaTributaria",
    converter: converterTextoOpcional,
  },
  { coluna: "uf", campo: "uf", converter: converterTextoOpcional },
  { coluna: "secao", campo: "secao", converter: converterTextoOpcional },
  { coluna: "grupo", campo: "grupo", converter: converterTextoOpcional },
  { coluna: "sub_grupo", campo: "subGrupo", converter: converterTextoOpcional },
  { coluna: "tipo_de_conservacao", campo: "tipoDeConservacao", converter: converterTextoOpcional },
  {
    coluna: "via_de_administracao",
    campo: "viaDeAdministracao",
    converter: converterTextoOpcional,
  },
  { coluna: "aplicacao", campo: "aplicacao", converter: converterSimNao },
  { coluna: "laboratorio", campo: "laboratorio", converter: converterTextoOpcional },
  { coluna: "preco_venda", campo: "precoVenda", converter: converterNumeroBrasileiro },
  { coluna: "desconto_padrao", campo: "descontoPadrao", converter: converterNumeroBrasileiro },
  { coluna: "preco_fabrica", campo: "precoFabrica", converter: converterNumeroBrasileiro },
  { coluna: "preco_maximo", campo: "precoMaximo", converter: converterNumeroBrasileiro },
  { coluna: "tipo_de_icms", campo: "tipoDeIcms", converter: converterTextoOpcional },
  { coluna: "convenio_icms", campo: "convenioIcms", converter: converterTextoOpcional },
  { coluna: "tributacao", campo: "tributacao", converter: converterTextoOpcional },
  { coluna: "cmv", campo: "cmv", converter: converterNumeroBrasileiro },
  { coluna: "comprador", campo: "comprador", converter: converterTextoOpcional },
];

export const COLUNAS_OBRIGATORIAS_DE_PRODUTO = ["produto", "descricao", "situacao_do_produto"];

const esquemaDosCamposObrigatorios = z.object({
  codigo: z.number({ error: "código do produto é obrigatório" }).int().positive(),
  descricao: z.string({ error: "descrição é obrigatória" }).min(1),
  situacaoDoProduto: z.enum(SITUACOES_DO_PRODUTO, {
    error: `situação deve ser ${SITUACOES_DO_PRODUTO.join(" ou ")}`,
  }),
});

export type ResultadoDaLinhaDeProduto =
  | { numeroDaLinha: number; produto: Produto; erros: [] }
  | { numeroDaLinha: number; produto: null; erros: string[] };

export interface ResultadoDoCsvDeProdutos {
  colunasAusentes: string[];
  linhas: ResultadoDaLinhaDeProduto[];
}

/** "Tipo Registro Anvisa" → "tipo_registro_anvisa"; " Preço Venda " → "preco_venda". */
export function normalizarNomeDaColuna(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/**
 * Normaliza o cabeçalho. Um nome repetido recebe o nome da coluna anterior:
 * "Tipo Registro Anvisa;Descrição" → "tipo_registro_anvisa", "descricao_tipo_registro_anvisa".
 */
export function resolverNomesDasColunas(cabecalho: readonly string[]): string[] {
  const nomesResolvidos: string[] = [];
  for (const nomeOriginal of cabecalho) {
    const nome = normalizarNomeDaColuna(nomeOriginal);
    const nomeAnterior = nomesResolvidos.at(-1);
    const estaRepetido = nomesResolvidos.includes(nome);
    nomesResolvidos.push(estaRepetido && nomeAnterior ? `${nome}_${nomeAnterior}` : nome);
  }
  return nomesResolvidos;
}

export function normalizarLinhaDeProduto(
  registro: Readonly<Record<string, string | undefined>>,
  numeroDaLinha: number,
): ResultadoDaLinhaDeProduto {
  const erros: string[] = [];
  const camposConvertidos: Record<string, unknown> = {};

  for (const definicao of DEFINICOES_DAS_COLUNAS_DE_PRODUTO) {
    try {
      camposConvertidos[definicao.campo] = definicao.converter(registro[definicao.coluna]);
    } catch (erro) {
      if (!(erro instanceof ErroDeFormato)) throw erro;
      erros.push(`${definicao.coluna}: ${erro.message}`);
    }
  }

  const validacao = esquemaDosCamposObrigatorios.safeParse(camposConvertidos);
  if (!validacao.success) {
    erros.push(...validacao.error.issues.map((problema) => problema.message));
  }

  if (erros.length > 0) return { numeroDaLinha, produto: null, erros };
  return { numeroDaLinha, produto: camposConvertidos as unknown as Produto, erros: [] };
}

/** Lê o texto completo do CSV de produtos do ERP (`;`) e normaliza linha a linha. */
export function normalizarCsvDeProdutos(texto: string): ResultadoDoCsvDeProdutos {
  const { data: linhasDoArquivo } = Papa.parse<string[]>(texto, {
    delimiter: SEPARADOR_DO_CSV,
    skipEmptyLines: "greedy",
  });
  const [cabecalho = [], ...linhasDeDados] = linhasDoArquivo;
  const colunas = resolverNomesDasColunas(cabecalho);
  const colunasAusentes = COLUNAS_OBRIGATORIAS_DE_PRODUTO.filter(
    (coluna) => !colunas.includes(coluna),
  );
  if (colunasAusentes.length > 0) return { colunasAusentes, linhas: [] };

  const primeiraLinhaDeDados = 2;
  const linhas = linhasDeDados.map((valores, indice) => {
    const registro = Object.fromEntries(
      colunas.map((coluna, posicao) => [coluna, valores[posicao]]),
    );
    return normalizarLinhaDeProduto(registro, indice + primeiraLinhaDeDados);
  });
  return { colunasAusentes: [], linhas };
}
