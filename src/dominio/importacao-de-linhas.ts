import {
  calcularLinhasRestantes,
  CODIGO_DE_ERRO_DO_PRODUTO_INATIVO,
  type ErroDoItem,
  type ItemParaSalvar,
} from "./solicitacao";

export type ItemLidoDoArquivo = Omit<ItemParaSalvar, "confirmarProdutoInativo" | "id">;

/** Linha do CSV já lida: com item (formato ok) ou com os erros de formato. */
export interface LinhaLidaDoArquivo {
  numeroDaLinha: number;
  item: ItemLidoDoArquivo | null;
  erros: string[];
}

/** A linha lida mais os códigos dos erros do banco (ex.: SOL_PRODUTO_INATIVO). */
export type LinhaDaPreviaDeLinhas<Linha extends LinhaLidaDoArquivo = LinhaLidaDoArquivo> = Linha & {
  codigosDeErro: string[];
};

export interface PreviaDeLinhas<Linha extends LinhaLidaDoArquivo = LinhaLidaDoArquivo> {
  linhas: LinhaDaPreviaDeLinhas<Linha>[];
  /** Erros do envio todo (sem linha), como o limite de linhas. */
  errosGerais: string[];
}

/**
 * Junta os erros de formato com os do banco. Os índices do banco (1..n)
 * contam só as linhas com item, na ordem do arquivo: as que foram simuladas.
 */
export function montarPreviaDeLinhas<Linha extends LinhaLidaDoArquivo>(
  linhasLidas: readonly Linha[],
  errosDoBanco: readonly ErroDoItem[],
): PreviaDeLinhas<Linha> {
  const errosPorIndice = new Map<number, ErroDoItem[]>();
  const errosGerais: string[] = [];
  for (const erro of errosDoBanco) {
    if (erro.indice === null) {
      errosGerais.push(erro.mensagem);
      continue;
    }
    errosPorIndice.set(erro.indice, [...(errosPorIndice.get(erro.indice) ?? []), erro]);
  }

  let indiceDoItem = 0;
  const linhas = linhasLidas.map((linha): LinhaDaPreviaDeLinhas<Linha> => {
    if (linha.item === null) return { ...linha, codigosDeErro: [] };
    indiceDoItem += 1;
    const errosDaLinha = errosPorIndice.get(indiceDoItem) ?? [];
    return {
      ...linha,
      erros: [...linha.erros, ...errosDaLinha.map((erro) => erro.mensagem)],
      codigosDeErro: errosDaLinha.map((erro) => erro.codigo),
    };
  });
  return { linhas, errosGerais };
}

export function calcularLinhaDaPreviaEstaValida(linha: LinhaDaPreviaDeLinhas): boolean {
  return linha.item !== null && linha.erros.length === 0;
}

/** Itens que serão gravados: só as linhas sem erro. */
export function calcularItensParaImportar(
  previa: PreviaDeLinhas,
  confirmarProdutoInativo: boolean,
): ItemParaSalvar[] {
  return previa.linhas.flatMap((linha) =>
    calcularLinhaDaPreviaEstaValida(linha) && linha.item !== null
      ? [{ ...linha.item, confirmarProdutoInativo }]
      : [],
  );
}

export function calcularPreviaTemProdutoInativo(previa: PreviaDeLinhas): boolean {
  return previa.linhas.some((linha) =>
    linha.codigosDeErro.includes(CODIGO_DE_ERRO_DO_PRODUTO_INATIVO),
  );
}

export interface ResumoDaPreviaDeLinhas {
  validas: number;
  comErro: number;
  /** Quantas válidas cabem na solicitação; menor que validas = estoura o limite. */
  cabem: number;
}

export function calcularResumoDaPreviaDeLinhas(
  previa: PreviaDeLinhas,
  quantidadeDeLinhasAtual: number,
): ResumoDaPreviaDeLinhas {
  const validas = previa.linhas.filter(calcularLinhaDaPreviaEstaValida).length;
  return {
    validas,
    comErro: previa.linhas.length - validas,
    cabem: calcularLinhasRestantes(quantidadeDeLinhasAtual),
  };
}
